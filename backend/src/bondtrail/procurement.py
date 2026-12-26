"""Search and export procurement evidence independently of bond activity."""

import csv
import io
import json
from collections import Counter
from datetime import date
from functools import lru_cache
from hashlib import sha256
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import select

from .archive import verified
from .sources import CORPORATE, ROOT, parse_awards
from .store import engine, events

router = APIRouter(prefix="/api/v1/procurement")
db = engine()
archive = json.loads((ROOT / "data/sources.json").read_text())["himachal.jsonl.gz"]


def award_reference(record: dict[str, Any]) -> str:
    identity = json.dumps([record["source_file"], record["ocid"], record["award_index"]])
    return sha256(identity.encode()).hexdigest()


@lru_cache(maxsize=1)
def trade_awards(modified: int) -> list[dict[str, Any]]:
    rows, _ = parse_awards(verified("himachal.jsonl.gz"), include_trade=True)
    return [
        dict(
            r,
            reference=award_reference(r),
            id=-i,
            company_id=None,
            state=HP,
            source_url=archive,
            source="CivicDataLab · Himachal Pradesh",
            currency="INR",
        )
        for i, r in enumerate(rows, 1)
        if not CORPORATE.search(r["name"])
    ]


INDEX_SHA = "811937341f266cd1769b6cad3f99001f2585ef679503bb631afa00af30516bfb"
HP = "Himachal Pradesh"


@lru_cache(maxsize=1)
def read_index(modified: int, size: int) -> dict[str, dict[str, Any]]:
    raw = (ROOT / "data/raw/diaphanum.jsonl").read_bytes()
    if sha256(raw).hexdigest() != INDEX_SHA:
        raise HTTPException(503, "Diaphanum index checksum mismatch")
    result = {}
    for line in raw.splitlines():
        item = json.loads(line)
        record = dict(
            item,
            source_file="aoc_details.parquet",
            ocid=item["tender_id"],
            award_index=0,
            source_url=item["portal_url"],
            company_id=None,
            currency=None,
            paise=None,
            source="Project Diaphanum R1 · " + item["state"],
            kind="award",
            id=-10000000 - item["source_row"],
        )
        reference = award_reference(record)
        result[reference] = dict(record, reference=reference)
    return result


def state_index() -> dict[str, dict[str, Any]]:
    try:
        info = (ROOT / "data/raw/diaphanum.jsonl").stat()
        return read_index(info.st_mtime_ns, info.st_size)
    except FileNotFoundError:
        return {}


@router.get("/awards/{reference}/evidence")
def evidence(reference: str) -> dict[str, Any]:
    row = state_index().get(reference)
    if not row:
        raise HTTPException(404, "Evidence not found")
    return {
        "publisher": "Project Diaphanum · CC BY 4.0",
        "dataset": "https://huggingface.co/datasets/shreyamm/project-diaphanum/tree/"
        + row["revision"]
        + "/ours",
        "note": "Selected fields from published award files. Rows start at 1. Currency unspecified.",
        "listing_file": "aoc_tenders.parquet",
        **row,
    }


def awards() -> list[dict[str, Any]]:
    with db.connect() as conn:
        rows = conn.execute(
            select(events.c.id, events.c.company_id, events.c.evidence).where(
                events.c.kind == "award"
            )
        )
        result: list[dict[str, Any]] = []
        for row_id, company_id, raw in rows:
            record = json.loads(raw)
            result.append(
                dict(
                    record,
                    reference=award_reference(record),
                    id=row_id,
                    company_id=company_id,
                    state=HP,
                    source_url=archive,
                    source="CivicDataLab · Himachal Pradesh",
                    currency="INR",
                )
            )
        if result:
            known = {r["reference"] for r in result}
            try:
                path = verified("himachal.jsonl.gz")
            except HTTPException:
                return result + list(state_index().values())
            for extra in trade_awards(path.stat().st_mtime_ns):
                if extra["reference"] not in known:
                    result.append(extra)
                    known.add(extra["reference"])
        return result + list(state_index().values())


