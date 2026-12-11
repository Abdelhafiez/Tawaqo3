# CLAUDE.md — Tawaqo3 (توقّع)

Football match prediction platform. Private, non-commercial side project.
Web first, then mobile, both on one shared backend. Premier League only at launch.

This file is the source of truth for Claude Code. Read it fully before making changes.
When a decision here conflicts with a request, ask before deviating.

---

## 1. What we are building

- Users see upcoming fixtures with **home / draw / away** probabilities, **BTTS** (both teams to score), **over 2.5 goals**, likely scorelines, and a short "why" explanation.
- Phase 2 adds accounts, user picks vs the AI, and leaderboards.
- **No real-money betting, ever.** No bookmaker links, no affiliate ads. Show an "entertainment only" disclaimer.

### How a prediction is made (hybrid)

1. **Dixon-Coles (Poisson) model** gives base probabilities. Refit weekly on all settled results, so it learns over time.
2. **TypeSafe Jev** (decision model, via Vercel AI Gateway) adjusts those probabilities for context the model cannot see: injuries, lineups, derbies, fixture congestion, coach changes.
3. **Blend + calibrate:** `P_final = w · P_jev + (1 − w) · P_model`, `w` fitted on backtest log-loss (start at 0.3), then per-market temperature scaling.
4. **LangChain.js** writes a 2–3 sentence explanation using only numbers returned by tools.
5. Every prediction is stored, settled against the real result, and used for refits, calibration and accuracy tracking.

Predictions are computed **once per match in the backend and cached**. Clients only read the cache.

---

## 2. Tech stack

TypeScript everywhere except the statistical model (small Python package).

| Layer | Choice |
| --- | --- |
| Web (frontend only) | Next.js (App Router, server-rendered for SEO and link previews), Tailwind, shadcn/ui, next-intl. Reads data from the NestJS API only; no backend logic or secrets |
| Backend: API + jobs | NestJS, one app at launch: REST controllers under `/api/v1`, BullMQ processors via `@nestjs/bullmq`, cron via `@nestjs/schedule`. Split jobs into a second NestJS app only when they need to scale separately |
| Contracts | Zod schemas in `packages/contracts`, shared by web, api, mobile; used in NestJS through `nestjs-zod` (no class-validator DTOs) |
| Jobs / queues | BullMQ on Redis, inside the NestJS app |
| Database | Postgres (Neon free tier in production) + Drizzle ORM |
| Cache / rate limit | Redis (self-hosted on the API VM; BullMQ's polling would exhaust Upstash's free tier) |
| Statistical model | Python: pandas, scipy/statsmodels (Dixon-Coles) + Elo; params exported as JSON |
| Decision layer | TypeSafe Jev through Vercel AI Gateway, `@typesafe-ai/sdk` |
| Orchestration / explanations | LangChain.js + a small hosted LLM |
| Data | API-Football (live); football-data.co.uk CSVs (3–5 past PL seasons, training/backtests) |
| Mobile (Phase 3) | Expo + React Native, Expo Router, TanStack Query, NativeWind, EAS |
| Hosting | Free tiers only: Vercel Hobby (web), Oracle Cloud Always Free VM (NestJS API + jobs + Redis via Docker Compose + Caddy), GitHub Actions (weekly Python refit). See `docs/deployment.md` |
| Monitoring | Sentry, PostHog, structured logs |
| Repo | Turborepo + pnpm monorepo |

If you want to use a library not listed here, ask first.

---

## 3. Repository layout

```
apps/
  web/          Next.js frontend (pages only; calls the API through a typed client)
  api/          NestJS backend: REST API (/api/v1) + BullMQ jobs
                (modules: fixtures, accuracy, admin, ingestion, prediction, jev, explanations, settlement, refits)
  mobile/       Expo app (Phase 3, do not create before then)
packages/
  contracts/    Zod schemas + inferred types for API and job payloads
  db/           Drizzle schema, migrations, typed queries
  core/         Shared pure logic: Elo, score-matrix maths, blending, calibration
model/          Python: Dixon-Coles fit, backtests, param export (own pyproject)
docs/           Extra design notes
```

---

## 4. Architecture (data flow)

```mermaid
flowchart TD
  A[API-Football] --> B[NestJS ingestion jobs]
  H[football-data.co.uk history] --> M[Python model training]
  B --> P[(Postgres)]
  M --> P
  P -->|reads| W[NestJS prediction job]
  subgraph W[NestJS prediction job: T-24h and T-1h]
    W1[Dixon-Coles base probs] --> W2[Jev context adjustment] --> W3[Blend + calibrate] --> W4[LangChain explanation]
  end
  W -->|writes predictions| P
  P --> R[Redis cache]
  R --> API[NestJS REST API /api/v1]
  API --> WEB[Next.js web, frontend only]
  API --> MOB[Expo mobile, Phase 3]
```

