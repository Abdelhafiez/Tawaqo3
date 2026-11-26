// Runs one ingestion job immediately, without the queue:
//   pnpm --filter api ingest sync-leagues [league]
//   pnpm --filter api ingest sync-fixtures [league] [days|all]
// Needs API_FOOTBALL_KEY and DATA_SOURCE=postgres (+ DATABASE_URL). Uses Redis for quota if REDIS_URL is set.
import "reflect-metadata";
import { Logger, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { validateEnv } from "../config/env";
import { DataModule } from "../data/data.module";
import { IngestionCoreModule } from "../ingestion/ingestion-core.module";
import { SyncService } from "../ingestion/sync.service";

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv }), DataModule, IngestionCoreModule],
})
class IngestCliModule {}

async function main() {
  const [job, league, days] = process.argv.slice(2);
  if (job !== "sync-leagues" && job !== "sync-fixtures") {
    console.error("Usage: ingest sync-leagues [league] | ingest sync-fixtures [league] [days|all]");
    process.exit(2);
  }
  const app = await NestFactory.createApplicationContext(IngestCliModule, { logger: ["log", "warn", "error"] });
  app.enableShutdownHooks();
  try {
    const sync = app.get(SyncService);
    const result =
      job === "sync-leagues"
        ? await sync.syncLeagues(league)
        : await sync.syncFixtures(league, days === "all" ? "all" : Number(days ?? 14));
    Logger.log(JSON.stringify(result), "ingest");
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
