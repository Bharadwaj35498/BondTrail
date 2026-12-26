"""Apply explicit source-name corrections after the automatic match pass."""

import csv
from pathlib import Path


def apply_overrides(mapping: dict[str, str], path: Path) -> set[str]:
    reviewed: set[str] = set()
    with path.open(encoding="utf8", newline="") as stream:
        for row in csv.DictReader(stream):
            alias, target = row["normalized_alias"], row["canonical_key"]
            if (
                alias in reviewed
                or alias not in mapping
                or target not in mapping
                or not row["reason"].strip()
            ):
                raise ValueError(f"Invalid or repeated organization override for {alias}")
            mapping[alias] = target
            reviewed.add(alias)
    for alias in reviewed:
        if mapping[mapping[alias]] != mapping[alias]:
            raise ValueError(f"Override chain for {alias}: use a canonical target")
    return reviewed
