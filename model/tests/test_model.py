import math
import tempfile
import unittest
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import check_grad
from scipy.stats import poisson

from model import data, elo
from model.dixon_coles import decay_weights, fit, neg_log_likelihood
from model.predict import markets, score_matrix


def simulate(seed=1, seasons=3, n_teams=10, home=0.25, rho=0.0):
    """Double round-robin seasons with known strengths (rho=0: plain Poisson)."""
    rng = np.random.default_rng(seed)
    teams = [f"T{i:02d}" for i in range(n_teams)]
    attack = rng.normal(0, 0.3, n_teams)
    attack -= attack.mean()
    defence = rng.normal(0, 0.2, n_teams)
    rows, day = [], pd.Timestamp("2020-08-01")
    for s in range(seasons):
        for h in range(n_teams):
            for a in range(n_teams):
                if h == a:
                    continue
                lam = math.exp(home + attack[h] + defence[a])
                mu = math.exp(attack[a] + defence[h])
                rows.append({"season": f"20{20 + s}/{21 + s}", "date": day, "home": teams[h], "away": teams[a],
                             "hg": rng.poisson(lam), "ag": rng.poisson(mu)})
                day += pd.Timedelta(hours=8)
    return pd.DataFrame(rows), teams, attack, defence


class ScoreMatrixTest(unittest.TestCase):
    def test_sums_to_one_and_markets_are_consistent(self):
        m = score_matrix(1.6, 1.1, -0.08)
        self.assertAlmostEqual(m.sum(), 1.0, places=12)
        out = markets(m)
        self.assertAlmostEqual(out["home"] + out["draw"] + out["away"], 1.0, places=12)
        self.assertEqual(len(out["scorelines"]), 5)
        ps = [s["p"] for s in out["scorelines"]]
        self.assertEqual(ps, sorted(ps, reverse=True))

    def test_rho_zero_is_independent_poisson(self):
        m = score_matrix(1.4, 0.9, 0.0, max_goals=20)
        self.assertAlmostEqual(m[2, 1], poisson.pmf(2, 1.4) * poisson.pmf(1, 0.9), places=10)
        self.assertAlmostEqual(markets(m)["btts"], (1 - math.exp(-1.4)) * (1 - math.exp(-0.9)), places=10)

    def test_negative_rho_adds_draws(self):
        self.assertGreater(markets(score_matrix(1.3, 1.1, -0.1))["draw"], markets(score_matrix(1.3, 1.1, 0.0))["draw"])


class DixonColesTest(unittest.TestCase):
    def test_gradient_matches_finite_differences(self):
        df, teams, *_ = simulate(seasons=1, n_teams=6)
        pos = {t: i for i, t in enumerate(teams)}
        args = (df["home"].map(pos).to_numpy(), df["away"].map(pos).to_numpy(),
                df["hg"].to_numpy(float), df["ag"].to_numpy(float), np.linspace(0.3, 1, len(df)), 6)
        theta = np.random.default_rng(3).normal(0, 0.2, 14)
        theta[-1] = -0.07
        err = check_grad(lambda t: neg_log_likelihood(t, *args)[0], lambda t: neg_log_likelihood(t, *args)[1], theta)
        self.assertLess(err, 1e-3)

    def test_recovers_known_strengths(self):
        # Enough matches that sampling noise is small (estimates converge as seasons grow)
        df, teams, attack, defence = simulate(seasons=12, n_teams=10)
        m = fit(df, df["date"].max() + pd.Timedelta(days=1), half_life_days=1e6)
        order = [m.index(t) for t in teams]
        self.assertAlmostEqual(m.home, 0.25, delta=0.06)
        self.assertGreater(np.corrcoef(m.attack[order], attack)[0, 1], 0.93)
        self.assertGreater(np.corrcoef(m.defence[order], defence)[0, 1], 0.8)
        self.assertAlmostEqual(m.attack.sum(), 0.0, places=3)
        self.assertLess(abs(m.rho), 0.1)

    def test_uses_only_matches_before_the_cutoff(self):
        df, *_ = simulate(seasons=2)
        cutoff = df["date"].iloc[100]
        before = fit(df, cutoff)
        # Change every result after the cutoff: the fit must not move
        tampered = df.copy()
        tampered.loc[tampered["date"] >= cutoff, ["hg", "ag"]] = 9
        after = fit(tampered, cutoff)
        self.assertEqual(before.n_matches, 100)
        np.testing.assert_allclose(before.attack, after.attack)

    def test_time_decay_halves_weight_per_half_life(self):
        as_of = pd.Timestamp("2026-01-01")
        w = decay_weights(pd.Series([as_of, as_of - pd.Timedelta(days=182)]), as_of, 182)
        np.testing.assert_allclose(w, [1.0, 0.5])


class EloTest(unittest.TestCase):
    def test_expected_is_symmetric_and_updates_are_zero_sum(self):
        self.assertAlmostEqual(elo.expected_home(1500, 1500, 0), 0.5)
        self.assertGreater(elo.expected_home(1500, 1500), 0.5)
        df, *_ = simulate(seasons=1)
        r = elo.ratings(df)
        self.assertAlmostEqual(sum(r.values()), 1500 * len(r), places=6)

    def test_newcomers_start_below_average(self):
        df = pd.DataFrame([
            {"season": "2020/21", "date": pd.Timestamp("2020-09-01"), "home": "A", "away": "B", "hg": 1, "ag": 1},
            {"season": "2021/22", "date": pd.Timestamp("2021-09-01"), "home": "C", "away": "A", "hg": 1, "ag": 1},
        ])
        r = elo.ratings(df, as_of="2021-08-01")
        self.assertNotIn("C", r)
        self.assertLess(elo.ratings(df)["C"], 1500)


class DataTest(unittest.TestCase):
    def test_parses_a_season_file(self):
        csv = ("﻿Div,Date,Time,HomeTeam,AwayTeam,FTHG,FTAG,FTR,AvgCH,AvgCD,AvgCA\n"
               "E0,16/08/2025,12:30,Man United,Nott'm Forest,2,1,H,1.9,3.6,4.2\n"
               "E0,17/08/25,15:00,Arsenal,Chelsea,,,,2.0,3.4,3.9\n")
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "x.csv"
            p.write_text(csv, encoding="utf-8")
            df = data.parse_csv(p, "2526")
        self.assertEqual(len(df), 1)  # unplayed row dropped
        row = df.iloc[0]
        self.assertEqual((row.home, row.away, row.season), ("Manchester United", "Nottingham Forest", "2025/26"))
        self.assertEqual(row.date, pd.Timestamp("2025-08-16"))
        self.assertEqual((row.hg, row.ag, row.odds_h), (2, 1, 1.9))

    def test_season_label(self):
        self.assertEqual(data.season_label("2627"), "2026/27")
        with self.assertRaises(ValueError):
            data.season_label("26")


if __name__ == "__main__":
    unittest.main()
