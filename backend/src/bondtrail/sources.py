"""Parse the pinned ECI tables and Himachal Pradesh OCDS releases."""

import gzip
import hashlib
import json
import re
from collections import Counter
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path
from typing import Any

import pdfplumber
import polars as pl

ROOT = Path(__file__).resolve().parents[3]
HASHES = {
    "purchases.pdf": "91d0f83d9c8fd872891071161af3e1497fb519489a95c48674106d98ee273520",
    "redemptions.pdf": "ee03f4bf5453ee5f114b33984db4538aeae64484e8e3bfade6c0717552828c75",
    "himachal.jsonl.gz": "aa91e75dd71172f68870e718810e101ada1eec2a63a303c9590ef3e9cd160c94",
}
# Positive list for public company profiles. Other records count toward reconciliation.
CORPORATE = re.compile(r"\b(limited|ltd|llp|corporation|incorporated|pvt|private)\b", re.I)


def parse_pdf(path: Path) -> tuple[list[dict[str, Any]], Counter[str]]:
    purchase = path.name == "purchases.pdf"
    expected = 18871 if purchase else 20421
    rows: list[dict[str, Any]] = []
    counts: Counter[str] = Counter()
    with pdfplumber.open(path) as doc:
        for page in doc.pages:
            table = page.extract_table()
            if not table:
                raise ValueError(f"Missing table on {path.name} page {page.page_number}")
            for raw_cells in table:
                cells = [value or "" for value in raw_cells]
                serial = (cells[0] or "").strip()
                if serial == "Sr No." or not any(cells):
                    continue
                if int(serial) != counts["source_rows"] + 1:
                    raise ValueError(
                        f"Serial mismatch on {path.name} page {page.page_number}: {serial}"
                    )
                counts["source_rows"] += 1
                name_col, date_col, prefix_col = (5, 3, 6) if purchase else (2, 1, 4)
                if not all(
                    cells[i].strip()
                    for i in (name_col, date_col, prefix_col, prefix_col + 1, prefix_col + 2)
                ):
                    raise ValueError(f"Incomplete PDF row {serial} in {path.name}")
                name = " ".join(cells[name_col].split())
                if purchase and not CORPORATE.search(name):
                    counts["excluded_unconfirmed_organization"] += 1
                    continue
                amount = int(cells[prefix_col + 2].replace(",", ""))
                if amount <= 0:
                    raise ValueError(f"Invalid denomination in {path.name} row {serial}")
                rows.append(
                    dict(
                        kind="purchase" if purchase else "redemption",
                        name=name,
                        date=datetime.strptime(cells[date_col], "%d/%b/%Y").date().isoformat(),
                        paise=amount * 100,
                        bond=cells[prefix_col] + ":" + cells[prefix_col + 1],
                        source_file=path.name,
                        source_row=int(serial),
                        page=page.page_number,
                    )
                )
            page.close()
    if counts["source_rows"] != expected:
        raise ValueError(f"Expected {expected} rows, read {counts}")
    return rows, counts


# Trade names are eligible only for procurement browsing, never for company matching.
TRADE = re.compile(
    r"\s(enterprises|industries|company|traders|associates|construction co|constructions|"
    r"infrastructure|builders|steels|motors|engineering works|agencies|pharmaceuticals|"
    r"textiles|electronics|technologies|solutions|cooperative society)\.?$",
    re.I,
)


def is_trade_name(name: str) -> bool:
    return bool(
        TRADE.search(name.strip())
        and not re.search(r"\b(prop|proprietor|c/o|s/o|d/o|w/o)\b", name, re.I)
    )


def parse_awards(
    path: Path, *, include_trade: bool = False
) -> tuple[list[dict[str, Any]], Counter[str]]:
    rows: list[dict[str, Any]] = []
    counts: Counter[str] = Counter()
    with gzip.open(path, "rt", encoding="utf8") as stream:
        for line, raw in enumerate(stream, 1):
            record = json.loads(raw)
            for index, award in enumerate(record.get("awards", [])):
                counts["source_rows"] += 1
                suppliers = award.get("suppliers") or []
                value = award.get("value") or {}
                at = award.get("date") or (record.get("award") or {}).get("date")
                name = (suppliers[0].get("name") or "") if len(suppliers) == 1 else ""
                if not CORPORATE.search(name) and not (include_trade and is_trade_name(name)):
                    counts["excluded_unconfirmed_organization"] += 1
                    continue
                if not at or value.get("currency") != "INR" or not value.get("amount"):
                    counts["excluded_date_or_value"] += 1
                    continue
                paise = Decimal(str(value["amount"])) * 100
                if paise <= 0 or paise != paise.to_integral_value():
                    counts["excluded_date_or_value"] += 1
                    continue
                rows.append(
                    dict(
                        kind="award",
                        name=suppliers[0]["name"].strip(),
                        date=date.fromisoformat(at[:10]).isoformat(),
                        paise=int(paise),
                        buyer=(record.get("buyer") or {}).get("name") or "Undisclosed",
                        title=record["tender"]["title"],
                        ocid=record["ocid"],
                        award_index=index,
                        source_file=path.name,
                        source_row=line,
                    )
                )
    return rows, counts


def parse_sources(root: Path = ROOT) -> None:
    interim = root / "data/interim"
    interim.mkdir(parents=True, exist_ok=True)
    report = {}
    for name, checksum in HASHES.items():
        path = root / "data/raw" / name
        with path.open("rb") as stream:
            if hashlib.file_digest(stream, "sha256").hexdigest() != checksum:
                raise ValueError(f"Checksum mismatch for {name}")
        rows, counts = parse_pdf(path) if name.endswith(".pdf") else parse_awards(path)
        counts["included"] = len(rows)
        if counts["source_rows"] != sum(v for k, v in counts.items() if k != "source_rows"):
            raise ValueError(f"Unreconciled rows in {name}")
        dest = interim / (name.split(".")[0] + ".parquet")
        temp = dest.with_suffix(".tmp")
        pl.DataFrame(rows).write_parquet(temp)
        temp.replace(dest)
        print(name, counts, flush=True)
        report[name] = dict(counts)
    (interim / "reconciliation.json").write_text(json.dumps(report, indent=2), encoding="utf8")
