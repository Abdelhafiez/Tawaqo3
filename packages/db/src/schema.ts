import { sql } from "drizzle-orm";
import {
  bigserial, boolean, check, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, text, timestamp,
  uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

// Phase 1 tables from CLAUDE.md section 10. Phase 2 (users, picks, leaderboards) comes later.

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const probability = (name: string) => real(name).notNull();

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const fixtureStatus = pgEnum("fixture_status", ["scheduled", "live", "finished", "postponed"]);
export const outcome = pgEnum("outcome", ["home", "draw", "away"]);
export const predictionCutoff = pgEnum("prediction_cutoff", ["T-24h", "T-1h", "manual"]);
export const confidence = pgEnum("confidence", ["low", "medium", "high"]);
export const margin = pgEnum("margin", ["away_2plus", "away_1", "draw", "home_1", "home_2plus"]);
export const absencePosition = pgEnum("absence_position", ["goalkeeper", "defender", "midfielder", "forward"]);
export const absenceReason = pgEnum("absence_reason", ["injured", "suspended", "doubtful"]);
export const absenceImportance = pgEnum("absence_importance", ["regular", "rotation"]);

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------

export const leagues = pgTable("leagues", {
  id: id(),
  providerId: integer("provider_id").notNull().unique(),
  /** Short code used in the public API, e.g. "epl". */
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  /** Current season, e.g. "2026/27". */
  season: text("season").notNull(),
});

export const teams = pgTable(
  "teams",
  {
    id: id(),
    providerId: integer("provider_id").notNull().unique(),
    leagueId: uuid("league_id").notNull().references(() => leagues.id),
    name: text("name").notNull(),
    nameAr: text("name_ar"),
    shortName: text("short_name").notNull(),
    logoUrl: text("logo_url"),
  },
  (t) => [check("teams_short_name_len", sql`char_length(${t.shortName}) between 2 and 4`)],
);

export const fixtures = pgTable(
  "fixtures",
  {
    id: id(),
    providerId: integer("provider_id").notNull().unique(),
    leagueId: uuid("league_id").notNull().references(() => leagues.id),
    season: text("season").notNull(),
    matchweek: integer("matchweek").notNull(),
    homeTeamId: uuid("home_team_id").notNull().references(() => teams.id),
    awayTeamId: uuid("away_team_id").notNull().references(() => teams.id),
    kickoffAt: timestamp("kickoff_at", { withTimezone: true }).notNull(),
    status: fixtureStatus("status").notNull().default("scheduled"),
    homeGoals: integer("home_goals"),
    awayGoals: integer("away_goals"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("fixtures_league_kickoff_idx").on(t.leagueId, t.kickoffAt),
    index("fixtures_home_team_idx").on(t.homeTeamId, t.kickoffAt),
    index("fixtures_away_team_idx").on(t.awayTeamId, t.kickoffAt),
    check("fixtures_distinct_teams", sql`${t.homeTeamId} <> ${t.awayTeamId}`),
  ],
);

// ---------------------------------------------------------------------------
// Point-in-time inputs (rule 3: features only use rows captured before the cutoff)
// ---------------------------------------------------------------------------

export const teamStatsSnapshots = pgTable(
  "team_stats_snapshots",
  {
    teamId: uuid("team_id").notNull().references(() => teams.id),
    asOf: timestamp("as_of", { withTimezone: true }).notNull(),
    /** Last 5 results, oldest first: ["W","D","L",...] */
    formJson: jsonb("form_json").$type<("W" | "D" | "L")[]>().notNull(),
    elo: real("elo"),
    attack: real("attack"),
    defence: real("defence"),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.asOf] })],
);

export const absences = pgTable(
  "absences",
  {
    id: id(),
    fixtureId: uuid("fixture_id").notNull().references(() => fixtures.id),
    teamId: uuid("team_id").notNull().references(() => teams.id),
    playerName: text("player_name").notNull(),
    position: absencePosition("position").notNull(),
    reason: absenceReason("reason").notNull(),
    importance: absenceImportance("importance").notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("absences_fixture_idx").on(t.fixtureId, t.capturedAt)],
);

