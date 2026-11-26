# @tawaqo3/db — Postgres schema, migrations and typed queries (Drizzle)

```bash
pnpm db:up         # from the repo root: Postgres on :5433, Redis on :6380 (docker compose)
pnpm db:migrate    # apply drizzle/*.sql
pnpm db:seed       # load the shared SAMPLE DATA (safe to re-run)
pnpm db:generate   # after editing src/schema.ts: write a new migration
pnpm db:studio     # browse the database
```

- `src/schema.ts` holds every Phase 1 table from CLAUDE.md section 10.
- `drizzle/0001_append_only_predictions.sql` adds a trigger that rejects UPDATE/DELETE on `predictions` (rule 4).
- Check constraints: 1X2 probabilities sum to 1 (±0.02), all probabilities in [0, 1], a team never plays itself.
- `src/queries.ts` returns exact `@tawaqo3/contracts` shapes (`listFixtures`, `getFixtureDetail`, `getPredictionHistory`).
  Form comes from the newest `team_stats_snapshots` row before kickoff, absences from reports captured before kickoff,
  head-to-head from the last 5 finished meetings (rule 3: nothing after the cutoff).
- Without `DATABASE_URL`, scripts use the local compose database (never in production).
