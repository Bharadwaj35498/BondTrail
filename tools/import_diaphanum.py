"""Build a reproducible, local-only sample from the published Diaphanum R1 files."""

import json
import re
from collections import Counter
from datetime import datetime
from decimal import Decimal
from urllib.parse import urlsplit

import polars as pl
from fetch_diaphanum import FILES, RAW, REV, digest

WINNER = "Name of the selected bidder(s)"
LIMIT = 250


def candidate(row):
    data = json.loads(row["details_json"])
    name = data.get(WINNER, "").strip()
    amount = data.get("Contract Value", "").strip()
    buyer = data.get("Organisation Name", "").strip()
    state = row["org_name"]
    url = urlsplit(row["detail_url"] or "")
    if (
        url.scheme != "https"
        or not (url.hostname or "").endswith((".gov.in", ".nic.in"))
        or not buyer
        or len(buyer) > 500
        or not state
        or state == "Himachal Pradesh"
        or not re.fullmatch(r"[\w .&()/'-]{2,240}\b(?:ltd|limited|llp)\.?", name, re.I)
        or not re.fullmatch(
            r"(?:\d+|\d{1,3}(?:,\d\d)*,\d{3}|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?", amount
        )
        or Decimal(amount.replace(",", "")) <= 0
    ):
        return None
    for source, key in [("Tender Description", "title"), ("Tender Ref. No.", "ref_no")]:
        if not row[key] or not row[key].strip() or data.get(source) != row[key]:
            return None
    try:
        day = datetime.strptime(row["aoc_date"], "%d-%b-%Y %I:%M %p").date().isoformat()
    except (ValueError, TypeError):
        return None
    if not "2000-01-01" <= day <= row["scraped_at"][:10]:
        return None
    tid = row["tender_id"]
    if not tid or not (tid == row["detail_id"] or row["detail_id"] in tid.split("_")):
        return None
    return dict(
        state=state,
        name=name,
        buyer=buyer,
        title=row["title"],
        date=day,
        reported_value=amount,
        tender_id=tid,
        internal_id=row["internal_id"],
        detail_id=row["detail_id"],
        source_row=row["source_row"],
        listing_row=row["listing_row"],
        ref_no=row["ref_no"],
        aoc_date=row["aoc_date"],
        scraped_at=row["scraped_at"],
        portal_url=row["detail_url"],
        revision=REV,
    )


def build():
    def scan(name, index):
        path = RAW / f"diaphanum-{name}.parquet"
        if digest(path) != FILES[name][1]:
            raise ValueError(f"Invalid {name} snapshot")
        return pl.scan_parquet(path, row_index_name=index, row_index_offset=1)

    details = (
        scan("details", "source_row")
        .filter(
            pl.col("details_json").str.contains(
                r'(?i)selected bidder\(s\)": "[^"]{1,240}\b(?:limited|ltd|llp)\.?\s*"'
            )
        )
        .rename({"tender_id": "detail_id"})
    )
    listings = scan("tenders", "listing_row").filter(
        (pl.col("portal_type") == "state") & (pl.col("aoc_date") != "")
    )
    joined = listings.join(details, on="internal_id").collect(engine="streaming")
    print("Candidate pairs", joined.height, flush=True)
    candidates = [rec for row in joined.iter_rows(named=True) if (rec := candidate(row))]
    keys = Counter((r["state"], r["tender_id"]) for r in candidates)
    counts = Counter()
    path = RAW / "diaphanum.jsonl"
    temp = path.with_suffix(".tmp")
    with temp.open("w", encoding="utf-8", newline="\n") as out:
        for rec in sorted(candidates, key=lambda r: (r["date"], r["internal_id"]), reverse=True):
            state = rec["state"]
            if keys[state, rec["tender_id"]] != 1 or counts[state] >= LIMIT:
                continue
            counts[state] += 1
            out.write(json.dumps(rec, sort_keys=True) + "\n")
    if not counts:
        raise ValueError("No eligible awards")
    print(counts, counts.total(), digest(temp))
    temp.replace(path)


if __name__ == "__main__":
    build()
