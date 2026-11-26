"""T17: Elo ratings, standard formula. An extra signal next to Dixon-Coles."""

from __future__ import annotations

import pandas as pd

K = 20.0
HOME_ADVANTAGE = 60.0
INITIAL = 1500.0
# Teams first seen after the first season are promoted sides: start them below average
NEWCOMER = 1420.0


def expected_home(r_home: float, r_away: float, home_advantage: float = HOME_ADVANTAGE) -> float:
    return 1.0 / (1.0 + 10 ** ((r_away - r_home - home_advantage) / 400))


def ratings(matches: pd.DataFrame, as_of: pd.Timestamp | str | None = None, k: float = K,
            home_advantage: float = HOME_ADVANTAGE) -> dict[str, float]:
    """Plays matches in date order (only those before `as_of`). Zero-sum updates."""
    df = matches if as_of is None else matches[matches["date"] < pd.Timestamp(as_of)]
    first_season = df["season"].min() if len(df) else None
    r: dict[str, float] = {}
    for season, home, away, hg, ag in df[["season", "home", "away", "hg", "ag"]].itertuples(index=False):
        for t in (home, away):
            if t not in r:
                r[t] = INITIAL if season == first_season else NEWCOMER
        score = 1.0 if hg > ag else 0.5 if hg == ag else 0.0
        delta = k * (score - expected_home(r[home], r[away], home_advantage))
        r[home] += delta
        r[away] -= delta
    return r
