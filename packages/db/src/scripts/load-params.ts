// T19: loads params exported by `model.fit` into model_params as a new version.
//   pnpm db:load-params [path/to/params.json]    (default: model/out/params.json)
import { readFileSync } from "node:fs";
import path from "node:path";
import { DixonColesParamsSchema } from "@tawaqo3/core";
import { createDb } from "../client.js";
import { databaseUrl } from "../env.js";
import { findLeagueByCode, nextModelVersion } from "../ingest.js";
import { modelParams, teams } from "../schema.js";
import { and, desc, eq } from "drizzle-orm";

async function main() {
  const file = path.resolve(process.argv[2] ?? path.join(__dirname, "../../../../model/out/params.json"));
  const params = DixonColesParamsSchema.parse(JSON.parse(readFileSync(file, "utf8")));
  const handle = createDb(databaseUrl(), { max: 1 });
  try {
    const league = await findLeagueByCode(handle.db, params.league);
    if (!league) throw new Error(`League "${params.league}" not in the database: run sync-leagues first`);
    // Idempotent: the same export (same trainedAt) is never stored twice
    const [latest] = await handle.db
      .select({ version: modelParams.version, trainedAt: modelParams.trainedAt })
      .from(modelParams)
      .where(and(eq(modelParams.leagueId, league.id), eq(modelParams.model, params.model)))
      .orderBy(desc(modelParams.version))
      .limit(1);
    if (latest && latest.trainedAt.getTime() === new Date(params.trainedAt).getTime()) {
      console.log(`Already loaded as ${params.model} v${latest.version}; nothing to do.`);
      return;
    }
    const version = await nextModelVersion(handle.db, league.id, params.model);
    await handle.db.insert(modelParams).values({
      leagueId: league.id, model: params.model, version, paramsJson: params, trainedAt: new Date(params.trainedAt),
    });

    // Teams in the database without fitted strengths would be predicted with the default prior
    const dbTeams = await handle.db.select({ name: teams.name }).from(teams).where(eq(teams.leagueId, league.id));
    const missing = dbTeams.map((t) => t.name).filter((n) => !(n in params.teams));
    console.log(`Loaded ${params.model} v${version} for ${params.league}: ${Object.keys(params.teams).length} teams, data through ${params.dataThrough}.`);
    if (missing.length) console.warn(`No fitted strengths (default prior will be used): ${missing.join(", ")}`);
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
