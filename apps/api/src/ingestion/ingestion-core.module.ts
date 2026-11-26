import { Inject, Injectable, Logger, Module, type OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { DbHandle } from "@tawaqo3/db";
import Redis from "ioredis";
import type { Env } from "../config/env";
import { DB } from "../data/db.provider";
import { ApiFootballClient } from "./api-football/client";
import { MemoryQuotaStore, type QuotaStore, RedisQuotaStore } from "./api-football/quota";
import { API_FOOTBALL, INGEST_LEAGUES, SEASON_OVERRIDE, SyncService } from "./sync.service";

const QUOTA_REDIS = Symbol("QUOTA_REDIS");

@Injectable()
class QuotaRedisLifecycle implements OnApplicationShutdown {
  constructor(@Inject(QUOTA_REDIS) private readonly redis: Redis | null) {}
  async onApplicationShutdown() {
    await this.redis?.quit();
  }
}

/** API-Football client + sync logic, shared by the queue processor and the CLI. */
@Module({
  providers: [
    {
      provide: QUOTA_REDIS,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const url = config.get("REDIS_URL", { infer: true });
        return url ? new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: false }) : null;
      },
    },
    QuotaRedisLifecycle,
    {
      provide: API_FOOTBALL,
      inject: [ConfigService, QUOTA_REDIS, DB],
      useFactory: (config: ConfigService<Env, true>, redis: Redis | null, db: DbHandle | null) => {
        const apiKey = config.get("API_FOOTBALL_KEY", { infer: true });
        if (!apiKey) throw new Error("API_FOOTBALL_KEY is not set");
        let quota: QuotaStore;
        if (redis) quota = new RedisQuotaStore(redis);
        else {
          Logger.warn("REDIS_URL not set: API-Football quota is tracked in memory for this run only", "Ingestion");
          quota = new MemoryQuotaStore();
        }
        return new ApiFootballClient({
          baseUrl: config.get("API_FOOTBALL_BASE_URL", { infer: true }),
          apiKey,
          quota,
          dailyLimit: config.get("API_FOOTBALL_DAILY_LIMIT", { infer: true }),
          perMinute: config.get("API_FOOTBALL_PER_MINUTE", { infer: true }),
          reserve: config.get("API_FOOTBALL_RESERVE", { infer: true }),
          onResponse: SyncService.rawPayloadWriter(db),
        });
      },
    },
    {
      provide: INGEST_LEAGUES,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => config.get("INGEST_LEAGUES", { infer: true }),
    },
    {
      provide: SEASON_OVERRIDE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => config.get("API_FOOTBALL_SEASON", { infer: true }) ?? null,
    },
    SyncService,
  ],
  exports: [SyncService],
})
export class IngestionCoreModule {}
