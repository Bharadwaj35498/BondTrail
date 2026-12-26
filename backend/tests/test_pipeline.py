"""Input reconciliation, match decisions, and cleanup of partial sources."""

import gzip
import json
from pathlib import Path

import pytest
from bondtrail.overrides import apply_overrides
from bondtrail.resolution import resolve_names
from bondtrail.sources import parse_awards
from bondtrail.store import normalize
from hypothesis import given
from hypothesis import strategies as st


@given(
    st.text(
        alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz.-&", min_size=1, max_size=70
    )
)
def test_normalization_is_idempotent(name: str) -> None:
    assert normalize(normalize(name)) == normalize(name)


def test_award_parser_reconciles_multi_award_release(tmp_path: Path) -> None:
    path = tmp_path / "test.gz"

    def award(name, amount):
        return {"suppliers": [{"name": name}], "value": {"currency": "INR", "amount": amount}}

    release = {
        "ocid": "test",
        "award": {"date": "2020-06-30"},
        "tender": {"title": "Test supply"},
        "awards": [
            award("Fixture Pvt Ltd", "100.25"),
            award("Unidentified", 12),
            award("Zero Ltd", 0),
        ],
    }
    with gzip.open(path, "wt", encoding="utf8") as f:
        f.write(json.dumps(release) + "\n")
    rows, counts = parse_awards(path)
    assert len(rows) == 1 and rows[0]["paise"] == 10025
    assert (rows[0]["award_index"], rows[0]["source_row"]) == (0, 1)
    assert counts == {
        "source_rows": 3,
        "excluded_unconfirmed_organization": 1,
        "excluded_date_or_value": 1,
    }


def test_override_resolves_an_alias_and_rejects_unknown_targets(tmp_path: Path) -> None:
    mapping = resolve_names({"sample limited", "distinct limited"}, 0.99)
    path = tmp_path / "overrides.csv"
    path.write_text(
        "normalized_alias,canonical_key,reason\nsample limited,distinct limited,fixture\n"
    )
    assert apply_overrides(mapping, path) == {"sample limited"}
    assert mapping["sample limited"] == "distinct limited"
    path.write_text("normalized_alias,canonical_key,reason\nsample limited,missing,fixture\n")
    with pytest.raises(ValueError):
        apply_overrides(mapping, path)
