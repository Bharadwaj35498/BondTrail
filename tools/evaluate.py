"""Choose an acceptance threshold on development data, then report held-out results."""

import csv
import json
import random
from collections import defaultdict

from bondtrail.resolution import similarity
from bondtrail.sources import ROOT
from bondtrail.store import normalize


def evaluate():
    rows = list(csv.DictReader((ROOT / "data/gold/pairs.csv").open(encoding="utf8")))
    parent = {}

    def find(x):
        parent.setdefault(x, x)
        while parent[x] != x:
            x = parent[x]
        return x

    for r in rows:
        a, b = find(r["name_a"]), find(r["name_b"])
        parent[a] = b
    groups = defaultdict(list)
    for r in rows:
        groups[find(r["name_a"])].append(r)
    components = list(groups.values())
    random.Random(2301).shuffle(components)
    hold = []
    while len(hold) < int(0.25 * len(rows)):
        hold.extend(components.pop())
    train = [r for group in components for r in group]

    def metrics(items, t):
        tp = fp = fn = 0
        for r in items:
            a, b = normalize(r["name_a"]), normalize(r["name_b"])
            pred = a == b or similarity(a, b) >= t
            label = r["is_match"] == "1"
            tp += pred and label
            fp += pred and not label
            fn += not pred and label
        p = tp / max(tp + fp, 1)
        rec = tp / max(tp + fn, 1)
        return dict(
            n=len(items),
            positives=tp + fn,
            tp=tp,
            fp=fp,
            fn=fn,
            precision=p,
            recall=rec,
            f1=2 * p * rec / max(p + rec, 1e-9),
        )

    thresholds = [0.95, 0.96, 0.97, 0.98, 0.99, 1.0]
    best = max(
        thresholds, key=lambda t: (metrics(train, t)["precision"], metrics(train, t)["f1"], t)
    )
    result = dict(
        threshold=best,
        train=metrics(train, best),
        held_out=metrics(hold, best),
        reviewer="Codex name-only review",
    )
    reports = ROOT / "reports"
    reports.mkdir(exist_ok=True)
    (reports / "er_evaluation.json").write_text(json.dumps(result, indent=2))
    (reports / "er_evaluation.md").write_text(
        "# Organization-name evaluation\n\n"
        f"{len(rows)} source-name pairs labeled by Codex from their displayed names. Independent human or registry validation is pending. "
        "Names connected by any labeled pair stay in one split. The threshold prioritizes development precision, then F1. "
        "Hard negatives and near-duplicates are intentionally overrepresented. These metrics describe pair classification on this sample.\n\n"
        + "\n".join(
            f"- {label}: {m['n']} pairs, {m['positives']} positives, precision {m['precision']:.3f}, recall {m['recall']:.3f}, F1 {m['f1']:.3f}."
            for label, m in [("Development", result["train"]), ("Held out", result["held_out"])]
        )
        + f"\n\nAcceptance threshold {best:.2f}.\n",
        encoding="utf8",
    )
    print(result)


if __name__ == "__main__":
    evaluate()
