# model — Dixon-Coles + Elo (Python)

```bash
pnpm model:fit        # from the repo root (or: cd model && uv run python -m model.fit)
pnpm model:test
pnpm db:load-params   # put the export into Postgres (model_params)
```

- `model/data.py` (T15): Premier League CSVs from football-data.co.uk, 2021/22 to the current season, cached
  in `data/raw/` (current season re-downloaded after 12 h). Team names mapped to API-Football's.
  Closing odds (`AvgC*`) are kept for benchmarking only.
- `model/dixon_coles.py` (T16): weighted Dixon-Coles, half-life 182 days, analytic gradient, L-BFGS-B.
  `fit(matches, as_of)` only sees matches before `as_of` (rule 3).
- `model/elo.py` (T17): K = 20, home advantage 60, promoted sides start at 1420.
- `model/predict.py` (T18): 0–10 score grid → 1X2, BTTS, over 2.5, top 5 scorelines.
  `packages/core` has the same maths in TypeScript; its tests check it against values from this code.
- `model/fit.py`: writes `out/params.json` (shape: `DixonColesParamsSchema` in `packages/core`).

Not done yet: walk-forward backtest + `eval_runs` (T21/T22), weekly refit job (T20), shrinking low-sample
teams (only if a backtest shows it helps, rule 10).
