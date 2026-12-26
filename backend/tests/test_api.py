"""Read-side integration checks on a temporary database."""

import json

from bondtrail import api
from bondtrail.store import companies, events, meta, normalize
from fastapi.testclient import TestClient
from sqlalchemy import create_engine


def test_company_journey(tmp_path, monkeypatch):
    db = create_engine(f"sqlite:///{tmp_path / 'test.db'}")
    meta.create_all(db)
    item = dict(
        name="Sample Ltd",
        kind="award",
        date="2020-05-31",
        paise=5500,
        source_row=3,
        source_file="himachal.jsonl.gz",
        buyer="Sample agency",
    )
    with db.begin() as conn:
        conn.execute(
            companies.insert(),
            dict(
                id="abc",
                name=item["name"],
                sector="Unclassified",
                aliases=json.dumps([item["name"]]),
                signals="[]",
            ),
        )
        conn.execute(
            events.insert(),
            dict(
                id=1,
                company_id="abc",
                kind=item["kind"],
                date=item["date"],
                paise=item["paise"],
                evidence=json.dumps(item),
            ),
        )
    monkeypatch.setattr(api, "db", db)
    c = TestClient(api.app)
    path = "/api/v1/companies"
    assert c.get(path, params={"query": "sample"}).json()["total"] == 1
    assert c.get(path, params={"query": "%"}).json()["total"] == 0
    assert c.get(path + "/abc").json()["totals"]["award"]["paise"] == 5500
    assert c.get(path + "/abc/evidence").json()["items"][0]["source_row"] == 3
    assert c.get(path + "/abc/graph").json()["items"][0]["name"] == "Sample agency"
    assert c.get("/api/v1/export/company/abc.csv").text.count("Sample Ltd") == 1
    assert c.get(path + "/missing").status_code == 404
    assert c.get(path, params={"size": 5000}).status_code == 422
    assert normalize("Sample Pvt. Ltd.") == "sample private limited"
