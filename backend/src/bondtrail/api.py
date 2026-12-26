"""Read-only HTTP interface to the last complete BondTrail snapshot."""

import csv
import io
import json
from collections import defaultdict
from typing import Annotated, Any

from fastapi import APIRouter, FastAPI, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import func, select
from sqlalchemy.engine import Connection, RowMapping

from . import schemas
from .archive import router as archive_router
from .http_policy import local_headers
from .procurement import award_reference
from .procurement import router as procurement_router
from .sources import ROOT
from .store import companies, engine, events

app = FastAPI(title="BondTrail", version="0.1.0")
api = APIRouter(prefix="/api/v1")
db = engine()
Page = Annotated[int, Query(ge=1, le=1000000)]
Size = Annotated[int, Query(ge=1, le=100)]
sources = json.loads((ROOT / "data/sources.json").read_text())


def require_company(conn: Connection, company_id: str) -> RowMapping:
    row = conn.execute(select(companies).where(companies.c.id == company_id)).mappings().first()
    if row is None:
        raise HTTPException(404, "Company not found")
    return row


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@api.get("/companies", response_model=schemas.PageResult[schemas.Organization])
def search(
    query: Annotated[str, Query(max_length=200)] = "",
    sector: str = "",
    page: Page = 1,
    size: Size = 30,
) -> dict[str, Any]:
    stmt = select(companies.c.id, companies.c.name, companies.c.sector)
    if query.strip():
        stmt = stmt.where(companies.c.aliases.icontains(query.strip(), autoescape=True))
    if sector:
        stmt = stmt.where(companies.c.sector == sector)
    with db.connect() as conn:
        total = conn.scalar(select(func.count()).select_from(stmt.subquery()))
        rows = conn.execute(
            stmt.order_by(companies.c.name, companies.c.id).limit(size).offset((page - 1) * size)
        )
        return {"total": total, "page": page, "items": [dict(r._mapping) for r in rows]}


@api.get("/companies/{company_id}", response_model=schemas.Profile)
def company(company_id: str) -> dict[str, Any]:
    with db.connect() as conn:
        row = require_company(conn, company_id)
        sums = conn.execute(
            select(events.c.kind, func.count(), func.sum(events.c.paise))
            .where(events.c.company_id == company_id)
            .group_by(events.c.kind)
        )
        totals = {k: {"count": n, "paise": int(v)} for k, n, v in sums}
        awards = conn.execute(
            select(events.c.evidence).where(
                events.c.company_id == company_id, events.c.kind == "award"
            )
        ).scalars()
        buyers: dict[str, int] = defaultdict(int)
        for raw in awards:
            a = json.loads(raw)
            buyers[a["buyer"]] += a["paise"]
        return {
            "id": row["id"],
            "name": row["name"],
            "aliases": json.loads(row["aliases"]),
            "sector": row["sector"],
            "totals": totals,
            "signals": json.loads(row["signals"]),
            "concentration_hhi": sum((n / sum(buyers.values())) ** 2 for n in buyers.values())
            if buyers
            else None,
        }


@api.get("/companies/{company_id}/timeline", response_model=schemas.PageResult[schemas.Evidence])
@api.get("/companies/{company_id}/evidence", response_model=schemas.PageResult[schemas.Evidence])
def evidence(company_id: str, page: Page = 1, size: Size = 50) -> dict[str, Any]:
    with db.connect() as conn:
        require_company(conn, company_id)
        stmt = select(events).where(events.c.company_id == company_id)
        total = conn.scalar(select(func.count()).select_from(stmt.subquery()))
        rows = conn.execute(
            stmt.order_by(events.c.date, events.c.id).limit(size).offset((page - 1) * size)
        ).mappings()
        items = []
        for r in rows:
            item = json.loads(r["evidence"])
            if item["kind"] == "award" and "ocid" in item and "award_index" in item:
                item["award_reference"] = award_reference(item)
            items.append(dict(item, match_id=r["id"], source_url=sources[item["source_file"]]))
        return {"items": items, "page": page, "total": total}


