// Builds API-Football v3-shaped responses for tests (no network, no key).

export const team = (id: number, name: string, code: string | null) => ({
  team: { id, name, code, country: "England", founded: 1900, national: false, logo: `https://media.example/teams/${id}.png` },
  venue: { id: id + 1000, name: `${name} Stadium` },
});

export const fixture = (
  id: number, date: string, round: string, home: [number, string], away: [number, string],
  status = "NS", goals: [number | null, number | null] = [null, null],
) => ({
  fixture: { id, referee: null, timezone: "UTC", date, timestamp: Date.parse(date) / 1000, status: { long: "x", short: status, elapsed: null } },
  league: { id: 999039, name: "Test League", country: "England", season: 2030, round },
  teams: { home: { id: home[0], name: home[1], winner: null }, away: { id: away[0], name: away[1], winner: null } },
  goals: { home: goals[0], away: goals[1] },
});

export const envelope = (response: unknown[], errors: unknown = []) => ({
  get: "x", parameters: {}, errors, results: response.length, paging: { current: 1, total: 1 }, response,
});

export interface FakeCall { url: URL; headers: Record<string, string> }

/** fetch() stand-in: routes by pathname; records each call. */
export function fakeFetch(routes: Record<string, () => unknown>, headers: Record<string, string> = {}) {
  const calls: FakeCall[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const route = routes[url.pathname];
    if (!route) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(route()), { status: 200, headers: { "content-type": "application/json", ...headers } });
  }) as typeof fetch;
  return { impl, calls };
}
