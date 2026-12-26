"""Publish immutable source snapshots into a transactional research database."""

import json
import os
import re
import unicodedata
from collections import defaultdict
from datetime import date
from pathlib import Path
from typing import Any

import numpy as np
import polars as pl
from sqlalchemy import (
    BigInteger,
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    delete,
)
from sqlalchemy.engine import Engine

from .analysis import History, adjustment, score
from .sources import ROOT

meta = MetaData()
companies = Table(
    "company",
    meta,
    Column("id", String(32), primary_key=True),
    Column("name", Text, nullable=False),
    Column("aliases", Text, nullable=False),
    Column("sector", Text, nullable=False),
    Column("signals", Text, nullable=False),
)
events = Table(
    "event",
    meta,
    Column("id", Integer, primary_key=True),
    Column("company_id", ForeignKey("company.id"), nullable=False, index=True),
    Column("kind", String(10), nullable=False),
    Column("date", String(10), nullable=False),
    Column("paise", BigInteger, nullable=False),
    Column("evidence", Text, nullable=False),
)


def engine() -> Engine:
    return create_engine(os.getenv("DATABASE_URL") or f"sqlite:///{ROOT / 'data/bondtrail.db'}")


def normalize(name: str) -> str:
    text = unicodedata.normalize("NFKC", name).lower().replace("&", " and ")
    text = re.sub(r"^\s*m\s*/\s*s\b", "", text)
    words = re.findall(r"[^\W_]+", text)
    expansions = {
        "pvt": "private",
        "ltd": "limited",
        "co": "company",
        "infra": "infrastructure",
    }
    return " ".join(expansions.get(w, w) for w in words)


def sector(name: str) -> str:
    for label, pattern in [
        ("Construction", r"construct|infrast|engineering|cement"),
        ("Health", r"pharma|medic|hospital"),
        ("Energy", r"power|energy|hydro"),
        ("Food", r"food|agri|edible|dairy|sugar"),
        ("Metals", r"steel|metal|castings|iron"),
        ("Technology", r"technolog|software|infotech"),
    ]:
        if re.search(pattern, name):
            return label
    return "Unclassified"


def publish(root: Path = ROOT) -> None:
    import hashlib

    source = root / "data/interim"
    purchases, redemptions, awards = (
        pl.read_parquet(source / f"{s}.parquet").to_dicts()
        for s in ("purchases", "redemptions", "himachal")
    )
    by_bond = {}
    for row in redemptions:
        if row["bond"] in by_bond:
            raise ValueError("Duplicate redemption bond identifier")
        by_bond[row["bond"]] = row
    groups = defaultdict(list)
    seen = set()
    for row in purchases:
        if row["bond"] in seen:
            raise ValueError("Duplicate purchased bond identifier")
        seen.add(row["bond"])
        redemption = by_bond.get(row["bond"])
        if redemption:
            if row["paise"] != redemption["paise"]:
                raise ValueError("Denomination mismatch")
            row["redemption"] = redemption
    from .resolution import resolve_names, similarity

    threshold = json.loads((root / "reports/er_evaluation.json").read_text())["threshold"]
    mapping = resolve_names({normalize(r["name"]) for r in purchases + awards}, threshold)
    from .overrides import apply_overrides

    reviewed = apply_overrides(mapping, root / "data/overrides/entity_overrides.csv")
    for row in purchases + awards:
        key = normalize(row["name"])
        target = mapping[key]
        row["match_method"] = (
            "normalized name" if key == target else "complete-link name similarity"
        )
        row["match_score"] = 1.0 if key == target else similarity(key, target)
        if key in reviewed:
            row["match_method"] = "reviewed override"
        groups[target].append(row)
    profiles = []
    entries: list[dict[str, Any]] = []
    histories = {}
    schedules = {}
    for key, rows in sorted(groups.items()):
        company_id = hashlib.sha256(key.encode()).hexdigest()[:24]
        aliases = sorted({row["name"] for row in rows})
        profiles.append(
            dict(
                id=company_id,
                name=aliases[0],
                aliases=json.dumps(aliases),
                sector=sector(key),
            )
        )
        facts = [(r["kind"], date.fromisoformat(r["date"]).toordinal(), r["paise"]) for r in rows]
        contracts = [(d, v) for k, d, v in facts if k == "award"]
        schedules[company_id] = np.array([d for k, d, v in facts if k == "purchase"], dtype=int)
        if contracts:
            histories[company_id] = History(
                company_id,
                np.array([d for d, v in contracts]),
                np.array([v for d, v in contracts], dtype=np.int64),
                sector(key),
            )
        for row in rows:
            entries.append(
                dict(
                    id=len(entries) + 1,
                    company_id=company_id,
                    kind=row["kind"],
                    date=row["date"],
                    paise=row["paise"],
                    evidence=json.dumps(row, ensure_ascii=False),
                )
            )
    signals = defaultdict(list)
    all_scores = []
    sizes = [float(h.amounts.sum()) for h in histories.values()]
    cuts = np.quantile(sizes, [0.25, 0.5, 0.75]) if sizes else np.array([], dtype=float)
    for key, h in histories.items():
        dates = schedules[key]
        if len(dates) < 2 or len(h.dates) < 3 or h.sector == "Unclassified":
            continue
        candidates = [
            peer
            for pid, peer in histories.items()
            if not len(schedules[pid])
            and peer.sector == h.sector
            and np.searchsorted(cuts, peer.amounts.sum()) == np.searchsorted(cuts, h.amounts.sum())
            and peer.dates.min() <= dates.min()
            and peer.dates.max() >= dates.max()
        ]
        peers = sorted(candidates, key=lambda p: (abs(p.amounts.sum() - h.amounts.sum()), p.name))[
            :5
        ]
        for window in (90, 180, 365):
            result = score(h, dates, peers, window)
            if result:
                signals[key].append(result)
                all_scores.append(result)
    for result, q in zip(all_scores, adjustment([r["p"] for r in all_scores]), strict=True):
        result["q"] = q
    for profile in profiles:
        profile["signals"] = json.dumps(signals[profile["id"]])
    db = engine()
    meta.create_all(db)
    with db.begin() as conn:
        conn.execute(delete(events))
        conn.execute(delete(companies))
        if profiles:
            conn.execute(companies.insert(), profiles)
        if entries:
            conn.execute(events.insert(), entries)
    db.dispose()
    print(
        f"Published {len(profiles)} company profiles, {len(entries)} events, {len(all_scores)} eligible tests."
    )
