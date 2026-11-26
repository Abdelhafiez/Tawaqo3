import "server-only";
import {
  AccuracyResponseSchema, FixtureDetailSchema, FixturesResponseSchema, PredictionHistorySchema,
  type AccuracyResponse, type AccuracySummary, type FixtureDetail, type FixturesResponse, type PredictionHistory,
} from "@tawaqo3/contracts";
import { sampleAccuracy, sampleFixtureDetail, sampleFixtures, samplePredictionHistory } from "@tawaqo3/contracts/samples";
import { cacheLife } from "next/cache";
import type { z } from "zod";

const SAMPLES = "samples";

/**
 * Where data comes from: "samples" until the NestJS API is configured (see .env.example),
 * otherwise the API base URL. It is passed into every cached function so it becomes part
 * of the cache key; switching source never serves results cached from the other one.
 */
function source(): string {
  return process.env.USE_MOCKS === "true" || !process.env.API_BASE_URL ? SAMPLES : process.env.API_BASE_URL;
}

export class ApiError extends Error {
  constructor(readonly status: number, path: string) {
    super(`API ${status} for ${path}`);
  }
}

/** Fetches and validates at the boundary (CLAUDE.md rule 6). Returns null on 404. */
async function get<S extends z.ZodType>(base: string, path: string, schema: S): Promise<z.infer<S> | null> {
  const res = await fetch(new URL(`/api/v1${path}`, base));
  if (res.status === 404) return null;
  if (!res.ok) throw new ApiError(res.status, path);
  return schema.parse(await res.json());
}

function required<T>(value: T | null, path: string): T {
  if (value === null) throw new ApiError(404, path);
  return value;
}

async function cachedFixtures(src: string, league: string): Promise<FixturesResponse> {
  "use cache";
  cacheLife("minutes");
  if (src === SAMPLES) return FixturesResponseSchema.parse(sampleFixtures);
  const path = `/fixtures?league=${encodeURIComponent(league)}`;
  return required(await get(src, path, FixturesResponseSchema), path);
}

async function cachedFixture(src: string, id: string): Promise<FixtureDetail | null> {
  "use cache";
  cacheLife("minutes");
  if (src === SAMPLES) {
    const sample = sampleFixtureDetail(id);
    return sample && FixtureDetailSchema.parse(sample);
  }
  return get(src, `/fixtures/${encodeURIComponent(id)}`, FixtureDetailSchema);
}

async function cachedHistory(src: string, id: string): Promise<PredictionHistory | null> {
  "use cache";
  cacheLife("minutes");
  if (src === SAMPLES) {
    const sample = samplePredictionHistory(id);
    return sample && PredictionHistorySchema.parse(sample);
  }
  return get(src, `/fixtures/${encodeURIComponent(id)}/predictions`, PredictionHistorySchema);
}

async function cachedAccuracy(src: string, league: string): Promise<AccuracyResponse> {
  "use cache";
  cacheLife("minutes");
  if (src === SAMPLES) return AccuracyResponseSchema.parse(sampleAccuracy);
  const path = `/accuracy?league=${encodeURIComponent(league)}`;
  return required(await get(src, path, AccuracyResponseSchema), path);
}

export const getFixtures = (league: string) => cachedFixtures(source(), league);
export const getFixture = (id: string) => cachedFixture(source(), id);
export const getPredictionHistory = (id: string) => cachedHistory(source(), id);
export const getAccuracy = (league: string) => cachedAccuracy(source(), league);

export async function getAccuracySummary(league: string): Promise<AccuracySummary> {
  return (await getAccuracy(league)).summary;
}
