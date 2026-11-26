import { z } from "zod";
import type { QuotaStore } from "./quota";
import { EnvelopeSchema } from "./schemas";

export class ApiFootballError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ApiFootballError";
  }
}

/** Daily quota used up (ours or the provider's). Retrying today will not help. */
export class QuotaExceededError extends ApiFootballError {
  constructor(message: string) {
    super(message);
    this.name = "QuotaExceededError";
  }
}

/** Per-minute limit hit. Retrying after a short delay will work. */
export class RateLimitError extends ApiFootballError {
  constructor(message: string) {
    super(message);
    this.name = "RateLimitError";
  }
}

export interface ApiFootballOptions {
  baseUrl: string;
  apiKey: string;
  quota: QuotaStore;
  /** Requests allowed per UTC day by the plan (free tier: 100). */
  dailyLimit: number;
  /** Requests kept back for manual use; jobs stop when only this many remain. */
  reserve: number;
  /** Requests allowed per minute by the plan (free tier: 10). */
  perMinute: number;
  /** Called with every successful response body (stored in raw_payloads). */
  onResponse?: (endpoint: string, body: unknown) => Promise<void>;
  fetch?: typeof fetch;
  now?: () => Date;
}

type Query = Record<string, string | number | boolean | undefined>;

/**
 * Minimal API-Football v3 client: quota checks before each call, response envelope
 * validation, raw-response hook. Server-side only: the key never leaves this process (rule 1).
 */
export class ApiFootballClient {
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => Date;

  constructor(private readonly opts: ApiFootballOptions) {
    this.fetchImpl = opts.fetch ?? fetch;
    this.now = opts.now ?? (() => new Date());
  }

  /** Fetches every page of an endpoint and validates each item with `item`. */
  async getAll<S extends z.ZodType>(path: string, query: Query, item: S): Promise<z.infer<S>[]> {
    const items: z.infer<S>[] = [];
    let page = 1;
    for (;;) {
      const env = await this.request(path, page === 1 ? query : { ...query, page });
      for (const [i, raw] of env.response.entries()) {
        const parsed = item.safeParse(raw);
        if (!parsed.success) {
          throw new ApiFootballError(`Unexpected ${path} item #${i}: ${z.prettifyError(parsed.error)}`);
        }
        items.push(parsed.data);
      }
      if (!env.paging || env.paging.current >= env.paging.total) return items;
      page = env.paging.current + 1;
    }
  }

  private async request(path: string, query: Query) {
    const now = this.now();
    const day = now.toISOString().slice(0, 10);
    const { quota, dailyLimit, reserve, perMinute } = this.opts;

    const [used, remaining] = await Promise.all([quota.usedToday(day), quota.providerRemaining(day)]);
    if (used >= dailyLimit - reserve || (remaining !== null && remaining <= reserve)) {
      throw new QuotaExceededError(`API-Football daily budget reached (used ${used}/${dailyLimit}, reserve ${reserve})`);
    }
    if ((await quota.hitMinute(now.toISOString().slice(0, 16))) > perMinute) {
      throw new RateLimitError(`API-Football per-minute limit (${perMinute}) reached`);
    }

    const url = new URL(path.replace(/^\//, ""), this.opts.baseUrl.endsWith("/") ? this.opts.baseUrl : `${this.opts.baseUrl}/`);
    for (const [k, v] of Object.entries(query)) if (v !== undefined) url.searchParams.set(k, String(v));
    const endpoint = `${url.pathname}${url.search}`;

    const res = await this.fetchImpl(url, { headers: { "x-apisports-key": this.opts.apiKey, accept: "application/json" } });
    await quota.recordRequest(day);
    const left = Number(res.headers.get("x-ratelimit-requests-remaining"));
    if (res.headers.has("x-ratelimit-requests-remaining") && Number.isFinite(left)) {
      await quota.setProviderRemaining(day, left);
    }
    if (res.status === 429) throw new RateLimitError(`API-Football 429 on ${endpoint}`);
    if (!res.ok) throw new ApiFootballError(`API-Football ${res.status} on ${endpoint}`, res.status);

    const body: unknown = await res.json();
    const env = EnvelopeSchema.safeParse(body);
    if (!env.success) throw new ApiFootballError(`Unexpected response shape from ${endpoint}`);
    const errors = env.data.errors;
    if (!Array.isArray(errors) && Object.keys(errors).length > 0) {
      const text = Object.entries(errors).map(([k, v]) => `${k}: ${String(v)}`).join("; ");
      if ("requests" in errors) throw new QuotaExceededError(`API-Football: ${text}`);
      if ("rateLimit" in errors) throw new RateLimitError(`API-Football: ${text}`);
      throw new ApiFootballError(`API-Football error on ${endpoint}: ${text}`);
    }
    if (Array.isArray(errors) && errors.length > 0) {
      throw new ApiFootballError(`API-Football error on ${endpoint}: ${JSON.stringify(errors)}`);
    }

    await this.opts.onResponse?.(endpoint, body);
    return env.data;
  }
}
