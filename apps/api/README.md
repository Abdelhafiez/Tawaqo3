# apps/api — Tawaqo3 backend (NestJS 11)

REST API under `/api/v1` plus BullMQ queues, in one NestJS app (CLAUDE.md section 2).

```bash
pnpm --filter api dev        # http://localhost:4000/api/v1 (watch mode)
pnpm --filter api build && pnpm --filter api start
pnpm --filter api test       # e2e tests (sample data)
TEST_DATABASE_URL=postgres://tawaqo3:tawaqo3@localhost:5433/tawaqo3_test pnpm --filter api test   # + Postgres tests
docker run -d --rm --name tawaqo3-redis -p 6379:6379 redis:7-alpine   # optional local Redis
```

| Endpoint | Returns (contract) |
| --- | --- |
| `GET /health` | `{ status, dataSource, database, redis }` (each `disabled \| up \| down`) |
| `GET /fixtures?league=&from=&to=` | `FixturesResponse` |
| `GET /fixtures/:id` | `FixtureDetail` |
| `GET /fixtures/:id/predictions` | `PredictionHistory` |
| `GET /accuracy?league=&season=` | `AccuracyResponse` |

- **Validation:** query strings go through `ZodValidationPipe` (400 on bad input); every response is checked
  against its `@tawaqo3/contracts` schema by `ZodSerializerInterceptor` before it is sent.
- **Data:** controllers read through `FIXTURES_REPOSITORY` / `ACCURACY_REPOSITORY` (`src/data`).
  `DATA_SOURCE=samples` serves `@tawaqo3/contracts/samples`; `DATA_SOURCE=postgres` reads Postgres through
  `@tawaqo3/db` (needs `DATABASE_URL`). Accuracy still uses samples in both modes until T37.
  Without `from`/`to`, Postgres returns upcoming fixtures (from 3 hours ago to 7 days ahead).
- **Queues:** `ingestion`, `prediction`, `settlement`, `refits` (`src/queues/queue-names.ts`) are registered only when
  `REDIS_URL` is set. Processors arrive with the job tasks (T09 onwards).
- **Env:** validated at startup by `src/config/env.ts`; see the root `.env.example`.

## Ingestion (API-Football)

- `src/ingestion/api-football/`: client (`x-apisports-key` header, pagination, Zod-checked items, typed
  `QuotaExceededError` / `RateLimitError`), quota counters in Redis (`apifootball:used:<day>`, provider's
  `x-ratelimit-requests-remaining`, per-minute counter), and pure mappers (status codes, `Regular Season - N` → matchweek).
- Every successful response is stored in `raw_payloads`; writes upsert by provider id (rule 5).
- Jobs on the `ingestion` queue: `sync-leagues` (weekly, Mon 04:00 UTC) and `sync-fixtures` (every 6 h, next 14 days).
  Scheduled only with `INGESTION_ENABLED=true`. A quota error fails the job without retries.
- One-off: `pnpm build && pnpm ingest sync-leagues [league]`, `pnpm ingest sync-fixtures [league] [days]`.
- First real run on a database that holds sample data: `pnpm db:reset` first, or real and sample fixtures mix.
- Response field names follow the v3 docs and are validated; check them against a real response once the key exists.