def selection(
    state: Annotated[str, Query(max_length=80)] = "",
    q: Annotated[str, Query(max_length=200)] = "",
    buyer: Annotated[str, Query(max_length=500)] = "",
    supplier: Annotated[str, Query(max_length=500)] = "",
    start: Annotated[str, Query(pattern=r"^$|^\d{4}-\d{2}-\d{2}$")] = "",
    end: Annotated[str, Query(pattern=r"^$|^\d{4}-\d{2}-\d{2}$")] = "",
    sort: Annotated[str, Query(pattern=r"^(date|value)$")] = "date",
) -> list[dict[str, Any]]:
    try:
        for value in (start, end):
            if value:
                date.fromisoformat(value)
    except ValueError as exc:
        raise HTTPException(422, "Invalid calendar date") from exc
    if start and end and start > end:
        raise HTTPException(422, "Start date must precede or equal end date")
    q = q.strip()
    rows = [
        r
        for r in awards()
        if (not state or state == r["state"])
        and (not buyer or buyer == r["buyer"])
        and (not supplier or supplier == r["name"])
        and (not start or start <= r["date"])
        and (not end or r["date"] <= end)
        and (
            not q
            or any(
                q.casefold() in str(r.get(key, "")).casefold()
                for key in ("buyer", "name", "title", "state", "ref_no", "ocid")
            )
        )
    ]
    return sorted(
        rows,
        key=lambda r: ((r["paise"] or -1) if sort == "value" else r["date"], r["id"]),
        reverse=True,
    )


@router.get("/coverage")
def coverage() -> dict[str, Any]:
    rows = awards()
    dates = [r["date"] for r in rows]
    return {
        "total": len(rows),
        "states": dict(sorted(Counter(r["state"] for r in rows).items())),
        "trade_only": sum(r.get("company_id") is None and r["state"] == HP for r in rows),
        "from": min(dates, default=None),
        "to": max(dates, default=None),
        "buyers": sorted({r["buyer"] for r in rows}),
        "source_url": archive,
    }


@router.get("/awards")
def browse(
    rows: Annotated[list[dict[str, Any]], Depends(selection)],
    page: Annotated[int, Query(ge=1, le=1000000)] = 1,
) -> dict[str, Any]:
    months = Counter(r["date"][:7] for r in rows)
    amounts: Counter[str] = Counter()
    counts = Counter(r["name"] for r in rows)
    for r in rows:
        if r["paise"] is not None:
            amounts[r["name"]] += r["paise"]
    return {
        "total": len(rows),
        "paise": sum(amounts.values()),
        "unspecified": sum(r["paise"] is None for r in rows),
        "page": page,
        "items": rows[(page - 1) * 25 : page * 25],
        "months": sorted(months.items()),
        "suppliers": [
            {"name": n, "paise": v, "count": counts[n]} for n, v in amounts.most_common(10)
        ]
        or [{"name": n, "paise": None, "count": c} for n, c in counts.most_common(10)],
    }


@router.get("/awards.csv")
def export_awards(rows: Annotated[list[dict[str, Any]], Depends(selection)]) -> Response:
    fields = [
        "date",
        "buyer",
        "name",
        "title",
        "paise",
        "currency",
        "ocid",
        "award_index",
        "source_file",
        "source_row",
        "source_url",
        "state",
        "reported_value",
        "internal_id",
        "listing_row",
        "revision",
        "reference",
        "source",
    ]
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(fields)
    for r in rows:
        cells = [r.get(field, "") for field in fields]
        writer.writerow(
            [
                "'" + v if isinstance(v, str) and v.lstrip().startswith(("=", "+", "-", "@")) else v
                for v in cells
            ]
        )
    return Response(
        output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="procurement-awards.csv"'},
    )


@router.get("/awards/{reference}")
def award(reference: str) -> dict[str, Any]:
    for record in awards():
        if reference in (record["reference"], str(record["id"])):
            return record
    raise HTTPException(status_code=404, detail="Award not found")
