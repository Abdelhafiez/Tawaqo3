import { Inject, Injectable, type OnApplicationShutdown, type Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createDb, type DbHandle } from "@tawaqo3/db";
import type { Env } from "../config/env";

/** Postgres handle, or null when DATA_SOURCE=samples. */
export const DB = Symbol("DB");

export const dbProvider: Provider = {
  provide: DB,
  inject: [ConfigService],
  useFactory: (config: ConfigService<Env, true>): DbHandle | null =>
    config.get("DATA_SOURCE", { infer: true }) === "postgres"
      ? createDb(config.get("DATABASE_URL", { infer: true })!)
      : null,
};

/** Closes the connection pool when the app stops. */
@Injectable()
export class DbLifecycle implements OnApplicationShutdown {
  constructor(@Inject(DB) private readonly handle: DbHandle | null) {}

  async onApplicationShutdown() {
    await this.handle?.close();
  }
}
