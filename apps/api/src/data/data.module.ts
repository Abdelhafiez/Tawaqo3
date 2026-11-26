import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { DbHandle } from "@tawaqo3/db";
import type { Env } from "../config/env";
import { DB, DbLifecycle, dbProvider } from "./db.provider";
import { PostgresFixturesRepository } from "./postgres.repository";
import { ACCURACY_REPOSITORY, FIXTURES_REPOSITORY } from "./repositories";
import { SamplesAccuracyRepository, SamplesFixturesRepository } from "./samples.repository";

/**
 * Chooses where read data comes from (DATA_SOURCE). Controllers only see the repository interfaces.
 * Accuracy stays on samples in both modes until its Postgres queries land (T37).
 */
@Global()
@Module({
  providers: [
    dbProvider,
    DbLifecycle,
    {
      provide: FIXTURES_REPOSITORY,
      inject: [ConfigService, DB],
      useFactory: (config: ConfigService<Env, true>, db: DbHandle | null) =>
        config.get("DATA_SOURCE", { infer: true }) === "postgres" && db
          ? new PostgresFixturesRepository(db)
          : new SamplesFixturesRepository(),
    },
    { provide: ACCURACY_REPOSITORY, useClass: SamplesAccuracyRepository },
  ],
  exports: [DB, FIXTURES_REPOSITORY, ACCURACY_REPOSITORY],
})
export class DataModule {}
