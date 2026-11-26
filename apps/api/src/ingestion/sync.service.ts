import { Inject, Injectable, Logger, Optional } from "@nestjs/common";
import {
  type DbHandle, findLeagueByCode, insertRawPayload, upsertFixtures, upsertLeague, upsertTeams,
} from "@tawaqo3/db";
import { DB } from "../data/db.provider";
import type { ApiFootballClient } from "./api-football/client";
import { toFixtureInput, toTeamInput, seasonLabel, seasonYear } from "./api-football/mappers";
import { FixtureItemSchema, LeagueItemSchema, TeamItemSchema } from "./api-football/schemas";

export const API_FOOTBALL = Symbol("API_FOOTBALL");
export const INGEST_LEAGUES = Symbol("INGEST_LEAGUES");
/** Season year override (API_FOOTBALL_SEASON) or null. */
export const SEASON_OVERRIDE = Symbol("SEASON_OVERRIDE");
export type IngestLeague = { providerId: number; code: string };

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** The ingestion jobs. Jobs stay thin (CLAUDE.md): fetch, map, upsert. */
@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    @Inject(DB) private readonly handle: DbHandle | null,
    @Inject(API_FOOTBALL) private readonly api: ApiFootballClient,
    @Inject(INGEST_LEAGUES) private readonly leagues: IngestLeague[],
    @Optional() @Inject(SEASON_OVERRIDE) private readonly seasonOverride: number | null = null,
  ) {}

  private get db() {
    if (!this.handle) throw new Error("Ingestion needs DATA_SOURCE=postgres");
    return this.handle.db;
  }

  private pick(code?: string) {
    const list = code ? this.leagues.filter((l) => l.code === code) : this.leagues;
    if (list.length === 0) throw new Error(`League "${code}" is not in INGEST_LEAGUES`);
    return list;
  }

  /** sync-leagues: league row with its current season, then its teams. */
  async syncLeagues(code?: string) {
    const results = [];
    for (const l of this.pick(code)) {
      const [item] = await this.api.getAll("/leagues", { id: l.providerId, current: "true" }, LeagueItemSchema);
      if (!item) throw new Error(`API-Football returned no league for id ${l.providerId}`);
      const current = this.seasonOverride
        ? { year: this.seasonOverride }
        : (item.seasons.find((s) => s.current) ?? item.seasons.at(-1));
      if (!current) throw new Error(`No season for league ${l.providerId}`);
      const leagueId = await upsertLeague(this.db, {
        providerId: l.providerId, code: l.code, name: item.league.name, country: item.country.name,
        season: seasonLabel(current.year),
      });
      const teams = await this.api.getAll("/teams", { league: l.providerId, season: current.year }, TeamItemSchema);
      const ids = await upsertTeams(this.db, leagueId, teams.map(toTeamInput));
      const summary = { league: l.code, season: seasonLabel(current.year), teams: ids.size };
      this.logger.log(`sync-leagues ${JSON.stringify(summary)}`);
      results.push(summary);
    }
    return results;
  }

  /**
   * sync-fixtures: the next `days` days of fixtures, including kickoff changes.
   * `days = "all"` fetches the whole season (one request; used for back-fills and dev).
   */
  async syncFixtures(code: string | undefined, days: number | "all", now = new Date()) {
    const results = [];
    for (const l of this.pick(code)) {
      const league = await findLeagueByCode(this.db, l.code);
      if (!league) throw new Error(`League ${l.code} not in the database yet: run sync-leagues first`);
      const items = await this.api.getAll(
        "/fixtures",
        days === "all"
          ? { league: l.providerId, season: seasonYear(league.season) }
          : { league: l.providerId, season: seasonYear(league.season), from: ymd(now), to: ymd(new Date(now.getTime() + days * 86_400_000)) },
        FixtureItemSchema,
      );
      const mapped = items.map(toFixtureInput);
      const unmapped = items.filter((_, i) => mapped[i] === null).map((it) => it.fixture.id);
      const { upserted, skipped } = await upsertFixtures(this.db, league.id, mapped.filter((f) => f !== null));
      const summary = { league: l.code, received: items.length, upserted, skippedUnknownTeams: skipped, unmapped };
      if (skipped.length || unmapped.length) this.logger.warn(`sync-fixtures ${JSON.stringify(summary)}`);
      else this.logger.log(`sync-fixtures ${JSON.stringify(summary)}`);
      results.push(summary);
    }
    return results;
  }

  /** Raw-response hook for the client (rule 5). */
  static rawPayloadWriter(handle: DbHandle | null) {
    return async (endpoint: string, body: unknown) => {
      if (handle) await insertRawPayload(handle.db, "api-football", endpoint, body);
    };
  }
}
