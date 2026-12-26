"""Conservative name resolution with candidate blocking and complete-link acceptance."""

import itertools
import re
from collections import defaultdict

from rapidfuzz import fuzz
from rapidfuzz.distance import JaroWinkler


def stem(key: str) -> str:
    return re.sub(
        r"\s+(?:(?:private|pvt|p)\s+)?(?:limited|limite d|limit|li|ltd|lt d|lt|l)$", "", key
    )


def similarity(a: str, b: str) -> float:
    a, b = stem(a), stem(b)
    return (
        0.50 * fuzz.token_sort_ratio(a, b) / 100
        + 0.15 * fuzz.partial_ratio(a, b) / 100
        + 0.35 * JaroWinkler.normalized_similarity(a, b)
    )


def resolve_names(keys: set[str], threshold: float) -> dict[str, str]:
    blocks = defaultdict(set)
    for key in keys:
        compact = stem(key).replace(" ", "")
        for gram in {compact[n : n + 3] for n in range(len(compact) - 2)}:
            blocks[gram].add(key)
    pairs: set[tuple[str, str]] = set()
    for block in blocks.values():
        pairs.update((a, b) for a, b in itertools.combinations(sorted(block), 2))
    candidates = []
    for a, b in pairs:
        s = similarity(a, b)
        if s >= threshold:
            candidates.append((-s, a, b))
    parent = {k: k for k in keys}
    groups = {k: {k} for k in keys}
    for _, a, b in sorted(candidates):
        x, y = sorted((parent[a], parent[b]))
        if x == y or not all(similarity(i, j) >= threshold for i in groups[x] for j in groups[y]):
            continue
        for item in groups[y]:
            parent[item] = x
        groups[x].update(groups.pop(y))
    return parent
