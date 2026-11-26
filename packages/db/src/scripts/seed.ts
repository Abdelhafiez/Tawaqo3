// Loads the shared SAMPLE DATA (@tawaqo3/contracts/samples) into Postgres for local development.
// Safe to run repeatedly: reference rows are upserted by provider_id (rule 5) and
// predictions are insert-only (rule 4), so existing versions are never touched.

import type { Team } from "@tawaqo3/contracts";
import { sampleFixtureDetail, sampleFixtures, samplePredictionHistory } from "@tawaqo3/contracts/samples";
import { sql } from "drizzle-orm";
import { createDb, type Db } from "../client.js";
import { databaseUrl } from "../env.js";
import { countRows } from "../queries.js";
import {
  absences, explanations, fixtures, leagues, predictions, teams, teamStatsSnapshots,
} from "../schema.js";

/** Sample rows use provider ids from 900000 up so they never collide with API-Football ids. */
const SAMPLE_ID_BASE = 900_000;

async function upsertLeague(db: Db) {
  const [row] = await db
    .insert(leagues)
    .values({ providerId: SAMPLE_ID_BASE + 39, code: "epl", name: "Premier League", country: "England", season: "2026/27" })
    .onConflictDoUpdate({ target: leagues.providerId, set: { name: "Premier League", season: "2026/27" } })
    .returning({ id: leagues.id });
  return row.id;
}

async function upsertTeams(db: Db, leagueId: string, sampleTeams: Team[]) {
  const ids = new Map<string, string>();
  for (const [i, t] of sampleTeams.entries()) {
    const [row] = await db
      .insert(teams)
      .values({ providerId: SAMPLE_ID_BASE + 100 + i, leagueId, name: t.name, nameAr: t.nameAr, shortName: t.shortName, logoUrl: t.logoUrl })
      .onConflictDoUpdate({ target: teams.providerId, set: { name: t.name, nameAr: t.nameAr, shortName: t.shortName } })
      .returning({ id: teams.id });
    ids.set(t.id, row.id);
  }
  return ids;
}

async function main() {
  const handle = createDb(databaseUrl(), { max: 1 });
  const { db } = handle;
  try {
    const leagueId = await upsertLeague(db);

    const sampleTeams = new Map<string, Team>();
    for (const f of sampleFixtures.fixtures) {
      sampleTeams.set(f.home.id, f.home);
      sampleTeams.set(f.away.id, f.away);
    }
    const teamIds = await upsertTeams(db, leagueId, [...sampleTeams.values()].sort((a, b) => a.id.localeCompare(b.id)));

    for (const [i, f] of sampleFixtures.fixtures.entries()) {
      const detail = sampleFixtureDetail(f.id)!;
      const history = samplePredictionHistory(f.id)!;
      const kickoff = new Date(f.kickoffAt);
      const homeId = teamIds.get(f.home.id)!;
      const awayId = teamIds.get(f.away.id)!;

      const [fx] = await db
        .insert(fixtures)
        .values({
          providerId: SAMPLE_ID_BASE + 1_000 + i, leagueId, season: "2026/27", matchweek: f.matchweek,
          homeTeamId: homeId, awayTeamId: awayId, kickoffAt: kickoff, status: f.status,
        })
        .onConflictDoUpdate({ target: fixtures.providerId, set: { kickoffAt: kickoff, status: f.status, updatedAt: sql`now()` } })
        .returning({ id: fixtures.id });

      // Past meetings so head-to-head has data (last season, finished)
      const meetings = [
        ...Array(detail.h2h.homeWins).fill([2, 0]),
        ...Array(detail.h2h.draws).fill([1, 1]),
        ...Array(detail.h2h.awayWins).fill([0, 1]),
      ] as [number, number][];
      for (const [m, [hg, ag]] of meetings.entries()) {
        await db
          .insert(fixtures)
          .values({
            providerId: SAMPLE_ID_BASE + 10_000 + i * 10 + m, leagueId, season: "2025/26", matchweek: m + 1,
            homeTeamId: homeId, awayTeamId: awayId, kickoffAt: new Date(Date.UTC(2026, m, 15, 15)),
            status: "finished", homeGoals: hg, awayGoals: ag,
          })
          .onConflictDoNothing({ target: fixtures.providerId });
      }

      // Form snapshots taken the day before the matchweek
      const asOf = new Date(Date.UTC(2026, 10, 27));
      for (const [teamId, form] of [[homeId, detail.form.home], [awayId, detail.form.away]] as const) {
        await db.insert(teamStatsSnapshots).values({ teamId, asOf, formJson: form }).onConflictDoNothing();
      }

      // Team news captured 25 h before kickoff (before the T-24h prediction)
      const existingAbsences = await db.$count(absences, sql`${absences.fixtureId} = ${fx.id}`);
      if (existingAbsences === 0 && detail.absences.length > 0) {
        await db.insert(absences).values(
          detail.absences.map((a) => ({
            fixtureId: fx.id, teamId: teamIds.get(a.teamId)!, playerName: a.playerName,
            position: a.position, reason: a.reason, importance: a.importance,
            capturedAt: new Date(kickoff.getTime() - 25 * 3_600_000),
          })),
        );
      }

      // Predictions: oldest version first; the newest carries the Jev answers, steps and explanation
      for (const v of [...history.versions].reverse()) {
        const isLatest = v.version === history.versions[0].version;
        const [pred] = await db
          .insert(predictions)
          .values({
            fixtureId: fx.id, version: v.version, cutoff: v.cutoff, createdAt: new Date(v.createdAt),
            pHome: v.probabilities.home, pDraw: v.probabilities.draw, pAway: v.probabilities.away,
            pBtts: v.probabilities.btts, pOver25: v.probabilities.over25,
            confidence: f.prediction!.confidence, isFallback: v.isFallback,
            margin: isLatest ? detail.margin : null,
            upsetRisk: isLatest ? detail.upsetRisk : null,
            pModelFav: isLatest ? (detail.steps?.model ?? null) : null,
            pContextFav: isLatest ? (detail.steps?.afterContext ?? null) : null,
            scorelinesJson: isLatest ? detail.scorelines : [],
            jevModel: "sample", blendW: 0.3,
          })
          .onConflictDoNothing({ target: [predictions.fixtureId, predictions.version] })
          .returning({ id: predictions.id });

        if (pred && isLatest && detail.explanation && f.prediction?.why) {
          await db
            .insert(explanations)
            .values({
              predictionId: pred.id,
              summaryEn: detail.explanation.summary.en, summaryAr: detail.explanation.summary.ar,
              whyEn: f.prediction.why.en, whyAr: f.prediction.why.ar,
              factorsJson: detail.explanation.factors, llmModel: "sample",
            })
            .onConflictDoNothing();
        }
      }
    }

    const counts = await countRows(db);
    console.log(`Seeded sample data: ${counts.fixtures} fixtures, ${counts.predictions} predictions.`);
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
