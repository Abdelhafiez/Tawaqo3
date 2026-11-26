import { z } from "zod";
import { MAX_GOALS, markets, type Markets, scoreMatrix } from "./score-matrix.js";

// T19: evaluator for the params exported by model/model/fit.py (no Python at prediction time).

const Strength = z.object({ attack: z.number(), defence: z.number() });

export const DixonColesParamsSchema = z.object({
  model: z.literal("dixon-coles"),
  league: z.string(),
  trainedAt: z.string(),
  asOf: z.string(),
  dataThrough: z.string(),
  halfLifeDays: z.number().positive(),
  homeAdvantage: z.number(),
  rho: z.number().min(-0.5).max(0.5),
  maxGoals: z.number().int().min(5).max(15).default(MAX_GOALS),
  /** Keyed by API-Football team name. `defence` higher = concedes more. */
  teams: z.record(z.string(), Strength.extend({ matches: z.number().int(), lastPlayed: z.string() })),
  /** Used for a team the model has never seen (e.g. newly promoted). */
  defaultTeam: Strength,
  elo: z.object({ k: z.number(), homeAdvantage: z.number(), ratings: z.record(z.string(), z.number()) }),
  data: z.object({ source: z.string(), seasons: z.array(z.string()), matches: z.number().int() }),
});
export type DixonColesParams = z.infer<typeof DixonColesParamsSchema>;

export interface MatchPrediction extends Markets {
  xgHome: number;
  xgAway: number;
  /** Teams evaluated with `defaultTeam` because they have no fitted strengths. */
  unknownTeams: string[];
}

export function expectedGoals(params: DixonColesParams, home: string, away: string) {
  const h = params.teams[home] ?? params.defaultTeam;
  const a = params.teams[away] ?? params.defaultTeam;
  return {
    xgHome: Math.exp(params.homeAdvantage + h.attack + a.defence),
    xgAway: Math.exp(a.attack + h.defence),
    unknownTeams: [home, away].filter((t) => !(t in params.teams)),
  };
}

export function predictMatch(params: DixonColesParams, home: string, away: string): MatchPrediction {
  const { xgHome, xgAway, unknownTeams } = expectedGoals(params, home, away);
  return { xgHome, xgAway, unknownTeams, ...markets(scoreMatrix(xgHome, xgAway, params.rho, params.maxGoals)) };
}
