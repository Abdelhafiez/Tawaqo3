/**
 * Turns probabilities into whole percentages that always add up to 100
 * (largest-remainder rounding), so a bar never shows 48 + 27 + 26 = 101.
 */
export function toPercents(values: readonly number[]): number[] {
  const total = values.reduce((s, v) => s + v, 0);
  if (total <= 0) return values.map(() => 0);
  const raw = values.map((v) => (v / total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((s, v) => s + v, 0);
  const order = raw
    .map((v, i) => ({ i, rem: v - Math.floor(v) }))
    .sort((a, b) => b.rem - a.rem);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] += 1;
    left -= 1;
  }
  return floors;
}

/** Single probability (0–1) as a whole percentage. */
export const pct = (p: number) => Math.round(p * 100);
