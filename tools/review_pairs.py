"""Print candidate pairs for editorial labeling, without assigning identity labels."""

import polars as pl
from bondtrail.sources import ROOT, parse_awards
from bondtrail.store import normalize
from rapidfuzz import fuzz, process


def candidates():
    names = set(pl.read_parquet(ROOT / "data/interim/purchases.parquet")["name"])
    awards, _ = parse_awards(ROOT / "data/raw/himachal.jsonl.gz")
    names.update(r["name"] for r in awards)
    names = sorted(names)
    keys = [normalize(n) for n in names]
    unique = set()
    for i, key in enumerate(keys):
        for _, s, j in process.extract(key, keys, scorer=fuzz.ratio, limit=5):
            if i != j:
                unique.add(tuple(sorted((i, j))))
    ranked = sorted(unique, key=lambda p: (-fuzz.ratio(keys[p[0]], keys[p[1]]), p))
    return [(names[i], names[j]) for i, j in ranked]


if __name__ == "__main__":
    import sys

    pairs = candidates()
    for i in range(int(sys.argv[1]), int(sys.argv[2])):
        print(i, *pairs[i], sep=" | ")
