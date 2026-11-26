import { Processor, WorkerHost } from "@nestjs/bullmq";
import { Logger } from "@nestjs/common";
import { SyncFixturesJobSchema, SyncLeaguesJobSchema } from "@tawaqo3/contracts";
import { type Job, UnrecoverableError } from "bullmq";
import { QUEUES } from "../queues/queue-names";
import { QuotaExceededError } from "./api-football/client";
import { SyncService } from "./sync.service";

/** One job at a time: the provider's per-minute limit is small. */
@Processor(QUEUES.ingestion, { concurrency: 1 })
export class IngestionProcessor extends WorkerHost {
  private readonly logger = new Logger(IngestionProcessor.name);

  constructor(private readonly sync: SyncService) {
    super();
  }

  async process(job: Job) {
    try {
      switch (job.name) {
        case "sync-leagues":
          return await this.sync.syncLeagues(SyncLeaguesJobSchema.parse(job.data ?? {}).league);
        case "sync-fixtures": {
          const data = SyncFixturesJobSchema.parse(job.data ?? {});
          return await this.sync.syncFixtures(data.league, data.days);
        }
        default:
          throw new UnrecoverableError(`Unknown ingestion job "${job.name}"`);
      }
    } catch (err) {
      // Retrying won't help until the quota resets tomorrow: fail now instead of burning attempts
      if (err instanceof QuotaExceededError) {
        this.logger.warn(`${job.name} stopped: ${err.message}`);
        throw new UnrecoverableError(err.message);
      }
      throw err;
    }
  }
}
