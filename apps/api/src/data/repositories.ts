import type { AccuracyResponse, FixtureDetail, FixturesResponse, PredictionHistory } from "@tawaqo3/contracts";

export interface FixtureFilter {
  league: string;
  /** Inclusive, YYYY-MM-DD (UTC). */
  from?: string;
  to?: string;
}

/** Read side used by the public endpoints. A Postgres implementation replaces the samples one in T03/T36. */
export interface FixturesRepository {
  list(filter: FixtureFilter): Promise<FixturesResponse>;
  findById(id: string): Promise<FixtureDetail | null>;
  history(id: string): Promise<PredictionHistory | null>;
}

export interface AccuracyRepository {
  get(league: string, season?: string): Promise<AccuracyResponse | null>;
}

export const FIXTURES_REPOSITORY = Symbol("FIXTURES_REPOSITORY");
export const ACCURACY_REPOSITORY = Symbol("ACCURACY_REPOSITORY");
