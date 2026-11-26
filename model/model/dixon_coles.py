"""T16: Dixon-Coles (1997) with exponential time decay.

log(lambda_home) = home + attack[h] + defence[a]
log(mu_away)     =        attack[a] + defence[h]
`defence` is "goals conceded" strength: higher means a weaker defence.
sum(attack) = 0 is enforced with a quadratic penalty (the model is otherwise invariant to
shifting attack up and defence down by the same amount).
"""

from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.special import gammaln

from .predict import markets, score_matrix

RHO_BOUNDS = (-0.25, 0.25)
_PENALTY = 100.0


@dataclass
class DixonColes:
    teams: list[str]
    attack: np.ndarray
    defence: np.ndarray
    home: float
    rho: float
    half_life_days: float
    as_of: pd.Timestamp
    n_matches: int

    def index(self, team: str) -> int:
        return self.teams.index(team)

    def expected_goals(self, home: str, away: str) -> tuple[float, float]:
        h, a = self.index(home), self.index(away)
        lam = math.exp(self.home + self.attack[h] + self.defence[a])
        mu = math.exp(self.attack[a] + self.defence[h])
        return lam, mu

    def predict(self, home: str, away: str) -> dict:
        lam, mu = self.expected_goals(home, away)
        return {"xg_home": lam, "xg_away": mu, **markets(score_matrix(lam, mu, self.rho))}


def decay_weights(dates: pd.Series, as_of: pd.Timestamp, half_life_days: float) -> np.ndarray:
    age = (as_of - dates).dt.total_seconds().to_numpy() / 86_400
    return np.exp(-math.log(2) / half_life_days * age)


def _unpack(theta: np.ndarray, n: int):
    return theta[:n], theta[n : 2 * n], theta[2 * n], theta[2 * n + 1]


def neg_log_likelihood(theta, hi, ai, x, y, w, n):
    """Weighted negative log-likelihood and its gradient."""
    attack, defence, home, rho = _unpack(theta, n)
    log_lam = home + attack[hi] + defence[ai]
    log_mu = attack[ai] + defence[hi]
    lam, mu = np.exp(log_lam), np.exp(log_mu)

    # Low-score correction tau and its derivatives (w.r.t. log lam, log mu, rho)
    tau = np.ones_like(lam)
    d_lam = np.zeros_like(lam)
    d_mu = np.zeros_like(lam)
    d_rho = np.zeros_like(lam)
    m00, m01, m10, m11 = (x == 0) & (y == 0), (x == 0) & (y == 1), (x == 1) & (y == 0), (x == 1) & (y == 1)
    tau[m00] = 1 - lam[m00] * mu[m00] * rho
    tau[m01] = 1 + lam[m01] * rho
    tau[m10] = 1 + mu[m10] * rho
    tau[m11] = 1 - rho
    tau = np.maximum(tau, 1e-10)
    d_lam[m00] = -lam[m00] * mu[m00] * rho / tau[m00]
    d_mu[m00] = d_lam[m00]
    d_rho[m00] = -lam[m00] * mu[m00] / tau[m00]
    d_lam[m01] = lam[m01] * rho / tau[m01]
    d_rho[m01] = lam[m01] / tau[m01]
    d_mu[m10] = mu[m10] * rho / tau[m10]
    d_rho[m10] = mu[m10] / tau[m10]
    d_rho[m11] = -1 / tau[m11]

    ll = w * (np.log(tau) + x * log_lam - lam + y * log_mu - mu - gammaln(x + 1) - gammaln(y + 1))
    g_lam = w * (x - lam + d_lam)
    g_mu = w * (y - mu + d_mu)

    grad = np.zeros_like(theta)
    grad[:n] = np.bincount(hi, g_lam, n) + np.bincount(ai, g_mu, n)
    grad[n : 2 * n] = np.bincount(ai, g_lam, n) + np.bincount(hi, g_mu, n)
    grad[2 * n] = g_lam.sum()
    grad[2 * n + 1] = (w * d_rho).sum()

    s = attack.sum()
    value = -ll.sum() + _PENALTY * s * s
    grad = -grad
    grad[:n] += 2 * _PENALTY * s
    return value, grad


def fit(matches: pd.DataFrame, as_of: pd.Timestamp | str, half_life_days: float = 182.0) -> DixonColes:
    """Fits on matches strictly before `as_of` (rule 3: nothing after the cutoff)."""
    as_of = pd.Timestamp(as_of)
    df = matches[matches["date"] < as_of]
    if len(df) < 50:
        raise ValueError(f"only {len(df)} matches before {as_of.date()}")
    teams = sorted(set(df["home"]) | set(df["away"]))
    pos = {t: k for k, t in enumerate(teams)}
    n = len(teams)
    hi = df["home"].map(pos).to_numpy()
    ai = df["away"].map(pos).to_numpy()
    x = df["hg"].to_numpy(float)
    y = df["ag"].to_numpy(float)
    w = decay_weights(df["date"], as_of, half_life_days)

    theta0 = np.concatenate([np.zeros(2 * n), [0.25, -0.05]])
    bounds = [(None, None)] * (2 * n) + [(None, None), RHO_BOUNDS]
    res = minimize(neg_log_likelihood, theta0, args=(hi, ai, x, y, w, n), jac=True, method="L-BFGS-B", bounds=bounds)
    if not res.success:
        raise RuntimeError(f"Dixon-Coles fit did not converge: {res.message}")
    attack, defence, home, rho = _unpack(res.x, n)
    return DixonColes(teams, attack.copy(), defence.copy(), float(home), float(rho), half_life_days, as_of, len(df))
