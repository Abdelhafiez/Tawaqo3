import { z } from "zod";

/** Every environment variable the API reads. Validated once at startup. */
export const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Origin allowed to call the API from a browser (the Next.js app). */
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  /** `samples` serves @tawaqo3/contracts/samples; `postgres` reads the database (DATABASE_URL). */
  DATA_SOURCE: z.enum(["samples", "postgres"]).default("samples"),
  DATABASE_URL: z.string().startsWith("postgres").optional(),
  /** Enables BullMQ queues when set, e.g. redis://localhost:6379 or an Upstash rediss:// URL. */
  REDIS_URL: z.url().optional(),

  /** API-Football (server-side only, rule 1). */
  API_FOOTBALL_KEY: z.string().min(1).optional(),
  API_FOOTBALL_BASE_URL: z.url().default("https://v3.football.api-sports.io"),
  /** Plan limits: free tier is 100/day and 10/minute. */
  API_FOOTBALL_DAILY_LIMIT: z.coerce.number().int().positive().default(100),
  API_FOOTBALL_PER_MINUTE: z.coerce.number().int().positive().default(10),
  /** Requests kept back for manual use; scheduled jobs stop when only this many remain. */
  API_FOOTBALL_RESERVE: z.coerce.number().int().nonnegative().default(5),
  /**
   * Forces the season year (e.g. 2024) instead of the league's current one. For development:
   * the free plan only serves 2022–2024, so live seasons need a paid plan.
   */
  API_FOOTBALL_SEASON: z.coerce.number().int().min(2000).max(2100).optional(),
  /** Leagues to ingest as providerId:code pairs. 39 = Premier League. */
  INGEST_LEAGUES: z
    .string()
    .default("39:epl")
    .transform((v, ctx) => {
      const leagues = v.split(",").map((pair) => {
        const [id, code] = pair.trim().split(":");
        return { providerId: Number(id), code: code?.trim() };
      });
      if (leagues.some((l) => !Number.isInteger(l.providerId) || !l.code)) {
        ctx.addIssue({ code: "custom", message: 'INGEST_LEAGUES looks like "39:epl,140:laliga"' });
        return z.NEVER;
      }
      return leagues as { providerId: number; code: string }[];
    }),
  /** Turns on the scheduled ingestion jobs (needs API_FOOTBALL_KEY, REDIS_URL and DATA_SOURCE=postgres). */
  INGESTION_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
}).refine((env) => env.DATA_SOURCE !== "postgres" || env.DATABASE_URL, {
  message: "DATABASE_URL is required when DATA_SOURCE=postgres",
  path: ["DATABASE_URL"],
}).refine((env) => !env.INGESTION_ENABLED || (env.API_FOOTBALL_KEY && env.REDIS_URL && env.DATA_SOURCE === "postgres"), {
  message: "INGESTION_ENABLED=true needs API_FOOTBALL_KEY, REDIS_URL and DATA_SOURCE=postgres",
  path: ["INGESTION_ENABLED"],
});

export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = EnvSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