---

## 5. Hard rules

1. **Secrets stay server-side.** Jev, API-Football and LLM keys live only in server env vars. Never import them in client components or the mobile app.
2. **Clients never call Jev, the LLM or API-Football.** Only NestJS job processors do. The web app talks to `/api/v1` and nothing else.
3. **No data leakage.** Any feature or backtest for a match may only use data available at its T-24h (or T-1h) cutoff. Use point-in-time snapshot tables.
4. **Predictions are append-only.** Never update a prediction row; insert a new version.
5. **Ingestion is idempotent.** Upsert by provider ID. Store raw responses in `raw_payloads`.
6. **Validate at boundaries** with Zod: API inputs/outputs, job payloads, Jev answers, LLM output.
7. **Explanations cite only tool-returned numbers.** No invented stats.
8. **Pin the Jev model version** and store it on every prediction.
9. **Fallback:** if Jev errors or exceeds 2 s, retry once, then publish model-only probabilities with `is_fallback = true`.
10. **No change to the model, blend weight or Jev inputs ships** unless it improves log-loss on a walk-forward backtest of at least two past seasons.
11. Probabilities are shown as percentages, never as odds.

---

## 6. Data sources & ingestion jobs

API-Football is the live source (free tier for dev, Pro for production). Track quota in Redis.
The free tier only serves seasons 2022–2024 (100 requests/day), so it cannot see live fixtures: dev runs use `API_FOOTBALL_SEASON=2024`; a paid plan is required before live predictions.

| Job | Schedule | Writes |
| --- | --- | --- |
| `sync-leagues` | weekly | leagues, seasons, teams |
| `sync-fixtures` | every 6 h | next 14 days of fixtures, kickoff changes |
| `sync-results` | every 15 min on match days | final scores, status; triggers `settle-predictions` |
| `sync-team-stats` | daily | `team_stats_snapshots` |
| `sync-injuries-lineups` | T-24h and T-1h | `absences` |
| `sync-odds` | daily + T-1h | `odds_snapshots` (benchmark only, not a model input) |
| `predict-fixture` | T-24h and T-1h | `predictions`, `explanations` |
| `settle-predictions` | after each final whistle | `prediction_outcomes` |
| `refit-model` | weekly | `model_params` |
| `refit-calibration` | weekly | calibration params |

---

## 7. Statistical model (`model/`)

- Dixon-Coles: attack + defence strength per team, one home-advantage term, low-score correction.
- Time-decay weighting, half-life about 6 months. Fit on 3–5 Premier League seasons.
- Output per match: expected goals per side → scoreline matrix (0–10 × 0–10) → P(home/draw/away), P(BTTS), P(over 2.5), top 5 scorelines.
- Elo with the standard formula as an extra signal.
- Export params as JSON into `model_params`. The NestJS prediction job evaluates them via `packages/core` (no Python at prediction time).
- Context collected per match (as of cutoff): form, goals and xG for/against (last 5 and 10), home/away splits, league position, rest days, fixture congestion, H2H (last 5), absences (flag regular starters), context notes.

---

## 8. Jev decision layer

One `systemOne` call per match. State target: under 3,000 tokens, stable shape and key order across matches.

```ts
import { choice, noul, TypeSafeClient } from '@typesafe-ai/sdk'

// Server-side only. Configure base URL / model for Vercel AI Gateway per its Jev docs.
const client = new TypeSafeClient()

const { answers, usage } = await client.systemOne({
  state, // { match, ratings, model, form_last5, splits, table, rest_days, h2h_last5, absences, context_notes, track_record? }
  questions: {
    result: choice('Given `model` and the context, what is the most likely full-time result of `match`?', {
      home_win: 'The home team wins',
      draw: 'The match ends level',
      away_win: 'The away team wins',
    }),
    btts: noul('Will both teams score in `match`?'),
    over_2_5: noul('Will `match` have 3 or more total goals?'),
    margin: choice('What will the goal margin of `match` be?', {
      away_2plus: 'Away team wins by 2 or more',
      away_1: 'Away team wins by 1',
      draw: 'Draw',
      home_1: 'Home team wins by 1',
      home_2plus: 'Home team wins by 2 or more',
    }),
    upset_risk: choice('How likely is the lower-rated team to win `match`?', {
      low: 'Unlikely, the favourite is clearly stronger',
      medium: 'Possible, the gap is small or the favourite has issues',
      high: 'Likely, the context favours the underdog',
    }),
  },
})
```

