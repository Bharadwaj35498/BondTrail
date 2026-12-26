"""Timing tests on deterministic artificial histories."""

import numpy as np
from bondtrail.analysis import History, adjustment, score, totals


def test_overlapping_windows_count_each_award_once():
    actual = totals(np.array([[0, 2]]), np.array([0, 2, 5, 6]), np.array([10, 20, 30, 40]), 3)
    assert actual.tolist() == [60]


def test_fdr_is_monotone_and_restores_input_order():
    assert np.allclose(adjustment([0.2, 0.01, 0.04]), [0.2, 0.03, 0.06])


def test_known_effect_and_peer_uncertainty():
    h = History("demo", np.array([0, 50, 100]), np.array([1, 10000, 1]), "demo")
    peers = [History(str(i), np.array([0, 100]), np.array([1, 1]), "demo") for i in range(5)]
    result = score(h, np.array([49, 50]), peers, 1, 2000)
    assert result and result["p"] < 0.05 and result["effect"] > 0.99
    assert score(h, np.array([-1, 50]), peers, 1) is None


def test_null_family():
    rng = np.random.default_rng(19)
    ps = []
    for i in range(80):
        dates = np.r_[0, np.sort(rng.integers(1, 400, size=18)), 400]
        h = History(str(i), dates, rng.integers(1, 1000, size=len(dates)), "test")
        result = score(h, rng.integers(0, 401, size=3), [h] * 5, 30, 499)
        assert result is not None
        ps.append(result["p"])
    assert sum(q < 0.05 for q in adjustment(ps)) <= 4
