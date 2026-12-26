# Organization-name evaluation

200 source-name pairs labeled by Codex from their displayed names. Independent human or registry validation is pending. Names connected by any labeled pair stay in one split. The threshold prioritizes development precision, then F1. Hard negatives and near-duplicates are intentionally overrepresented. These metrics describe pair classification on this sample.

- Development: 147 pairs, 53 positives, precision 1.000, recall 0.906, F1 0.950.
- Held out: 53 pairs, 21 positives, precision 1.000, recall 0.810, F1 0.895.

Acceptance threshold 0.96.
