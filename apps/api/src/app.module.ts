import { Module } from "@nestjs/common";
import { ConditionalModule, ConfigModule } from "@nestjs/config";
import { APP_INTERCEPTOR, APP_PIPE } from "@nestjs/core";
import { ZodSerializerInterceptor, ZodValidationPipe } from "nestjs-zod";
import { AccuracyModule } from "./accuracy/accuracy.module";
import { validateEnv } from "./config/env";
import { DataModule } from "./data/data.module";
import { FixturesModule } from "./fixtures/fixtures.module";
import { HealthModule } from "./health/health.module";
import { IngestionModule } from "./ingestion/ingestion.module";
import { QueuesModule } from "./queues/queues.module";

@Module({
  imports: [
    // Tests set their own env; a developer's .env must not leak into them
    ConfigModule.forRoot({ isGlobal: true, cache: true, validate: validateEnv, ignoreEnvFile: process.env.NODE_ENV === "test" }),
    // Queues need Redis; without REDIS_URL the API still serves reads
    ConditionalModule.registerWhen(QueuesModule, (env) => Boolean(env.REDIS_URL), { debug: false }),
    // Scheduled API-Football jobs; env validation guarantees key + Redis + Postgres when enabled
    ConditionalModule.registerWhen(IngestionModule, (env) => env.INGESTION_ENABLED === "true", { debug: false }),
    DataModule,
    HealthModule,
    FixturesModule,
    AccuracyModule,
  ],
  providers: [
    // Inputs are validated and responses are checked against the contracts (CLAUDE.md rule 6)
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
  ],
})
export class AppModule {}
