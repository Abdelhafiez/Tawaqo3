import { countRawPayloads, createDb, type DbHandle, deleteLeagueData, findLeagueByCode, listFixtures } from "@tawaqo3/db";
import { ApiFootballClient } from "../src/ingestion/api-football/client";
import { MemoryQuotaStore } from "../src/ingestion/api-football/quota";
import { SyncService } from "../src/ingestion/sync.service";
import { envelope, fakeFetch, fixture, team } from "./fake-api-football";

// Runs sync-leagues and sync-fixtures against a real database with fake API-Football responses.
// Uses its own league ("zz-test", provider 999039, season 2030) so it never touches the dev data.
const url = process.env.TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;

suite("ingestion jobs (postgres, fake API-Football)", () => {
  const CODE = "zz-test";
  const now = new Date("2030-08-01T10:00:00Z");
  let handle: DbHandle;
  let kickoff = "2030-08-10T14:00:00+00:00";

  const routes = {
    "/leagues": () => envelope([{
      league: { id: 999039, name: "Test League", type: "League" },
      country: { name: "England", code: "GB" },
      seasons: [{ year: 2029, current: false }, { year: 2030, current: true }],
    }]),
    "/teams": () => envelope([team(990001, "Alpha FC", "ALP"), team(990002, "Beta United", null), team(990003, "Gamma Town", "GAM")]),
    "/fixtures": () => envelope([
      fixture(9900001, kickoff, "Regular Season - 1", [990001, "Alpha FC"], [990002, "Beta United"]),
      fixture(9900002, "2030-08-11T16:30:00+00:00", "Regular Season - 1", [990003, "Gamma Town"], [990001, "Alpha FC"], "FT", [1, 2]),
      fixture(9900003, "2030-08-12T19:00:00+00:00", "Regular Season - 1", [990002, "Beta United"], [990999, "Unknown"]),
      fixture(9900004, "2030-08-13T19:00:00+00:00", "Cup - Round 1", [990001, "Alpha FC"], [990003, "Gamma Town"]),
    ]),
  };

  const makeService = () => {
    const f = fakeFetch(routes);
    const client = new ApiFootballClient({
      baseUrl: "https://api.example", apiKey: "k", quota: new MemoryQuotaStore(), dailyLimit: 100, reserve: 0, perMinute: 100,
      fetch: f.impl, now: () => now, onResponse: SyncService.rawPayloadWriter(handle),
    });
    return { service: new SyncService(handle, client, [{ providerId: 999039, code: CODE }]), calls: f.calls };
  };

  beforeAll(async () => {
    handle = createDb(url!, { max: 2 });
    await deleteLeagueData(handle.db, CODE);
  });

  afterAll(async () => {
    await deleteLeagueData(handle.db, CODE);
    await handle.close();
  });

  it("refuses sync-fixtures before the league exists", async () => {
    await expect(makeService().service.syncFixtures(CODE, 14, now)).rejects.toThrow(/run sync-leagues first/);
  });

  it("sync-leagues stores the league with its current season and teams", async () => {
    const [summary] = await makeService().service.syncLeagues(CODE);
    expect(summary).toEqual({ league: CODE, season: "2030/31", teams: 3 });
    expect(await findLeagueByCode(handle.db, CODE)).toMatchObject({ providerId: 999039, season: "2030/31" });
  });

  it("sync-fixtures upserts mapped fixtures, skips unknown teams and non-league rounds, stores raw bodies", async () => {
    const rawBefore = await countRawPayloads(handle.db, "api-football");
    const { service, calls } = makeService();
    const [summary] = await service.syncFixtures(CODE, 14, now);
    expect(summary).toMatchObject({ received: 4, upserted: 2, skippedUnknownTeams: [9900003], unmapped: [9900004] });
    expect(calls[0].url.search).toBe("?league=999039&season=2030&from=2030-08-01&to=2030-08-15");
    expect(await countRawPayloads(handle.db, "api-football")).toBe(rawBefore + 1);

    const { fixtures } = await listFixtures(handle.db, { league: CODE, from: "2030-08-01", to: "2030-08-31" });
    expect(fixtures.map((f) => [f.home.shortName, f.away.shortName, f.status, f.score])).toEqual([
      ["ALP", "BET", "scheduled", null],
      ["GAM", "ALP", "finished", { home: 1, away: 2 }],
    ]);
  });

  it("is idempotent and picks up kickoff changes", async () => {
    kickoff = "2030-08-10T11:30:00+00:00"; // moved for TV
    await makeService().service.syncFixtures(CODE, 14, now);
    await makeService().service.syncFixtures(CODE, 14, now);
    const { fixtures } = await listFixtures(handle.db, { league: CODE, from: "2030-08-01", to: "2030-08-31" });
    expect(fixtures).toHaveLength(2);
    expect(fixtures[0].kickoffAt).toBe("2030-08-10T11:30:00.000Z");
  });
});
