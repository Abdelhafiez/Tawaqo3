// Empties every table in the LOCAL database (e.g. before the first real ingestion, to drop sample rows).
// Refuses to run in production. TRUNCATE is allowed on predictions; the append-only trigger covers UPDATE/DELETE.
import { sql } from "drizzle-orm";
import { createDb } from "../client.js";
import { databaseUrl } from "../env.js";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("db:reset is disabled in production");
  const handle = createDb(databaseUrl(), { max: 1 });
  try {
    await handle.db.execute(sql`
      truncate table prediction_outcomes, explanations, predictions, absences, odds_snapshots,
        team_stats_snapshots, model_params, eval_runs, raw_payloads, fixtures, teams, leagues
      restart identity cascade`);
    console.log("All tables emptied.");
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