/** Benchmark only, never a model input. */
export const oddsSnapshots = pgTable(
  "odds_snapshots",
  {
    id: id(),
    fixtureId: uuid("fixture_id").notNull().references(() => fixtures.id),
    bookmaker: text("bookmaker").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull(),
    home: real("home").notNull(),
    draw: real("draw").notNull(),
    away: real("away").notNull(),
  },
  (t) => [index("odds_fixture_idx").on(t.fixtureId, t.takenAt)],
);

// ---------------------------------------------------------------------------
// Model and predictions
// ---------------------------------------------------------------------------

export const modelParams = pgTable(
  "model_params",
  {
    id: id(),
    leagueId: uuid("league_id").notNull().references(() => leagues.id),
    model: text("model").notNull(),
    version: integer("version").notNull(),
    paramsJson: jsonb("params_json").notNull(),
    trainedAt: timestamp("trained_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("model_params_version_idx").on(t.leagueId, t.model, t.version)],
);

export type ScorelineJson = { home: number; away: number; p: number };

/** Append-only (rule 4): a trigger in migration 0001 rejects UPDATE and DELETE. */
export const predictions = pgTable(
  "predictions",
  {
    id: id(),
    fixtureId: uuid("fixture_id").notNull().references(() => fixtures.id),
    version: integer("version").notNull(),
    cutoff: predictionCutoff("cutoff").notNull(),
    createdAt: createdAt(),
    pHome: probability("p_home"),
    pDraw: probability("p_draw"),
    pAway: probability("p_away"),
    pBtts: probability("p_btts"),
    pOver25: probability("p_over25"),
    confidence: confidence("confidence").notNull(),
    /** Jev answers; null on fallback. */
    margin: margin("margin"),
    upsetRisk: confidence("upset_risk"),
    /** Favoured outcome's probability after the statistical model, and after the Jev step. */
    pModelFav: real("p_model_fav"),
    pContextFav: real("p_context_fav"),
    scorelinesJson: jsonb("scorelines_json").$type<ScorelineJson[]>().notNull().default([]),
    modelJson: jsonb("model_json"),
    jevJson: jsonb("jev_json"),
    jevModel: text("jev_model"),
    blendW: real("blend_w"),
    isFallback: boolean("is_fallback").notNull().default(false),
  },
  (t) => [
    uniqueIndex("predictions_fixture_version_idx").on(t.fixtureId, t.version),
    check("predictions_1x2_sum", sql`abs(${t.pHome} + ${t.pDraw} + ${t.pAway} - 1) < 0.02`),
    check(
      "predictions_ranges",
      sql`${t.pHome} between 0 and 1 and ${t.pDraw} between 0 and 1 and ${t.pAway} between 0 and 1 and ${t.pBtts} between 0 and 1 and ${t.pOver25} between 0 and 1`,
    ),
  ],
);

export const predictionOutcomes = pgTable("prediction_outcomes", {
  predictionId: uuid("prediction_id").primaryKey().references(() => predictions.id),
  actualResult: outcome("actual_result").notNull(),
  actualBtts: boolean("actual_btts").notNull(),
  actualOver25: boolean("actual_over_2_5").notNull(),
  resultHit: boolean("result_hit").notNull(),
  logLoss: real("log_loss").notNull(),
  brier: real("brier").notNull(),
  settledAt: timestamp("settled_at", { withTimezone: true }).notNull().defaultNow(),
});

export type LocalizedJson = { en: string; ar: string | null };

export const explanations = pgTable("explanations", {
  predictionId: uuid("prediction_id").primaryKey().references(() => predictions.id),
  summaryEn: text("summary_en").notNull(),
  summaryAr: text("summary_ar"),
  whyEn: text("why_en").notNull(),
  whyAr: text("why_ar"),
  factorsJson: jsonb("factors_json").$type<LocalizedJson[]>().notNull().default([]),
  llmModel: text("llm_model"),
});

// ---------------------------------------------------------------------------
// Evaluation and raw data
// ---------------------------------------------------------------------------

export const evalRuns = pgTable("eval_runs", {
  id: id(),
  variant: text("variant").notNull(),
  seasons: text("seasons").array().notNull(),
  metricsJson: jsonb("metrics_json").notNull(),
  createdAt: createdAt(),
});

export const rawPayloads = pgTable(
  "raw_payloads",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    source: text("source").notNull(),
    endpoint: text("endpoint").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    bodyJsonb: jsonb("body_jsonb").notNull(),
  },
  (t) => [index("raw_payloads_source_idx").on(t.source, t.endpoint, t.fetchedAt)],
);
