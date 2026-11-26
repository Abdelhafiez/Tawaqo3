import { Module } from "@nestjs/common";
import { IngestionCoreModule } from "./ingestion-core.module";
import { IngestionProcessor } from "./ingestion.processor";
import { IngestionScheduler } from "./ingestion.scheduler";

/** Queue processor + schedules. Loaded only when INGESTION_ENABLED=true (see AppModule). */
@Module({
  imports: [IngestionCoreModule],
  providers: [IngestionProcessor, IngestionScheduler],
})
export class IngestionModule {}
