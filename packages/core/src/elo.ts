// T17 (TypeScript side): standard Elo, same constants as model/model/elo.py.
// Ratings are fitted in Python over history; these functions update them with live results.

export const ELO_K = 20;
export const ELO_HOME_ADVANTAGE = 60;

/** Expected score for the home team (1 = win, 0.5 = draw). */
export function eloExpectedHome(home: number, away: number, homeAdvantage = ELO_HOME_ADVANTAGE): number {
  return 1 / (1 + 10 ** ((away - home - homeAdvantage) / 400));
}

/** New ratings after a result. Zero-sum. */
export function eloUpdate(
  home: number, away: number, homeGoals: number, awayGoals: number,
  k = ELO_K, homeAdvantage = ELO_HOME_ADVANTAGE,
): { home: number; away: number } {
  const score = homeGoals > awayGoals ? 1 : homeGoals === awayGoals ? 0.5 : 0;
  const delta = k * (score - eloExpectedHome(home, away, homeAdvantage));
  return { home: home + delta, away: away - delta };
}
