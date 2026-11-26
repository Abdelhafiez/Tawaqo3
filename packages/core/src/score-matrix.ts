// T18 (TypeScript side): expected goals -> score matrix -> markets.
// Mirrors model/model/predict.py exactly; tests compare against values produced by Python.

export const MAX_GOALS = 10;

export interface Scoreline {
  home: number;
  away: number;
  p: number;
}

export interface Markets {
  home: number;
  draw: number;
  away: number;
  btts: number;
  over25: number;
  /** Most likely scorelines, highest first. */
  scorelines: Scoreline[];
}

function poissonPmf(k: number, lambda: number): number {
  // exp(k ln λ − λ − ln k!) computed iteratively; k ≤ MAX_GOALS so no overflow
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i++) p *= lambda / i;
  return p;
}

/** P(home = i, away = j) with the Dixon-Coles low-score correction, renormalised to sum to 1. */
export function scoreMatrix(lambda: number, mu: number, rho = 0, maxGoals = MAX_GOALS): number[][] {
  if (!(lambda > 0) || !(mu > 0)) throw new RangeError("expected goals must be positive");
  const n = maxGoals + 1;
  const ph = Array.from({ length: n }, (_, k) => poissonPmf(k, lambda));
  const pa = Array.from({ length: n }, (_, k) => poissonPmf(k, mu));
  const m = ph.map((h) => pa.map((a) => h * a));
  m[0][0] *= 1 - lambda * mu * rho;
  m[0][1] *= 1 + lambda * rho;
  m[1][0] *= 1 + mu * rho;
  m[1][1] *= 1 - rho;
  let total = 0;
  for (const row of m) for (let j = 0; j < n; j++) total += (row[j] = Math.max(row[j], 0));
  return m.map((row) => row.map((v) => v / total));
}

export function markets(m: number[][], top = 5): Markets {
  let home = 0, draw = 0, away = 0, btts = 0, over25 = 0;
  const cells: Scoreline[] = [];
  m.forEach((row, i) =>
    row.forEach((p, j) => {
      if (i > j) home += p;
      else if (i === j) draw += p;
      else away += p;
      if (i >= 1 && j >= 1) btts += p;
      if (i + j >= 3) over25 += p;
      cells.push({ home: i, away: j, p });
    }),
  );
  cells.sort((a, b) => b.p - a.p);
  return { home, draw, away, btts, over25, scorelines: cells.slice(0, top) };
}
