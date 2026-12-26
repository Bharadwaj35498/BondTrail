"""Check drill-down and export against the same award selection."""

import csv
import io

from bondtrail import procurement
from bondtrail.api import app
from fastapi.testclient import TestClient


def test_procurement_filters_and_export(monkeypatch):
    rows = [
        {
            "id": 1,
            "buyer": "Roads",
            "name": "Example Ltd",
            "date": "2020-02-29",
            "paise": 200,
            "title": "=Formula",
            "source_row": 5,
        },
        {
            "id": 2,
            "buyer": "Health",
            "name": "Example Ltd",
            "date": "2020-03-01",
            "paise": 300,
            "title": "Other",
            "source_row": 6,
        },
    ]
    monkeypatch.setattr(procurement, "awards", lambda: rows)
    client = TestClient(app)
    path = "/api/v1/procurement/awards"
    params = {"buyer": "Roads", "end": "2020-02-29"}
    summary = client.get(path, params=params).json()
    assert summary["total"] == 1
    assert summary["paise"] == 200
    assert summary["months"] == [["2020-02", 1]]
    assert summary["suppliers"][0]["count"] == 1
    exported = list(csv.DictReader(io.StringIO(client.get(path + ".csv", params=params).text)))
    assert [(item["source_row"], item["title"]) for item in exported] == [("5", "'=Formula")]