**Unverified SDK details — check the SDK types/docs before relying on them:**
- the field holding per-option probabilities on `choice` answers
- the `score()` helper signature (we use `choice` for margin/upset until confirmed)
- how to route through Vercel AI Gateway (base URL / model id)

Wrap the SDK in `apps/api/src/jev/` as a NestJS provider behind an interface (`DecisionModel` injection token) so it can be swapped.

---

## 9. Feedback loop

1. **Store:** `predictions` keeps every version with the exact state sent to Jev and its raw answers.
2. **Settle:** `settle-predictions` writes `prediction_outcomes` (actual result, BTTS, over 2.5, hit, log-loss, Brier).
3. **Learn:** weekly Dixon-Coles refit + weekly calibration refit from settled outcomes.
4. **`track_record` (experiment, off by default):** per-team summaries of our recent predictions vs results, built only from matches settled before the cutoff; team lines only after 5+ settled predictions. Enable only if a backtest shows lower log-loss.

Jev does not retrain; history only reaches it as context.

---

## 10. Data model (Drizzle, `packages/db`)

| Table | Key columns | Notes |
| --- | --- | --- |
| `leagues` | id, provider_id, name, country, season | |
| `teams` | id, provider_id, name, name_ar, short_name, logo_url, league_id | `name_ar` nullable (UI falls back to `name`); `short_name` is the 3-letter code |
| `fixtures` | id, provider_id, league_id, home_team_id, away_team_id, kickoff_at, status, home_goals, away_goals | status: scheduled, live, finished, postponed |
| `team_stats_snapshots` | team_id, as_of, form_json, elo, attack, defence | point-in-time |
| `absences` | fixture_id, team_id, player_name, position, reason, importance | position: goalkeeper/defender/midfielder/forward; reason: injured/suspended/doubtful; importance: regular/rotation |
| `odds_snapshots` | fixture_id, bookmaker, taken_at, home, draw, away | benchmark only |
| `model_params` | league_id, model, version, params_json, trained_at | weekly refit |
| `predictions` | id, fixture_id, version, cutoff, created_at, p_home, p_draw, p_away, p_btts, p_over25, confidence, margin, upset_risk, p_model_fav, p_context_fav, scorelines_json, model_json, jev_json, jev_model, blend_w, is_fallback | append-only. cutoff: T-24h/T-1h/manual. `margin` and `upset_risk` are Jev answers (null on fallback). `p_model_fav` / `p_context_fav`: favoured outcome's probability after the model and after the Jev step (Match page "How we got to X%"). `scorelines_json`: top 5 |
| `prediction_outcomes` | prediction_id, actual_result, actual_btts, actual_over_2_5, result_hit, log_loss, brier, settled_at | |
| `explanations` | prediction_id, summary_en, summary_ar, why_en, why_ar, factors_json, llm_model | Written in both languages from the same tool numbers; `*_ar` nullable until generated. `why_*` is the one-line card reason; `factors_json` = [{en, ar}] |
| `eval_runs` | id, variant, seasons, metrics_json, created_at | backtest results |
| `raw_payloads` | source, endpoint, fetched_at, body_jsonb | replay/debug |
| `users`, `picks`, `leaderboards` | | Phase 2 |

---

## 11. API (`/api/v1`, contracts in `packages/contracts`)

| Method | Endpoint | Purpose | Phase |
| --- | --- | --- | --- |
| GET | `/leagues` | covered leagues | 1 |
| GET | `/fixtures?league=&from=&to=` | fixtures + current prediction summary | 1 |
| GET | `/fixtures/:id` | prediction, explanation, form, H2H | 1 |
| GET | `/fixtures/:id/predictions` | prediction history (T-24h, T-1h) | 1 |
| GET | `/accuracy?league=&season=` | log-loss, Brier, hit rate, calibration buckets | 1 |
| POST | `/admin/predict/:fixtureId` | force re-prediction (admin) | 1 |
| POST | `/auth/*` | sign up / in | 2 |
| POST | `/picks` | user pick before kickoff | 2 |
| GET | `/leaderboard?scope=` | weekly / season | 2 |
| POST | `/devices` | Expo push token | 3 |

Public endpoints: Redis-cached, 60 req/min per IP. Response shapes are the Zod schemas in `packages/contracts` (`FixturesResponse`, `FixtureDetail`, `PredictionHistory`, `AccuracyResponse`); the API parses its own output against them before sending. Sample payloads for every endpoint live in `@tawaqo3/contracts/samples` and back both the web mocks and the API until Postgres is wired (`DATA_SOURCE=samples`).

