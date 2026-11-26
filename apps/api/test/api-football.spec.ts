import { ApiFootballClient, ApiFootballError, QuotaExceededError, RateLimitError } from "../src/ingestion/api-football/client";
import { mapStatus, matchweekFromRound, seasonLabel, seasonYear, shortName, toFixtureInput } from "../src/ingestion/api-football/mappers";
import { MemoryQuotaStore } from "../src/ingestion/api-football/quota";
import { FixtureItemSchema, TeamItemSchema } from "../src/ingestion/api-football/schemas";
import { envelope, fakeFetch, fixture, team } from "./fake-api-football";

describe("API-Football mappers", () => {
  it("converts seasons both ways", () => {
    expect(seasonLabel(2026)).toBe("2026/27");
    expect(seasonLabel(2099)).toBe("2099/00");
    expect(seasonYear("2026/27")).toBe(2026);
  });

  it("reads the matchweek from the round name", () => {
    expect(matchweekFromRound("Regular Season - 14")).toBe(14);
    expect(matchweekFromRound("Quarter-finals")).toBeNull();
  });

  it("maps provider statuses", () => {
    expect(["NS", "TBD"].map(mapStatus)).toEqual(["scheduled", "scheduled"]);
    expect(["1H", "HT", "2H", "ET", "P"].map(mapStatus).every((s) => s === "live")).toBe(true);
    expect(["FT", "AET", "PEN"].map(mapStatus).every((s) => s === "finished")).toBe(true);
    expect(["PST", "CANC", "ABD"].map(mapStatus).every((s) => s === "postponed")).toBe(true);
  });

  it("builds a short team code", () => {
    expect(shortName("ars", "Arsenal")).toBe("ARS");
    expect(shortName(null, "Nottingham Forest")).toBe("NOT");
    expect(shortName("TOO-LONG", "Brighton")).toBe("BRI");
  });

  it("keeps scores only once a match has started", () => {
    const scheduled = FixtureItemSchema.parse(fixture(1, "2030-08-10T14:00:00+00:00", "Regular Season - 1", [1, "A"], [2, "B"], "NS", [0, 0]));
    expect(toFixtureInput(scheduled)).toMatchObject({ matchweek: 1, status: "scheduled", homeGoals: null, season: "2030/31" });
    const done = FixtureItemSchema.parse(fixture(2, "2030-08-10T14:00:00+00:00", "Regular Season - 1", [1, "A"], [2, "B"], "FT", [2, 1]));
    expect(toFixtureInput(done)).toMatchObject({ status: "finished", homeGoals: 2, awayGoals: 1 });
    const cup = FixtureItemSchema.parse(fixture(3, "2030-08-10T14:00:00+00:00", "Final", [1, "A"], [2, "B"]));
    expect(toFixtureInput(cup)).toBeNull();
  });
});

describe("ApiFootballClient", () => {
  const now = () => new Date("2030-08-01T10:00:00Z");
  const make = (fetchImpl: typeof fetch, over: Partial<ConstructorParameters<typeof ApiFootballClient>[0]> = {}) => {
    const quota = new MemoryQuotaStore();
    const raw: string[] = [];
    const client = new ApiFootballClient({
      baseUrl: "https://api.example", apiKey: "secret", quota, dailyLimit: 100, reserve: 5, perMinute: 10,
      fetch: fetchImpl, now, onResponse: async (endpoint) => { raw.push(endpoint); }, ...over,
    });
    return { client, quota, raw };
  };

  it("sends the key header, encodes the query and validates items", async () => {
    const f = fakeFetch({ "/teams": () => envelope([team(42, "Arsenal", "ARS")]) });
    const { client, quota, raw } = make(f.impl);
    const teams = await client.getAll("/teams", { league: 39, season: 2030 }, TeamItemSchema);
    expect(teams[0].team.name).toBe("Arsenal");
    expect(f.calls[0].headers["x-apisports-key"]).toBe("secret");
    expect(f.calls[0].url.search).toBe("?league=39&season=2030");
    expect(await quota.usedToday("2030-08-01")).toBe(1);
    expect(raw).toEqual(["/teams?league=39&season=2030"]);
  });

  it("follows pagination", async () => {
    let page = 0;
    const f = fakeFetch({
      "/teams": () => ({ ...envelope([team(++page, `T${page}`, null)]), paging: { current: page, total: 2 } }),
    });
    const { client } = make(f.impl);
    expect((await client.getAll("/teams", {}, TeamItemSchema)).map((t) => t.team.id)).toEqual([1, 2]);
    expect(f.calls[1].url.searchParams.get("page")).toBe("2");
  });

  it("turns provider error envelopes into typed errors", async () => {
    const quotaErr = make(fakeFetch({ "/teams": () => envelope([], { requests: "You have reached the request limit for the day" }) }).impl);
    await expect(quotaErr.client.getAll("/teams", {}, TeamItemSchema)).rejects.toBeInstanceOf(QuotaExceededError);
    const tokenErr = make(fakeFetch({ "/teams": () => envelope([], { token: "Error/Missing application key" }) }).impl);
    await expect(tokenErr.client.getAll("/teams", {}, TeamItemSchema)).rejects.toThrow(/Missing application key/);
    const notFound = make(fakeFetch({}).impl);
    await expect(notFound.client.getAll("/nowhere", {}, TeamItemSchema)).rejects.toBeInstanceOf(ApiFootballError);
  });

  it("rejects malformed items instead of storing bad data", async () => {
    const f = fakeFetch({ "/teams": () => envelope([{ team: { id: "not-a-number" } }]) });
    await expect(make(f.impl).client.getAll("/teams", {}, TeamItemSchema)).rejects.toThrow(/Unexpected \/teams item #0/);
  });

  it("stops before calling when the daily budget (minus reserve) is used", async () => {
    const f = fakeFetch({ "/teams": () => envelope([]) });
    const { client, quota } = make(f.impl, { dailyLimit: 3, reserve: 1 });
    await client.getAll("/teams", {}, TeamItemSchema);
    await client.getAll("/teams", {}, TeamItemSchema);
    await expect(client.getAll("/teams", {}, TeamItemSchema)).rejects.toBeInstanceOf(QuotaExceededError);
    expect(f.calls).toHaveLength(2);
    expect(await quota.usedToday("2030-08-01")).toBe(2);
  });

  it("trusts the provider's remaining-requests header", async () => {
    const f = fakeFetch({ "/teams": () => envelope([]) }, { "x-ratelimit-requests-remaining": "5" });
    const { client } = make(f.impl, { reserve: 5 });
    await client.getAll("/teams", {}, TeamItemSchema);
    await expect(client.getAll("/teams", {}, TeamItemSchema)).rejects.toBeInstanceOf(QuotaExceededError);
  });

  it("enforces the per-minute limit", async () => {
    const f = fakeFetch({ "/teams": () => envelope([]) });
    const { client } = make(f.impl, { perMinute: 2 });
    await client.getAll("/teams", {}, TeamItemSchema);
    await client.getAll("/teams", {}, TeamItemSchema);
    await expect(client.getAll("/teams", {}, TeamItemSchema)).rejects.toBeInstanceOf(RateLimitError);
  });
});
