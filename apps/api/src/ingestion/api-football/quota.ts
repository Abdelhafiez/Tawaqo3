import type Redis from "ioredis";

/** Request counters for API-Football's limits (CLAUDE.md: track quota in Redis). */
export interface QuotaStore {
  /** Requests made today (UTC day key). */
  usedToday(day: string): Promise<number>;
  recordRequest(day: string): Promise<number>;
  /** Remaining requests as last reported by the provider's headers, if known. */
  providerRemaining(day: string): Promise<number | null>;
  setProviderRemaining(day: string, remaining: number): Promise<void>;
  /** Increments and returns the count for this minute. */
  hitMinute(minute: string): Promise<number>;
}

const DAY_TTL = 2 * 86_400;

export class RedisQuotaStore implements QuotaStore {
  constructor(private readonly redis: Redis, private readonly prefix = "apifootball") {}

  async usedToday(day: string) {
    return Number((await this.redis.get(`${this.prefix}:used:${day}`)) ?? 0);
  }

  async recordRequest(day: string) {
    const key = `${this.prefix}:used:${day}`;
    const [[, count]] = (await this.redis.multi().incr(key).expire(key, DAY_TTL).exec()) as [[null, number]];
    return count;
  }

  async providerRemaining(day: string) {
    const v = await this.redis.get(`${this.prefix}:remaining:${day}`);
    return v === null ? null : Number(v);
  }

  async setProviderRemaining(day: string, remaining: number) {
    await this.redis.set(`${this.prefix}:remaining:${day}`, String(remaining), "EX", DAY_TTL);
  }

  async hitMinute(minute: string) {
    const key = `${this.prefix}:minute:${minute}`;
    const [[, count]] = (await this.redis.multi().incr(key).expire(key, 120).exec()) as [[null, number]];
    return count;
  }
}

/** In-process store for tests and one-off CLI runs without Redis. */
export class MemoryQuotaStore implements QuotaStore {
  private readonly counts = new Map<string, number>();

  private bump(key: string) {
    const n = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, n);
    return n;
  }

  async usedToday(day: string) { return this.counts.get(`used:${day}`) ?? 0; }
  async recordRequest(day: string) { return this.bump(`used:${day}`); }
  async providerRemaining(day: string) { return this.counts.get(`remaining:${day}`) ?? null; }
  async setProviderRemaining(day: string, remaining: number) { this.counts.set(`remaining:${day}`, remaining); }
  async hitMinute(minute: string) { return this.bump(`minute:${minute}`); }
}
