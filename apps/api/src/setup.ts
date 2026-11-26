import type { INestApplication } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "./config/env";

/** Shared by main.ts and the e2e tests so both run the same app. */
export function configureApp(app: INestApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.setGlobalPrefix("api/v1");
  app.enableCors({ origin: config.get("WEB_ORIGIN", { infer: true }), methods: ["GET", "POST"] });
  app.enableShutdownHooks();
  return config;
}