---

## 12. Web pages (Phase 1)

1. **Home** — this week's fixtures, probability bars, confidence badge
2. **Match** — 1X2 bar, BTTS, over 2.5, top 5 scorelines, explanation, form, H2H, prediction history
3. **League** — standings + upcoming predictions
4. **Accuracy** — calibration chart, log-loss vs bookmaker odds, recent hits/misses (live results only)
5. **About / methodology** — how it works + entertainment disclaimer
6. **Admin** — job status, failed syncs, force re-predict

English and Arabic (RTL) through `next-intl` from the start, with a language switch in the header (`/en/...`, `/ar/...`). English is the default; Arabic copy needs a native-speaker review before launch. Dates in the user's time zone. Mobile-first responsive.

Visual reference: the Tawaqo3 design canvas (Home, Match, Accuracy, How it works). Result colours: home win green `#15803D`, draw yellow `#D9A406`, away win red `#DC2626`; every percentage is also written as text. Animations sit behind `prefers-reduced-motion`.

Until the NestJS endpoints exist, the web app reads typed mock data that matches `packages/contracts` (server-only env `USE_MOCKS`, on by default while `API_BASE_URL` is unset).

---

## 13. Evaluation & backtesting

- Walk-forward by matchweek: for each week, build inputs from data available at T-24h only, predict, then reveal results.
- Metrics: 1X2 log-loss (target: below naive home-advantage prior, within 5% of closing odds), Brier per market, ECE under 0.03, top-pick hit rate (reported, not optimised).
- Variants compared: naive prior → Dixon-Coles alone → Jev alone → hybrid; bookmaker odds as the ceiling.
- Write results to `eval_runs`.

**Gate 1 (end of Phase 1):** hybrid beats Dixon-Coles alone in backtest.
**Gate 2 (before mobile):** 4 weeks of stable, published live accuracy.

---

## 14. Commands

pnpm is pinned via `packageManager` (run `corepack enable` once). Packages build in dependency order through Turborepo; `@tawaqo3/contracts` compiles to `dist` (CommonJS) and must build before web or api (turbo does this).

```bash
pnpm install
pnpm dev            # turbo: contracts (watch) + web (:3000) + api (:4000)
pnpm --filter web dev   # frontend only (sample data while API_BASE_URL is unset)
pnpm --filter api dev   # backend only
pnpm build          # contracts, web, api
pnpm lint           # web (api lint: not set up yet)
pnpm typecheck
pnpm test           # api e2e tests (jest + supertest)
pnpm db:up          # docker compose: Postgres :5433, Redis :6380
pnpm db:migrate     # apply migrations (packages/db/drizzle)
pnpm db:seed        # load sample data (idempotent)
pnpm db:generate    # new migration after editing packages/db/src/schema.ts
pnpm db:reset       # empty every local table (e.g. drop sample rows before real ingestion)
TEST_DATABASE_URL=postgres://tawaqo3:tawaqo3@localhost:5433/tawaqo3_test pnpm test   # Postgres e2e tests (separate DB: create it, then DATABASE_URL=<it> pnpm db:migrate && pnpm db:seed)
pnpm --filter api build && pnpm --filter api ingest sync-leagues     # one-off run (needs API_FOOTBALL_KEY)
pnpm --filter api ingest sync-fixtures epl 14   # or `all` for the whole season
pnpm model:fit      # download/refresh football-data.co.uk CSVs, fit Dixon-Coles + Elo -> model/out/params.json
pnpm model:test     # Python model tests (unittest)
pnpm db:load-params # store model/out/params.json as a new model_params version (skips an already-loaded export)
cd model && uv run python -m model.backtest # walk-forward backtest (T21, not built yet)
bash deploy/deploy.sh   # on the VM: pull, build, migrate, restart the API stack (docs/deployment.md)
```

Keep this section updated when scripts change.

---

## 15. Working conventions for Claude Code

- Work task by task from section 16. State which task ID you are on.
- Small, focused commits: `T07: API-Football client with quota tracking`.
- Write tests for pure logic (`packages/core`, model maths, blending, calibration) and for job idempotency.
- Never commit `.env` files. Maintain `.env.example` with every required variable.
- Prefer pure functions in `packages/core`; keep jobs and NestJS services thin.
- Web work may start before the API (T39–T43 on mock data), but mocks must follow `packages/contracts` so switching to the real API needs no page changes.
- Do not create `apps/mobile` or Phase 2 features until their tasks start.
- If something in this file is wrong or missing, propose an edit to this file.