@api.get("/companies/{company_id}/graph", response_model=schemas.Graph)
def graph(company_id: str, page: Page = 1, size: Size = 50) -> dict[str, Any]:
    with db.connect() as conn:
        profile = require_company(conn, company_id)
        raw = conn.execute(
            select(events.c.evidence).where(events.c.company_id == company_id)
        ).scalars()
        values: dict[tuple[str, str], int] = defaultdict(int)
        for entry in raw:
            row = json.loads(entry)
            if row["kind"] == "award":
                values[("awarding body", row["buyer"])] += row["paise"]
            elif row.get("redemption"):
                values[("recipient party", row["redemption"]["name"])] += row["paise"]
        group = sorted(values.items(), key=lambda entry: (-entry[1], entry[0]))
        links = [
            dict(
                source=company_id,
                target=f"{kind}/{name}",
                name=name,
                kind=kind,
                paise=v,
            )
            for (kind, name), v in group[(page - 1) * size : page * size]
        ]
        return {
            "company": profile["name"],
            "items": links,
            "page": page,
            "total": len(group),
        }


@api.get("/signals/top", response_model=schemas.PageResult[schemas.RankedSignal])
def signals(window: int = 180, page: Page = 1, size: Size = 30, min_n: int = 2) -> dict[str, Any]:
    if window not in (90, 180, 365) or min_n < 1:
        raise HTTPException(422, "Invalid window or sample size")
    with db.connect() as conn:
        rows = conn.execute(
            select(companies.c.id, companies.c.name, companies.c.signals).where(
                companies.c.signals != "[]"
            )
        )
        items = [
            dict(s, company_id=i, name=n)
            for i, n, data in rows
            for s in json.loads(data)
            if s["window"] == window and s["n_purchases"] >= min_n
        ]
    items.sort(key=lambda s: (s["q"], -s["effect"], s["company_id"]))
    return {
        "items": items[(page - 1) * size : page * size],
        "total": len(items),
        "page": page,
    }


@api.get("/matches/{match_id}", response_model=schemas.Match)
def match(match_id: int) -> dict[str, Any]:
    if not 0 < match_id < 2**63:
        raise HTTPException(404, "Match not found")
    with db.connect() as conn:
        row = conn.execute(select(events).where(events.c.id == match_id)).mappings().first()
        if row is None:
            raise HTTPException(404, "Match not found")
        data = json.loads(row["evidence"])
        return {
            "company_id": row["company_id"],
            "raw_name": data["name"],
            "method": data.get("match_method", "normalized name"),
            "similarity": data.get("match_score", 1.0),
            "source_file": data["source_file"],
            "source_row": data["source_row"],
            "source_url": sources[data["source_file"]],
        }


@api.get("/meta/methodology", response_model=schemas.Method)
def methodology() -> dict[str, Any]:
    return {
        "scope": "Himachal Pradesh archive",
        "windows_days": [90, 180, 365],
        "permutations": 10000,
        "minimum_purchases": 2,
        "minimum_contracts": 3,
        "required_peers": 5,
        "sources": sources,
        "interpretation": "Exploratory timing associations within the available records.",
    }


@api.get("/export/company/{company_id}.csv")
def export(company_id: str) -> Response:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "date",
            "kind",
            "organization",
            "value_paise",
            "source_file",
            "source_row",
            "source_url",
        ]
    )
    with db.connect() as conn:
        require_company(conn, company_id)
        rows = conn.execute(
            select(events.c.evidence)
            .where(events.c.company_id == company_id)
            .order_by(events.c.date, events.c.id)
        ).scalars()
        for raw in rows:
            r = json.loads(raw)
            name = r["name"]
            if name.lstrip().startswith(("=", "+", "-", "@")):
                name = "'" + name
            writer.writerow(
                [
                    r["date"],
                    r["kind"],
                    name,
                    r["paise"],
                    r["source_file"],
                    r["source_row"],
                    sources[r["source_file"]],
                ]
            )
    return Response(
        output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{company_id}.csv"'},
    )


app.middleware("http")(local_headers)
app.include_router(api)
app.include_router(archive_router)

app.include_router(procurement_router)
