"""Fit Dixon-Coles + Elo on the cached history and export params JSON (T16/T19).

    uv run python -m model.fit [--as-of 2026-11-26] [--half-life 182] [--out out/params.json] [--refresh]

The JSON is loaded into Postgres with `pnpm db:load-params` and evaluated by packages/core.
"""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from . import data, elo
from .dixon_coles import fit

OUT = Path(__file__).resolve().parent.parent / "out" / "params.json"


def export(model, matches: pd.DataFrame, ratings: dict[str, float]) -> dict:
    played = matches[matches["date"] < model.as_of]
    last = {t: str(max(played.loc[played["home"] == t, "date"].max(), played.loc[played["away"] == t, "date"].max()).date())
            for t in model.teams}
    counts = pd.concat([played["home"], played["away"]]).value_counts()
    # Prior for a team the model has never seen: average of the three weakest current-season sides
    current = set(played.loc[played["season"] == played["season"].max(), "home"])
    strength = sorted((model.attack[i] - model.defence[i], i) for i, t in enumerate(model.teams) if t in current)
    weakest = [i for _, i in strength[:3]]
    return {
        "model": "dixon-coles",
        "league": "epl",
        "trainedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "asOf": model.as_of.isoformat(),
        "dataThrough": str(played["date"].max().date()),
        "halfLifeDays": model.half_life_days,
        "homeAdvantage": round(model.home, 6),
        "rho": round(model.rho, 6),
        "maxGoals": 10,
        "teams": {
            t: {"attack": round(float(model.attack[i]), 6), "defence": round(float(model.defence[i]), 6),
                "matches": int(counts.get(t, 0)), "lastPlayed": last[t]}
            for i, t in enumerate(model.teams)
        },
        "defaultTeam": {"attack": round(float(np.mean(model.attack[weakest])), 6),
                        "defence": round(float(np.mean(model.defence[weakest])), 6)},
        "elo": {"k": elo.K, "homeAdvantage": elo.HOME_ADVANTAGE,
                "ratings": {t: round(v, 1) for t, v in sorted(ratings.items())}},
        "data": {"source": "football-data.co.uk", "seasons": sorted(played["season"].unique().tolist()),
                 "matches": int(len(played))},
    }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--as-of", default=None, help="cutoff date (default: now)")
    p.add_argument("--half-life", type=float, default=182.0, help="time-decay half-life in days")
    p.add_argument("--out", type=Path, default=OUT)
    p.add_argument("--refresh", action="store_true", help="re-download every season")
    args = p.parse_args()

    matches = data.load_matches(refresh=args.refresh)
    as_of = pd.Timestamp(args.as_of) if args.as_of else pd.Timestamp.now().normalize() + pd.Timedelta(days=1)
    model = fit(matches, as_of, args.half_life)
    ratings = elo.ratings(matches, as_of)
    params = export(model, matches, ratings)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(params, indent=2, ensure_ascii=False) + "\n")

    current = matches[matches["season"] == matches["season"].max()]
    teams = sorted(set(current["home"]), key=lambda t: -(params["teams"][t]["attack"] - params["teams"][t]["defence"]))
    print(f"Fitted on {model.n_matches} matches ({', '.join(params['data']['seasons'])}) through {params['dataThrough']}")
    print(f"home advantage {model.home:.3f} (x{np.exp(model.home):.2f} goals), rho {model.rho:.3f}")
    print(f"{'team':<20}{'attack':>8}{'defence':>9}{'elo':>8}")
    for t in teams:
        print(f"{t:<20}{params['teams'][t]['attack']:>8.3f}{params['teams'][t]['defence']:>9.3f}{ratings[t]:>8.0f}")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
