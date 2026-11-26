import { and, eq, inArray, sql } from "drizzle-orm";
import type { Db } from "./client.js";
import { fixtures, leagues, modelParams, rawPayloads, teams } from "./schema.js";

// Idempotent writes used by the ingestion jobs (rule 5: upsert by provider id, keep raw responses).

export interface LeagueInput {
  providerId: number;
  /** Public code used by the API, e.g. "epl". */
  code: string;
  name: string;
  country: string;
  season: string;
}

/**
 * Upserts on the public `code`, so a real league takes over the code from sample data
 * (the provider id is updated to the real one).
 */
export async function upsertLeague(db: Db, input: LeagueInput): Promise<string> {
  const [row] = await db
    .insert(leagues)
    .values(input)
    .onConflictDoUpdate({
      target: leagues.code,
      set: { providerId: input.providerId, name: input.name, country: input.country, season: input.season },
    })
    .returning({ id: leagues.id });
  return row.id;
}

export interface TeamInput {
  providerId: number;
  name: string;
  shortName: string;
  logoUrl: string | null;
}

/** Upserts teams; never overwrites the Arabic name, which is curated separately. Returns providerId → id. */
export async function upsertTeams(db: Db, leagueId: string, input: TeamInput[]): Promise<Map<number, string>> {
  if (input.length === 0) return new Map();
  const rows = await db
    .insert(teams)
    .values(input.map((t) => ({ ...t, leagueId })))
    .onConflictDoUpdate({
      target: teams.providerId,
      set: {
        name: sql`excluded.name`,
        shortName: sql`excluded.short_name`,
        logoUrl: sql`excluded.logo_url`,
        leagueId: sql`excluded.league_id`,
      },
    })
    .returning({ id: teams.id, providerId: teams.providerId });
  return new Map(rows.map((r) => [r.providerId, r.id]));
}

export async function teamIdsByProvider(db: Db, providerIds: number[]): Promise<Map<number, string>> {
  if (providerIds.length === 0) return new Map();
  const rows = await db
    .select({ id: teams.id, providerId: teams.providerId })
    .from(teams)
    .where(inArray(teams.providerId, providerIds));
  return new Map(rows.map((r) => [r.providerId, r.id]));
}

export interface FixtureInput {
  providerId: number;
  season: string;
  matchweek: number;
  homeTeamProviderId: number;
  awayTeamProviderId: number;
  kickoffAt: Date;
  status: "scheduled" | "live" | "finished" | "postponed";
  homeGoals: number | null;
  awayGoals: number | null;
}

export interface UpsertFixturesResult {
  upserted: number;
  /** Fixtures skipped because a team is unknown (run sync-leagues first). */
  skipped: number[];
}

export async function upsertFixtures(db: Db, leagueId: string, input: FixtureInput[]): Promise<UpsertFixturesResult> {
  const teamIds = await teamIdsByProvider(db, [
    ...new Set(input.flatMap((f) => [f.homeTeamProviderId, f.awayTeamProviderId])),
  ]);
  const skipped: number[] = [];
  const values = input.flatMap((f) => {
    const homeTeamId = teamIds.get(f.homeTeamProviderId);
    const awayTeamId = teamIds.get(f.awayTeamProviderId);
    if (!homeTeamId || !awayTeamId) {
      skipped.push(f.providerId);
      return [];
    }
    return [{
      providerId: f.providerId, leagueId, season: f.season, matchweek: f.matchweek, homeTeamId, awayTeamId,
      kickoffAt: f.kickoffAt, status: f.status, homeGoals: f.homeGoals, awayGoals: f.awayGoals,
    }];
  });
  if (values.length > 0) {
    await db
      .insert(fixtures)
      .values(values)
      .onConflictDoUpdate({
        target: fixtures.providerId,
        set: {
          matchweek: sql`excluded.matchweek`,
          kickoffAt: sql`excluded.kickoff_at`,
          status: sql`excluded.status`,
          homeGoals: sql`excluded.home_goals`,
          awayGoals: sql`excluded.away_goals`,
          updatedAt: sql`now()`,
        },
      });
  }
  return { upserted: values.length, skipped };
}

/** Stores a provider response verbatim for replay and debugging. */
export async function insertRawPayload(db: Db, source: string, endpoint: string, body: unknown): Promise<void> {
  await db.insert(rawPayloads).values({ source, endpoint, bodyJsonb: body });
}

export async function findLeagueByCode(db: Db, code: string) {
  const [row] = await db
    .select({ id: leagues.id, providerId: leagues.providerId, season: leagues.season })
    .from(leagues)
    .where(eq(leagues.code, code))
    .limit(1);
  return row ?? null;
}

export async function countRawPayloads(db: Db, source: string): Promise<number> {
  return db.$count(rawPayloads, eq(rawPayloads.source, source));
}

/**
 * Removes a league with its fixtures and teams. For tests and local clean-up only:
 * it fails (by design) if any of those fixtures has predictions, which are append-only.
 */
export async function deleteLeagueData(db: Db, code: string): Promise<void> {
  const league = await findLeagueByCode(db, code);
  if (!league) return;
  await db.delete(fixtures).where(eq(fixtures.leagueId, league.id));
  await db.delete(teams).where(eq(teams.leagueId, league.id));
  await db.delete(leagues).where(eq(leagues.id, league.id));
}

/** Next version number for a league's model (versions start at 1). */
export async function nextModelVersion(db: Db, leagueId: string, model: string): Promise<number> {
  const [row] = await db
    .select({ v: sql<number>`coalesce(max(${modelParams.version}), 0)::int` })
    .from(modelParams)
    .where(and(eq(modelParams.leagueId, leagueId), eq(modelParams.model, model)));
  return row.v + 1;
}
