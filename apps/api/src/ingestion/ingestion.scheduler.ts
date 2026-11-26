import { InjectQueue } from "@nestjs/bullmq";
import { Injectable, Logger, type OnApplicationBootstrap } from "@nestjs/common";
import type { Queue } from "bullmq";
import { QUEUES } from "../queues/queue-names";

/** Schedules from CLAUDE.md section 6 (UTC). Re-running upserts the same schedulers. */
export const INGESTION_SCHEDULES = [
  { id: "sync-leagues", pattern: "0 4 * * 1", data: {} },       // weekly, Monday 04:00
  { id: "sync-fixtures", pattern: "15 */6 * * *", data: {} },   // every 6 hours
] as const;

@Injectable()
export class IngestionScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(IngestionScheduler.name);

  constructor(@InjectQueue(QUEUES.ingestion) private readonly queue: Queue) {}

  async onApplicationBootstrap() {
    for (const s of INGESTION_SCHEDULES) {
      await this.queue.upsertJobScheduler(s.id, { pattern: s.pattern, tz: "UTC" }, { name: s.id, data: s.data });
    }
    this.logger.log(`Scheduled: ${INGESTION_SCHEDULES.map((s) => `${s.id} (${s.pattern})`).join(", ")}`);
  }
}
