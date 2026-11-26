# Tawaqo3: status

Last updated 2026-11-27. Task IDs refer to CLAUDE.md section 16. Not a git repository yet, so nothing is committed.

## Read this first

1. **Install the official Node 22.** The system Node (`/usr/bin/node`, Ubuntu's 22.22.1 on `libnode127`) crashes at random during garbage collection. The errors look like `Check failed: node->IsInUse()`, segfault, or exit code 133/139, and they come from Node, not the app. Install with nvm (`nvm install 22`, then `corepack enable`). On the official build (v22.23.5), the full stack served 60 of 60 requests with no crash.
2. **The folder was renamed** from `My Projects/project` to `My Projects/tawaqo3`. Since the rename, nothing has been rebuilt or tested: the forced reinstall was stopped mid-way. Run these once:
   ```bash
   pnpm install --force && pnpm build && pnpm typecheck && pnpm lint
   TEST_DATABASE_URL=postgres://tawaqo3:tawaqo3@localhost:5433/tawaqo3_test pnpm test
   pnpm model:test
   ```
   Before the rename, all of them passed: build, typecheck, lint, 27 API tests, 6 core tests and 11 Python tests.
3. **Docker** now always uses the project name `tawaqo3`: containers `tawaqo3-postgres-1` and `tawaqo3-redis-1`, volume `tawaqo3_postgres-data`. The data was copied over and checked: 380 fixtures, 2 model versions, and the test database. The old volume `project_postgres-data` is still there as a backup. Remove it with `docker volume rm project_postgres-data` once you're happy.

## Running it

```bash
pnpm db:up     # Postgres :5433, Redis :6380
pnpm dev       # web http://localhost:3000, API http://localhost:4000/api/v1
```

- **Website:** shows **sample data** (hand-written fixtures and accuracy numbers), because `API_BASE_URL` is not set for the web app.
- **API:** reads Postgres (`apps/api/.env`: `DATA_SOURCE=postgres`). It holds real 2024/25 Premier League fixtures, all already played.
- **Real predictions are not on screen yet** (see "Remaining").

## Done

| Area | What exists | Checked by |
|---|---|---|
| Design | claude.ai design canvas (Home, Match, Accuracy, How it works, EN/AR) | — |
| T01 | Turborepo + pnpm monorepo: `apps/web`, `apps/api`, `packages/contracts`, `packages/db`, `packages/core`, `model/` | builds |
| T03, T08 | Drizzle schema for every Phase 1 table, 2 migrations. A database trigger blocks UPDATE/DELETE on `predictions` (rule 4); check constraints on probabilities and teams. Idempotent seed, `db:reset` | rejected writes were tried against the real DB |
| T04 | NestJS app: config validated with Zod, `/health` (database + Redis), BullMQ queues only when `REDIS_URL` is set | e2e tests |
| T35, T36 (read side) | Zod contracts plus sample payloads. `GET /fixtures`, `/fixtures/:id`, `/fixtures/:id/predictions` from samples or Postgres. Non-UUID ids return 404 | 27 API tests (incl. Postgres) |
| T39–T43 | Next.js pages Home, Match, Accuracy, How it works. English + Arabic (RTL), language switch, colours from the design | build + page checks in both languages |
| T07 | API-Football client: Zod-checked responses, pagination, raw responses saved to `raw_payloads`, quota tracked in Redis (daily + per-minute + provider header), reserve of 5 requests | unit tests with fake responses |
| T09, T10 | `sync-leagues` (weekly) and `sync-fixtures` (every 6 h) jobs, scheduled when `INGESTION_ENABLED=true`. One-off CLI `pnpm --filter api ingest …` | integration test on Postgres, then a real run |
| Real ingestion | 2024/25 Premier League: 20 teams, 380 fixtures | matched football-data.co.uk 380/380 (scores and dates); final table correct |
| T15 | football-data.co.uk history, 2021/22 to the current season (2,010 matches, closing odds), team names mapped to API-Football's | season tables match the real ones; integrity checks pass |
| T16 | Dixon-Coles with time decay (half-life 182 days), analytic gradient, fits only on data before the cutoff | 11 Python tests: recovers simulated strengths, no leakage |
| T17 | Elo (Python over history, TypeScript for live updates) | tests |
| T18, T19 | Scoreline grid → 1X2 / BTTS / over 2.5 / top 5, in Python and in `packages/core` (TypeScript). `pnpm db:load-params` stores versions and skips repeats | TypeScript matches Python to 1e-9 |
| Model quality (rough) | Out-of-sample 2025/26: log-loss naive 1.084, **Dixon-Coles 1.029**, closing odds 1.012 (+1.7% gap; target ≤5%). Top-pick hit rate 47% | one-off script, not the T21 harness |

## Remaining

### Decisions for you
- **Paid API-Football plan.** The free plan only serves seasons 2022–2024, so it can't see live fixtures. `apps/api/.env` has `API_FOOTBALL_SEASON=2024` as a dev workaround.
- **Or use football-data.co.uk's free fixtures file** for upcoming matches (needs your OK).
- **Libraries not listed in CLAUDE.md:** Jest, Supertest, `@nestjs/config`, the `postgres` driver (v3), drizzle-kit, tsx, ioredis, uv (installed via pipx).
- **Rotate the API-Football key,** since it was pasted in chat. It lives only in `apps/api/.env` (git-ignored).
- **Create the git repository** and make the first commit.

### Next tasks, in order
1. **T21/T22:** walk-forward backtest harness. Writes `eval_runs` and compares Dixon-Coles with the naive prior and closing odds. Rule 10 needs it before any model change ships.
2. **Shortcut to real predictions:** an upcoming-fixtures source, a model-only `predict-fixture` job (`is_fallback = true`), and `API_BASE_URL` set for the web app.
3. **T11** `sync-results`, **T30** `settle-predictions`, **T20** weekly refit job.
4. **T23–T29:** Jev layer (SDK setup, state builder, 5 questions, blend + calibration, fallback, Gate 1).
5. **T33–T34:** explanations (LangChain.js). **T37:** accuracy from settled predictions (the endpoint still serves samples). **T38/T44:** admin. **T12–T14:** team stats, injuries, odds jobs.
6. **T02, T05, T06:** hosting, CI, Sentry.

### Known gaps
- **Small-sample teams:** newly promoted sides with only a few matches (e.g. Hull, 11) get noisy ratings. Shrinking them toward a prior should help, but only ships if the backtest shows it (rule 10).
- **Duplicate model version:** `model_params` holds an identical v1 and v2, loaded before the duplicate check existed. Harmless.
- **League page** is still a "coming soon" placeholder.
