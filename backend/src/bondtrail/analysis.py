"""Compute reproducible conditional timing statistics for eligible company histories."""

import hashlib
from dataclasses import dataclass
from typing import Any

import numpy as np


@dataclass(frozen=True)
class History:
    name: str
    dates: np.ndarray
    amounts: np.ndarray
    sector: str


def totals(schedules: np.ndarray, dates: np.ndarray, values: np.ndarray, window: int) -> np.ndarray:
    """Compute union-of-window award value using sorted purchase dates."""
    result = np.zeros(len(schedules), dtype=float)
    for day, amount in zip(dates, values, strict=True):
        covered = ((schedules <= day) & (schedules >= day - window)).any(axis=1)
        result += covered * amount
    return result


def adjustment(p_values: list[float]) -> list[float]:
    if not p_values:
        return []
    p = np.asarray(p_values)
    order = np.argsort(p)
    ranked = p[order] * len(p) / np.arange(1, len(p) + 1)
    adjusted = np.empty_like(ranked)
    adjusted[order] = np.minimum(1, np.minimum.accumulate(ranked[::-1])[::-1])
    return [float(value) for value in adjusted]


def score(
    company: History,
    purchases: np.ndarray,
    peers: list[History],
    window: int,
    permutations: int = 10000,
) -> dict[str, Any] | None:
    if len(company.dates) < 3 or len(purchases) < 2 or len(peers) < 5:
        return None
    low, high = int(min(company.dates)), int(max(company.dates))
    if high <= low or min(purchases) < low or max(purchases) > high:
        return None
    seed = int.from_bytes(hashlib.sha256(f"{company.name}/{window}".encode()).digest()[:8], "big")
    rng = np.random.default_rng(seed)
    observed = totals(purchases[None, :], company.dates, company.amounts, window)[0]
    exceed = 0
    for offset in range(0, permutations, 128):
        random_dates = rng.integers(
            low, high + 1, size=(min(128, permutations - offset), len(purchases))
        )
        exceed += int(
            (totals(random_dates, company.dates, company.amounts, window) >= observed).sum()
        )
    # Normalize by total award value so a large supplier does not dominate the comparison.
    share = observed / company.amounts.sum()
    peer_shares = np.array(
        [totals(purchases[None, :], p.dates, p.amounts, window)[0] / p.amounts.sum() for p in peers]
    )
    effects = share - rng.choice(peer_shares, size=(2000, len(peers))).mean(axis=1)
    lo, hi = np.quantile(effects, [0.025, 0.975])
    return dict(
        window=window,
        observed_paise=int(observed),
        effect=float(share - peer_shares.mean()),
        ci_low=float(lo),
        ci_high=float(hi),
        p=(1 + exceed) / (1 + permutations),
        n_purchases=len(purchases),
        n_contracts=len(company.dates),
        peers=[p.name for p in peers],
    )
