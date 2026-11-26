"""T18: expected goals -> score matrix (0..10 x 0..10) -> markets."""

from __future__ import annotations

import numpy as np
from scipy.stats import poisson

MAX_GOALS = 10


def tau_matrix(lam: float, mu: float, rho: float, n: int) -> np.ndarray:
    """Dixon-Coles low-score correction factors for an n x n grid."""
    t = np.ones((n, n))
    t[0, 0] = 1 - lam * mu * rho
    t[0, 1] = 1 + lam * rho
    t[1, 0] = 1 + mu * rho
    t[1, 1] = 1 - rho
    return t


def score_matrix(lam: float, mu: float, rho: float = 0.0, max_goals: int = MAX_GOALS) -> np.ndarray:
    """P(home = i, away = j), renormalised over the grid so it sums to 1."""
    goals = np.arange(max_goals + 1)
    m = np.outer(poisson.pmf(goals, lam), poisson.pmf(goals, mu)) * tau_matrix(lam, mu, rho, max_goals + 1)
    m = np.clip(m, 0.0, None)
    return m / m.sum()


def markets(m: np.ndarray, top: int = 5) -> dict:
    i, j = np.indices(m.shape)
    flat = np.argsort(m, axis=None)[::-1][:top]
    return {
        "home": float(m[i > j].sum()),
        "draw": float(np.trace(m)),
        "away": float(m[i < j].sum()),
        "btts": float(m[1:, 1:].sum()),
        "over25": float(m[i + j >= 3].sum()),
        "scorelines": [
            {"home": int(h), "away": int(a), "p": float(m[h, a])}
            for h, a in zip(*np.unravel_index(flat, m.shape))
        ],
    }
