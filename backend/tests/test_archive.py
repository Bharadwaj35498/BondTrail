import gzip
import hashlib
import json
import os
from decimal import Decimal

import pytest
from bondtrail import archive
from bondtrail.api import app
from bondtrail.procurement import awards
from bondtrail.sources import HASHES, ROOT, is_trade_name
from fastapi.testclient import TestClient


def test_sources(tmp_path, monkeypatch):
    raw = tmp_path / "data/raw"
    raw.mkdir(parents=True)
    monkeypatch.setattr(archive, "ROOT", tmp_path)
    for name in HASHES:
        contents = b"%PDF-1.7 sample" if name.endswith(".pdf") else gzip.compress(b"{}")
        (raw / name).write_bytes(contents)
        monkeypatch.setitem(HASHES, name, hashlib.sha256(contents).hexdigest())
    c = TestClient(app)
    for name, expected in HASHES.items():
        path = "/api/v1/sources/" + name
        res = c.get(path)
        assert res.status_code == 200
        assert hashlib.sha256(res.content).hexdigest() == expected
        assert c.get(path, headers={"Range": "bytes=0-3"}).content == res.content[:4]
    assert c.get("/api/v1/sources/diaphanum-details.download").status_code == 404
    assert c.get("/api/v1/sources/release/0").status_code == 404
    assert c.get("/api/v1/matches/" + str(2**80)).status_code == 404


def test_filters():
    c = TestClient(app)
    for q in ["start=2020-02-30", "start=2020-01-02&end=2020-01-01"]:
        assert c.get("/api/v1/procurement/awards?" + q).status_code == 422
    assert is_trade_name("Example Enterprises")
    assert not is_trade_name("Someone Prop. Example Enterprises")
    assert not is_trade_name("Someone")


@pytest.mark.skipif(
    bool(os.getenv("DATABASE_URL"))
    or not (ROOT / "data/bondtrail.db").exists()
    or not (ROOT / "data/raw/himachal.jsonl.gz").exists(),
    reason="Integration check requires the pinned local snapshot",
)
def test_live_award_citations():
    rows = awards()
    assert len(rows) == len({r["reference"] for r in rows})
    additional = [r for r in rows if r["source_file"] == "aoc_details.parquet"]
    if additional:
        assert len(additional) == 5016
        assert len({r["state"] for r in additional}) == 31
        assert all(r["paise"] is None and r["company_id"] is None for r in additional)
        client = TestClient(app)
        sample = additional[0]
        path = "/api/v1/procurement/awards"
        assert (
            client.get(path + "/" + sample["reference"] + "/evidence").json()["tender_id"]
            == sample["ocid"]
        )
        assert client.get(path, params={"state": "Maharashtra"}).json()["total"] == 250
    rows = [r for r in rows if r["source_file"] == "himachal.jsonl.gz"]
    with gzip.open(ROOT / "data/raw/himachal.jsonl.gz", "rt", encoding="utf-8") as stream:
        releases = [json.loads(line) for line in stream]
    for r in rows:
        release = releases[r["source_row"] - 1]
        award = release["awards"][r["award_index"]]
        assert release["ocid"] == r["ocid"]
        assert award["suppliers"][0]["name"].strip() == r["name"]
        assert Decimal(str(award["value"]["amount"])) * 100 == r["paise"]
        assert (award.get("date") or release["award"]["date"])[:10] == r["date"]
    extras = [r for r in rows if r["company_id"] is None]
    assert len(extras) == 256
    c = TestClient(app)
    sample = extras[0]
    assert (
        c.get("/api/v1/procurement/awards/" + sample["reference"]).json()["name"] == sample["name"]
    )
    assert (
        c.get("/api/v1/sources/release/" + str(sample["source_row"])).json()["ocid"]
        == sample["ocid"]
    )


def test_currency_and_state(monkeypatch):
    from bondtrail import procurement

    rows = [
        dict(id=1, state="A", name="=Bad", date="2023-01-01", paise=None, reported_value="45"),
        dict(id=2, state="B", name="B", date="2022-02-01", paise=120),
    ]
    monkeypatch.setattr(procurement, "awards", lambda: rows)
    c = TestClient(app)
    url = "/api/v1/procurement/awards"
    result = c.get(url + "?sort=value").json()
    assert (
        result["paise"] == 120 and result["unspecified"] == 1 and result["items"][0]["state"] == "B"
    )
    assert c.get(url + "?state=A").json()["suppliers"][0]["paise"] is None
    assert "'=Bad" in c.get(url + ".csv?state=A").text
    assert c.get(url + "?state=unknown").json()["total"] == 0


def test_reject_changed_index(monkeypatch, tmp_path):
    from bondtrail import procurement

    monkeypatch.setattr(procurement, "ROOT", tmp_path)
    (tmp_path / "data/raw").mkdir(parents=True)
    assert procurement.state_index() == {}
    (tmp_path / "data/raw/diaphanum.jsonl").write_bytes(b"bad")
    assert TestClient(app).get("/api/v1/procurement/awards/test/evidence").status_code == 503


def test_schema_operations_are_unique():
    ids = [
        endpoint["operationId"]
        for path in app.openapi()["paths"].values()
        for endpoint in path.values()
    ]
    assert len(ids) == len(set(ids))
