import { getQueueToken } from "@nestjs/bullmq";
import { Controller, Get, Inject, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { DbHandle } from "@tawaqo3/db";
import type { Queue } from "bullmq";
import type { Env } from "../config/env";
import { DB } from "../data/db.provider";
import { QUEUES } from "../queues/queue-names";

@Controller("health")
export class HealthController {
  constructor(
    private readonly config: ConfigService<Env, true>,
    @Inject(DB) private readonly db: DbHandle | null,
    @Optional() @Inject(getQueueToken(QUEUES.ingestion)) private readonly queue?: Queue,
  ) {}

  @Get()
  async check() {
    let redis: "disabled" | "up" | "down" = "disabled";
    if (this.queue) {
      // Don't let a dead Redis hang the health check: give it one second
      const timeout = new Promise<false>((resolve) => setTimeout(() => resolve(false), 1_000).unref());
      // `status` is the live connection state ("ready", "reconnecting", "end", ...)
      const ready = await Promise.race([this.queue.client.then((c) => c.status === "ready"), timeout]).catch(() => false);
      redis = ready ? "up" : "down";
    }
    const database = this.db ? ((await this.db.ping()) ? "up" : "down") : "disabled";
    return {
      status: database === "down" ? "degraded" : "ok",
      dataSource: this.config.get("DATA_SOURCE", { infer: true }),
      database,
      redis,
    };
  }
}
