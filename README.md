# Tawaqo3 (توقّع)

Football match predictions for the Premier League: home, draw or away probabilities, both teams to score, over 2.5 goals and likely scorelines, each with a short plain-language explanation.

For entertainment only. No real-money betting, no bookmaker links.

**Status:** in progress. The data pipeline, statistical model and API work end to end; real predictions are not on the website yet. See [docs/STATUS.md](docs/STATUS.md).

## How a prediction is made

1. A **Dixon-Coles (Poisson) model** gives base probabilities. It is refit weekly on all settled results.
2. A **decision model** adjusts those probabilities for context the statistics cannot see: injuries, lineups, derbies, fixture congestion.
3. The two are **blended and calibrated** on backtest log-loss.
4. An LLM writes a two- or three-sentence explanation using only numbers returned by tools.
5. Every prediction is stored and settled against the real result, feeding refits and accuracy tracking.

## Stack

| Part | Tech |
| --- | --- |
| Web | Next.js, Tailwind, shadcn/ui |
| API and jobs | NestJS, BullMQ, Redis |
| Data | PostgreSQL, Drizzle ORM, Zod contracts shared across apps |
| Model | Python (pandas, scipy, statsmodels) |
| Repo | Turborepo, pnpm |

## Layout

```
apps/web        Next.js frontend
apps/api        NestJS REST API and background jobs
packages/       Shared contracts, database schema and core maths
model/          Python model fitting and backtests
```

## Run locally

```bash
pnpm install
pnpm db:up     # Postgres and Redis in Docker
pnpm dev       # web on :3000, API on :4000
```