---

## 16. Task list (build order)

Status lives in the shared task tracker; this list is the order to build in.

### Phase 1 — Web MVP (weeks 1–6)

**Setup (week 1)**
- [ ] T01 Turborepo + pnpm monorepo (web, api, contracts, db, core, model)
- [ ] T02 Vercel project (web), Oracle VM for the NestJS app (API + jobs), dev/staging/prod envs
- [ ] T03 Postgres + Drizzle baseline
- [ ] T04 NestJS skeleton (config, health check, nestjs-zod validation) + Redis + BullMQ queues via `@nestjs/bullmq`
- [ ] T05 CI: lint, typecheck, tests, migrations
- [ ] T06 Sentry + structured logging

**Data ingestion (weeks 1–2)**
- [ ] T07 API-Football client with quota tracking + `raw_payloads`
- [ ] T08 Schema: leagues, teams, fixtures, raw_payloads
- [ ] T09 Job `sync-leagues`
- [ ] T10 Job `sync-fixtures`
- [ ] T11 Job `sync-results`
- [ ] T12 Job `sync-team-stats` → `team_stats_snapshots`
- [ ] T13 Job `sync-injuries-lineups` → `absences`
- [ ] T14 Job `sync-odds` → `odds_snapshots`
- [ ] T15 Import 3–5 past PL seasons (football-data.co.uk)

**Statistical model (week 3)**
- [ ] T16 Dixon-Coles fit with time decay (Python)
- [ ] T17 Elo calculator over historical + live results
- [ ] T18 Prediction function: xG → score matrix → 1X2, BTTS, O2.5
- [ ] T19 Export params to `model_params` + TS evaluator in `packages/core`
- [ ] T20 Weekly `refit-model` job

**Backtesting (week 3)**
- [ ] T21 Walk-forward backtest harness (log-loss, Brier, ECE) + `eval_runs`
- [ ] T22 Backtest Dixon-Coles vs naive prior vs closing odds

**Jev layer (week 4)**
- [ ] T23 Vercel AI Gateway + TypeSafe SDK setup (server-only key)
- [ ] T24 State builder: model probs + form, H2H, absences, context
- [ ] T25 Jev request with 5 questions; store raw answers + model version
- [ ] T26 Blend + temperature calibration; fit weight in backtest
- [ ] T27 Fallback: retry, then model-only + flag
- [ ] T28 `predict-fixture` job at T-24h and T-1h
- [ ] T29 Gate 1: backtest hybrid vs model alone

**Feedback loop (week 4)**
- [ ] T30 `prediction_outcomes` + `settle-predictions` job
- [ ] T31 Weekly calibration refit
- [ ] T32 `track_record` builder (experiment, off by default)

**Explanations (week 4)**
- [ ] T33 LangChain.js agent with tools (fixture, form, absences, prediction)
- [ ] T34 Zod-validated explanation output + guardrails

**API (week 5)**
- [ ] T35 Shared Zod contracts package
- [ ] T36 NestJS controllers: leagues, fixtures, fixture detail, prediction history
- [ ] T37 Accuracy endpoint
- [ ] T38 Admin re-predict endpoint, role guard, rate limiting (`@nestjs/throttler`)

**Web (weeks 5–6)**
- [ ] T39 Next.js shell: Tailwind, shadcn/ui, next-intl (en + ar RTL), typed API client with mock fallback
- [ ] T40 Home: fixtures with probability bars
- [ ] T41 Match page
- [ ] T42 Accuracy page
- [ ] T43 About / methodology + disclaimer
- [ ] T44 Admin page
- [ ] T45 Hardening, alerts, soft launch

### Phase 2 — Engagement (weeks 7–10)
- [ ] T46 Auth in NestJS (Supabase Auth or Passport + JWT)
- [ ] T47 User picks before kickoff
- [ ] T48 Leaderboards (weekly, season)
- [ ] T49 Email alerts
- [ ] T50 Add more leagues
- [ ] T51 Gate 2: review 4 weeks of live accuracy

### Phase 3 — Mobile (weeks 11–16)
- [ ] T52 Expo app setup
- [ ] T53 Screens: fixtures, match detail, accuracy
- [ ] T54 Screens: picks, leaderboard, settings
- [ ] T55 Push notifications + `/devices`
- [ ] T56 EAS build + TestFlight / Play internal beta
- [ ] T57 Store release

---

## 17. Open questions

- Who owns which part (solo or team)?
- Domain and launch language (English first is assumed).
