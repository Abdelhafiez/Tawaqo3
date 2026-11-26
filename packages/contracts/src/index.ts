import { z } from "zod";

/** Text the API can return in more than one language. `ar` is null until an Arabic version exists. */
export const LocalizedTextSchema = z.object({
  en: z.string(),
  ar: z.string().nullable(),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

const probability = z.number().min(0).max(1);

export const TeamSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Arabic display name. Null falls back to `name`. */
  nameAr: z.string().nullable(),
  shortName: z.string().max(4),
  logoUrl: z.url().nullable(),
});
export type Team = z.infer<typeof TeamSchema>;

export const FixtureStatusSchema = z.enum(["scheduled", "live", "finished", "postponed"]);
export type FixtureStatus = z.infer<typeof FixtureStatusSchema>;

export const ProbabilitiesSchema = z.object({
  home: probability,
  draw: probability,
  away: probability,
  btts: probability,
  over25: probability,
});
export type Probabilities = z.infer<typeof ProbabilitiesSchema>;

export const PredictionSummarySchema = z.object({
  version: z.number().int().positive(),
  createdAt: z.iso.datetime({ offset: true }),
  probabilities: ProbabilitiesSchema,
  confidence: z.enum(["low", "medium", "high"]),
  isFallback: z.boolean(),
  /** One-line reason shown on fixture cards. */
  why: LocalizedTextSchema.nullable(),
});
export type PredictionSummary = z.infer<typeof PredictionSummarySchema>;

export const FixtureSummarySchema = z.object({
  id: z.string(),
  leagueId: z.string(),
  matchweek: z.number().int().positive(),
  kickoffAt: z.iso.datetime({ offset: true }),
  status: FixtureStatusSchema,
  home: TeamSchema,
  away: TeamSchema,
  score: z.object({ home: z.number().int(), away: z.number().int() }).nullable(),
  prediction: PredictionSummarySchema.nullable(),
});
export type FixtureSummary = z.infer<typeof FixtureSummarySchema>;

/** GET /api/v1/fixtures?league=&from=&to= */
export const FixturesResponseSchema = z.object({
  fixtures: z.array(FixtureSummarySchema),
});
export type FixturesResponse = z.infer<typeof FixturesResponseSchema>;

/** Headline numbers from GET /api/v1/accuracy (full calibration buckets come with T37). */
export const AccuracySummarySchema = z.object({
  leagueId: z.string(),
  season: z.string(),
  settled: z.number().int().nonnegative(),
  topPickHits: z.number().int().nonnegative(),
  logLoss: z.number().positive(),
  bookmakerLogLoss: z.number().positive().nullable(),
  naiveLogLoss: z.number().positive(),
  ece: z.number().nonnegative(),
});
export type AccuracySummary = z.infer<typeof AccuracySummarySchema>;

// ---------------------------------------------------------------------------
// GET /api/v1/fixtures/:id
// ---------------------------------------------------------------------------

export const FormResultSchema = z.enum(["W", "D", "L"]);
export type FormResult = z.infer<typeof FormResultSchema>;

export const AbsenceSchema = z.object({
  teamId: z.string(),
  playerName: z.string(),
  position: z.enum(["goalkeeper", "defender", "midfielder", "forward"]),
  importance: z.enum(["regular", "rotation"]),
  reason: z.enum(["injured", "suspended", "doubtful"]),
});
export type Absence = z.infer<typeof AbsenceSchema>;

export const ScorelineSchema = z.object({
  home: z.number().int().nonnegative(),
  away: z.number().int().nonnegative(),
  p: probability,
});
export type Scoreline = z.infer<typeof ScorelineSchema>;

export const FixtureDetailSchema = FixtureSummarySchema.extend({
  /** Answers from the decision layer (Jev). */
  margin: z.enum(["away_2plus", "away_1", "draw", "home_1", "home_2plus"]).nullable(),
  upsetRisk: z.enum(["low", "medium", "high"]).nullable(),
  explanation: z
    .object({ summary: LocalizedTextSchema, factors: z.array(LocalizedTextSchema).max(5) })
    .nullable(),
  /** Probability of the favoured outcome at each step of the pipeline. */
  steps: z
    .object({
      outcome: z.enum(["home", "draw", "away"]),
      model: probability,
      afterContext: probability,
      final: probability,
    })
    .nullable(),
  scorelines: z.array(ScorelineSchema).max(5),
  form: z.object({ home: z.array(FormResultSchema).max(5), away: z.array(FormResultSchema).max(5) }),
  absences: z.array(AbsenceSchema),
  h2h: z.object({
    homeWins: z.number().int().nonnegative(),
    draws: z.number().int().nonnegative(),
    awayWins: z.number().int().nonnegative(),
  }),
});
export type FixtureDetail = z.infer<typeof FixtureDetailSchema>;

// ---------------------------------------------------------------------------
// GET /api/v1/fixtures/:id/predictions
// ---------------------------------------------------------------------------

export const PredictionVersionSchema = z.object({
  version: z.number().int().positive(),
  cutoff: z.enum(["T-24h", "T-1h", "manual"]),
  createdAt: z.iso.datetime({ offset: true }),
  probabilities: ProbabilitiesSchema,
  isFallback: z.boolean(),
});
export type PredictionVersion = z.infer<typeof PredictionVersionSchema>;

export const PredictionHistorySchema = z.object({
  fixtureId: z.string(),
  /** Newest first. */
  versions: z.array(PredictionVersionSchema),
});
export type PredictionHistory = z.infer<typeof PredictionHistorySchema>;

// ---------------------------------------------------------------------------
// GET /api/v1/accuracy?league=&season=
// ---------------------------------------------------------------------------

export const CalibrationBucketSchema = z.object({
  from: probability,
  to: probability,
  /** Share of predictions in this bucket where the outcome happened. */
  observed: probability,
  count: z.number().int().nonnegative(),
});

export const AccuracyResponseSchema = z.object({
  summary: AccuracySummarySchema,
  calibration: z.array(CalibrationBucketSchema),
  weekly: z.array(
    z.object({
      matchweek: z.number().int().positive(),
      logLoss: z.number().positive(),
      bookmakerLogLoss: z.number().positive().nullable(),
    }),
  ),
  /** Backtest/live comparison of model variants (Gate 1). */
  variants: z.array(
    z.object({ key: z.enum(["bookmaker", "hybrid", "model", "naive"]), logLoss: z.number().positive() }),
  ),
  gate1Passed: z.boolean(),
  recent: z.array(
    z.object({
      fixtureId: z.string(),
      home: TeamSchema,
      away: TeamSchema,
      pick: z.enum(["home", "draw", "away"]),
      pickProbability: probability,
      score: z.object({ home: z.number().int(), away: z.number().int() }),
      hit: z.boolean(),
    }),
  ),
});
export type AccuracyResponse = z.infer<typeof AccuracyResponseSchema>;

// ---------------------------------------------------------------------------
// Job payloads (BullMQ). Validated by the processors before running.
// ---------------------------------------------------------------------------

export const SyncLeaguesJobSchema = z.object({
  /** Public league code, e.g. "epl". Omit to sync every configured league. */
  league: z.string().min(1).optional(),
});
export type SyncLeaguesJob = z.infer<typeof SyncLeaguesJobSchema>;

export const SyncFixturesJobSchema = z.object({
  league: z.string().min(1).optional(),
  /** How many days ahead to fetch (CLAUDE.md: next 14 days). */
  days: z.number().int().min(1).max(30).default(14),
});
export type SyncFixturesJob = z.infer<typeof SyncFixturesJobSchema>;
