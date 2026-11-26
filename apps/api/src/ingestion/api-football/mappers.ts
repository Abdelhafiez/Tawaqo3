import type { FixtureInput, TeamInput } from "@tawaqo3/db";
import type { FixtureItem, TeamItem } from "./schemas";

// Pure mapping from API-Football items to our rows.

/** API-Football seasons are the start year: 2026 → "2026/27". */
export function seasonLabel(year: number): string {
  return `${year}/${String((year + 1) % 100).padStart(2, "0")}`;
}

/** "2026/27" → 2026 */
export function seasonYear(label: string): number {
  const year = Number(label.slice(0, 4));
  if (!Number.isInteger(year)) throw new Error(`Bad season label: ${label}`);
  return year;
}

/** "Regular Season - 14" → 14; null for rounds without a matchweek number. */
export function matchweekFromRound(round: string): number | null {
  const m = /Regular Season\s*-\s*(\d+)/i.exec(round);
  return m ? Number(m[1]) : null;
}

const LIVE = new Set(["1H", "HT", "2H", "ET", "BT", "P", "SUSP", "INT", "LIVE"]);
const FINISHED = new Set(["FT", "AET", "PEN", "AWD", "WO"]);
const POSTPONED = new Set(["PST", "CANC", "ABD"]);

/** Maps API-Football status codes (fixture.status.short) to our four statuses. */
export function mapStatus(short: string): FixtureInput["status"] {
  if (LIVE.has(short)) return "live";
  if (FINISHED.has(short)) return "finished";
  if (POSTPONED.has(short)) return "postponed";
  return "scheduled"; // NS, TBD and anything new
}

/** Team code if it is 2–4 letters, otherwise the first three letters of the name. */
export function shortName(code: string | null | undefined, name: string): string {
  const clean = (code ?? "").trim().toUpperCase();
  if (/^[A-Z]{2,4}$/.test(clean)) return clean;
  const letters = name.normalize("NFD").replace(/[^A-Za-z]/g, "").toUpperCase();
  return (letters.slice(0, 3) || "TBD").padEnd(2, "X");
}

export function toTeamInput(item: TeamItem): TeamInput {
  return {
    providerId: item.team.id,
    name: item.team.name,
    shortName: shortName(item.team.code, item.team.name),
    logoUrl: item.team.logo ?? null,
  };
}

/** Returns null when the fixture has no matchweek (e.g. a cup round) or an unreadable date. */
export function toFixtureInput(item: FixtureItem): FixtureInput | null {
  const matchweek = matchweekFromRound(item.league.round);
  const kickoffAt = new Date(item.fixture.date);
  if (matchweek === null || Number.isNaN(kickoffAt.getTime())) return null;
  const status = mapStatus(item.fixture.status.short);
  const hasScore = status === "live" || status === "finished";
  return {
    providerId: item.fixture.id,
    season: seasonLabel(item.league.season),
    matchweek,
    homeTeamProviderId: item.teams.home.id,
    awayTeamProviderId: item.teams.away.id,
    kickoffAt,
    status,
    homeGoals: hasScore ? item.goals.home : null,
    awayGoals: hasScore ? item.goals.away : null,
  };
}
