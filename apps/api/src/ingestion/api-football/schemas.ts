import { z } from "zod";

// API-Football v3 response shapes (only the fields we use; unknown keys are dropped here
// but the full body is kept in raw_payloads). Validated at the boundary (rule 6).
// Field names follow the v3 docs; confirm against a real response when the key is set up.

export const EnvelopeSchema = z.object({
  /** [] when fine; an object like { token: "..." } or { requests: "..." } on error. */
  errors: z.union([z.array(z.unknown()), z.record(z.string(), z.unknown())]),
  results: z.number(),
  paging: z.object({ current: z.number(), total: z.number() }).optional(),
  response: z.array(z.unknown()),
});

export const LeagueItemSchema = z.object({
  league: z.object({ id: z.number(), name: z.string() }),
  country: z.object({ name: z.string() }),
  seasons: z.array(z.object({ year: z.number().int(), current: z.boolean() })),
});
export type LeagueItem = z.infer<typeof LeagueItemSchema>;

export const TeamItemSchema = z.object({
  team: z.object({
    id: z.number(),
    name: z.string(),
    code: z.string().nullable().optional(),
    logo: z.string().nullable().optional(),
  }),
});
export type TeamItem = z.infer<typeof TeamItemSchema>;

const FixtureTeamSchema = z.object({ id: z.number(), name: z.string() });

export const FixtureItemSchema = z.object({
  fixture: z.object({
    id: z.number(),
    /** ISO 8601 with offset, e.g. 2026-11-28T17:30:00+00:00 */
    date: z.string(),
    status: z.object({ short: z.string() }),
  }),
  league: z.object({ id: z.number(), season: z.number().int(), round: z.string() }),
  teams: z.object({ home: FixtureTeamSchema, away: FixtureTeamSchema }),
  goals: z.object({ home: z.number().nullable(), away: z.number().nullable() }),
});
export type FixtureItem = z.infer<typeof FixtureItemSchema>;
