import type {
  FixtureDetail, FixtureSummary, FormResult, PredictionHistory, PredictionSummary, Team,
} from "@tawaqo3/contracts";
import { and, asc, desc, eq, gte, inArray, lt, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "./client.js";
import { absences, explanations, fixtures, leagues, predictions, teams, teamStatsSnapshots } from "./schema.js";

// Typed read queries. Each returns the exact @tawaqo3/contracts shape the API serves.

const homeTeam = alias(teams, "home_team");
const awayTeam = alias(teams, "away_team");

const iso = (d: Date) => d.toISOString();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Ids are UUIDs; anything else cannot exist (and would make Postgres throw). */
const isUuid = (id: string) => UUID.test(id);
const dayStart = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const nextDay = (ymd: string) => new Date(dayStart(ymd).getTime() + 86_400_000);

type TeamRow = typeof teams.$inferSelect;
type PredictionRow = typeof predictions.$inferSelect;
type ExplanationRow = typeof explanations.$inferSelect;

function toTeam(t: TeamRow): Team {
  return { id: t.id, name: t.name, nameAr: t.nameAr, shortName: t.shortName, logoUrl: t.logoUrl };
}

function toPredictionSummary(p: PredictionRow, e: ExplanationRow | null): PredictionSummary {
  return {
    version: p.version,
    createdAt: iso(p.createdAt),
    probabilities: { home: p.pHome, draw: p.pDraw, away: p.pAway, btts: p.pBtts, over25: p.pOver25 },
    confidence: p.confidence,
    isFallback: p.isFallback,
    why: e ? { en: e.whyEn, ar: e.whyAr } : null,
  };
}

const fixtureColumns = { fixture: fixtures, home: homeTeam, away: awayTeam, leagueCode: leagues.code };

type FixtureRow = { fixture: typeof fixtures.$inferSelect; home: TeamRow; away: TeamRow; leagueCode: string };

function baseSummary(r: FixtureRow, latest: PredictionSummary | null): FixtureSummary {
  const f = r.fixture;
  return {
    id: f.id,
    leagueId: r.leagueCode,
    matchweek: f.matchweek,
    kickoffAt: iso(f.kickoffAt),
    status: f.status,
    home: toTeam(r.home),
    away: toTeam(r.away),
    score: f.homeGoals !== null && f.awayGoals !== null ? { home: f.homeGoals, away: f.awayGoals } : null,
    prediction: latest,
  };
}

/** Latest prediction (highest version) per fixture, with its explanation. */
async function latestPredictions(db: Db, fixtureIds: string[]) {
  if (fixtureIds.length === 0) return new Map<string, { p: PredictionRow; e: ExplanationRow | null }>();
  const rows = await db
    .selectDistinctOn([predictions.fixtureId], { p: predictions, e: explanations })
    .from(predictions)
    .leftJoin(explanations, eq(explanations.predictionId, predictions.id))
    .where(inArray(predictions.fixtureId, fixtureIds))
    .orderBy(predictions.fixtureId, desc(predictions.version));
  return new Map(rows.map((r) => [r.p.fixtureId, r]));
}

export interface FixtureFilter {
  league: string;
  from?: string;
  to?: string;
}

/**
 * Fixtures for a league. With no dates: upcoming window, from 3 hours ago to 7 days ahead
 * (so matches in progress stay listed).
 */
export async function listFixtures(db: Db, { league, from, to }: FixtureFilter, now = new Date()) {
  const start = from ? dayStart(from) : new Date(now.getTime() - 3 * 3_600_000);
  const end = to ? nextDay(to) : new Date(now.getTime() + 7 * 86_400_000);
  const rows = await db
    .select(fixtureColumns)
    .from(fixtures)
    .innerJoin(leagues, eq(leagues.id, fixtures.leagueId))
    .innerJoin(homeTeam, eq(homeTeam.id, fixtures.homeTeamId))
    .innerJoin(awayTeam, eq(awayTeam.id, fixtures.awayTeamId))
    .where(and(eq(leagues.code, league), gte(fixtures.kickoffAt, start), lt(fixtures.kickoffAt, end)))
    .orderBy(asc(fixtures.kickoffAt));
  const latest = await latestPredictions(db, rows.map((r) => r.fixture.id));
  return {
    fixtures: rows.map((r) => {
      const l = latest.get(r.fixture.id);
      return baseSummary(r, l ? toPredictionSummary(l.p, l.e) : null);
    }),
  };
}

async function findFixtureRow(db: Db, id: string): Promise<FixtureRow | null> {
  const [row] = await db
    .select(fixtureColumns)
    .from(fixtures)
    .innerJoin(leagues, eq(leagues.id, fixtures.leagueId))
    .innerJoin(homeTeam, eq(homeTeam.id, fixtures.homeTeamId))
    .innerJoin(awayTeam, eq(awayTeam.id, fixtures.awayTeamId))
    .where(eq(fixtures.id, id))
    .limit(1);
  return row ?? null;
}

/** Last 5 results as of kickoff, from the newest team_stats snapshot taken before it. */
async function formAsOf(db: Db, teamId: string, kickoff: Date): Promise<FormResult[]> {
  const [snap] = await db
    .select({ form: teamStatsSnapshots.formJson })
    .from(teamStatsSnapshots)
    .where(and(eq(teamStatsSnapshots.teamId, teamId), lte(teamStatsSnapshots.asOf, kickoff)))
    .orderBy(desc(teamStatsSnapshots.asOf))
    .limit(1);
  return (snap?.form ?? []).slice(-5);
}

/** Last 5 finished meetings before kickoff, counted from this fixture's home team's side. */
async function headToHead(db: Db, homeId: string, awayId: string, kickoff: Date) {
  const games = await db
    .select({ homeTeamId: fixtures.homeTeamId, homeGoals: fixtures.homeGoals, awayGoals: fixtures.awayGoals })
    .from(fixtures)
    .where(
      and(
        eq(fixtures.status, "finished"),
        lt(fixtures.kickoffAt, kickoff),
        or(
          and(eq(fixtures.homeTeamId, homeId), eq(fixtures.awayTeamId, awayId)),
          and(eq(fixtures.homeTeamId, awayId), eq(fixtures.awayTeamId, homeId)),
        ),
      ),
    )
    .orderBy(desc(fixtures.kickoffAt))
    .limit(5);
  const h2h = { homeWins: 0, draws: 0, awayWins: 0 };
  for (const g of games) {
    if (g.homeGoals === null || g.awayGoals === null) continue;
    const diff = g.homeTeamId === homeId ? g.homeGoals - g.awayGoals : g.awayGoals - g.homeGoals;
    if (diff > 0) h2h.homeWins++;
    else if (diff < 0) h2h.awayWins++;
    else h2h.draws++;
  }
  return h2h;
}

/** Absences known at kickoff; the newest report per player wins. */
async function absencesAsOf(db: Db, fixtureId: string, kickoff: Date) {
  const rows = await db
    .selectDistinctOn([absences.teamId, absences.playerName], {
      teamId: absences.teamId, playerName: absences.playerName, position: absences.position,
      importance: absences.importance, reason: absences.reason,
    })
    .from(absences)
    .where(and(eq(absences.fixtureId, fixtureId), lte(absences.capturedAt, kickoff)))
    .orderBy(absences.teamId, absences.playerName, desc(absences.capturedAt));
  // Regular starters first
  return rows.sort((a, b) => Number(a.importance === "rotation") - Number(b.importance === "rotation"));
}

export async function getFixtureDetail(db: Db, id: string): Promise<FixtureDetail | null> {
  if (!isUuid(id)) return null;
  const row = await findFixtureRow(db, id);
  if (!row) return null;
  const f = row.fixture;
  const [latestMap, formHome, formAway, h2h, absenceRows] = await Promise.all([
    latestPredictions(db, [f.id]),
    formAsOf(db, f.homeTeamId, f.kickoffAt),
    formAsOf(db, f.awayTeamId, f.kickoffAt),
    headToHead(db, f.homeTeamId, f.awayTeamId, f.kickoffAt),
    absencesAsOf(db, f.id, f.kickoffAt),
  ]);
  const latest = latestMap.get(f.id) ?? null;
  const p = latest?.p ?? null;
  const e = latest?.e ?? null;

  let steps: FixtureDetail["steps"] = null;
  if (p && p.pModelFav !== null && p.pContextFav !== null) {
    const ranked = [["home", p.pHome], ["draw", p.pDraw], ["away", p.pAway]] as const;
    const [fav, final] = ranked.reduce((best, cur) => (cur[1] > best[1] ? cur : best));
    steps = { outcome: fav, model: p.pModelFav, afterContext: p.pContextFav, final };
  }

  return {
    ...baseSummary(row, p ? toPredictionSummary(p, e) : null),
    margin: p?.margin ?? null,
    upsetRisk: p?.upsetRisk ?? null,
    explanation: e
      ? { summary: { en: e.summaryEn, ar: e.summaryAr }, factors: e.factorsJson.slice(0, 5) }
      : null,
    steps,
    scorelines: (p?.scorelinesJson ?? []).slice(0, 5),
    form: { home: formHome, away: formAway },
    absences: absenceRows,
    h2h,
  };
}

export async function getPredictionHistory(db: Db, fixtureId: string): Promise<PredictionHistory | null> {
  if (!isUuid(fixtureId)) return null;
  const [exists] = await db.select({ id: fixtures.id }).from(fixtures).where(eq(fixtures.id, fixtureId)).limit(1);
  if (!exists) return null;
  const rows = await db
    .select()
    .from(predictions)
    .where(eq(predictions.fixtureId, fixtureId))
    .orderBy(desc(predictions.version));
  return {
    fixtureId,
    versions: rows.map((p) => ({
      version: p.version,
      cutoff: p.cutoff,
      createdAt: iso(p.createdAt),
      probabilities: { home: p.pHome, draw: p.pDraw, away: p.pAway, btts: p.pBtts, over25: p.pOver25 },
      isFallback: p.isFallback,
    })),
  };
}

/** Used by tests and the seed script to confirm a migrated, reachable database. */
export async function countRows(db: Db) {
  const [r] = await db.execute<{ fixtures: number; predictions: number }>(
    sql`select (select count(*)::int from fixtures) as fixtures, (select count(*)::int from predictions) as predictions`,
  );
  return r;
}
