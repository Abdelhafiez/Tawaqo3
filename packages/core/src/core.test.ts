import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { DixonColesParamsSchema, type DixonColesParams, predictMatch } from "./dixon-coles.js";
import { eloExpectedHome, eloUpdate } from "./elo.js";
import { markets, scoreMatrix } from "./score-matrix.js";

const close = (actual: number, expected: number, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < tol, `${actual} != ${expected}`);

// Reference values produced by model/model/predict.py (Python) for the same inputs
const PY_A = { home: 0.4801104806616566, draw: 0.2678363345471773, away: 0.252053184791166, btts: 0.5419003121870255, over25: 0.5063749900856219,
  top: [[1, 1, 0.1277443728856705], [1, 0, 0.09806638726576726], [2, 1, 0.09462546139679297], [2, 0, 0.08602314672435725], [0, 0, 0.07666812951808338]] };
const PY_B = { home: 0.5948653506183457, draw: 0.23536807334543428, away: 0.16976657603621972, btts: 0.5112032246291237, over25: 0.5259000162793095,
  xgHome: 1.8757339071775117, xgAway: 0.9048374180359595 };

const params = (over: Partial<DixonColesParams> = {}): DixonColesParams => ({
  model: "dixon-coles", league: "epl", trainedAt: "2026-11-26T00:00:00Z", asOf: "2026-11-27", dataThrough: "2026-11-23",
  halfLifeDays: 182, homeAdvantage: 0.229, rho: -0.067, maxGoals: 10,
  teams: {
    Alpha: { attack: 0.3, defence: -0.2, matches: 100, lastPlayed: "2026-11-23" },
    Beta: { attack: 0.1, defence: 0.1, matches: 100, lastPlayed: "2026-11-23" },
  },
  defaultTeam: { attack: -0.2, defence: 0.3 },
  elo: { k: 20, homeAdvantage: 60, ratings: {} },
  data: { source: "test", seasons: ["2025/26"], matches: 380 },
  ...over,
});

describe("score matrix", () => {
  it("matches the Python implementation", () => {
    const m = markets(scoreMatrix(1.6, 1.1, -0.08));
    for (const k of ["home", "draw", "away", "btts", "over25"] as const) close(m[k], PY_A[k]);
    assert.deepEqual(m.scorelines.map((s) => [s.home, s.away]), PY_A.top.map(([h, a]) => [h, a]));
    m.scorelines.forEach((s, i) => close(s.p, PY_A.top[i][2]));
  });

  it("sums to 1 and rejects non-positive goals", () => {
    const total = scoreMatrix(2.1, 0.7, -0.05).flat().reduce((a, b) => a + b, 0);
    close(total, 1, 1e-12);
    assert.throws(() => scoreMatrix(0, 1));
  });
});

describe("Dixon-Coles evaluator", () => {
  it("predicts like Python from exported params", () => {
    const p = predictMatch(params(), "Alpha", "Beta");
    close(p.xgHome, PY_B.xgHome);
    close(p.xgAway, PY_B.xgAway);
    for (const k of ["home", "draw", "away", "btts", "over25"] as const) close(p[k], PY_B[k]);
    assert.deepEqual(p.unknownTeams, []);
  });

  it("falls back to the default strengths for an unknown team", () => {
    const p = predictMatch(params(), "Alpha", "Newcomer");
    assert.deepEqual(p.unknownTeams, ["Newcomer"]);
    close(p.xgHome, Math.exp(0.229 + 0.3 + 0.3));
    assert.ok(p.home > predictMatch(params(), "Alpha", "Beta").home);
  });

  it("accepts the params file written by model/fit.py", { skip: !existsSync(path.resolve(__dirname, "../../../model/out/params.json")) }, () => {
    const raw = JSON.parse(readFileSync(path.resolve(__dirname, "../../../model/out/params.json"), "utf8"));
    const fitted = DixonColesParamsSchema.parse(raw);
    const p = predictMatch(fitted, "Arsenal", "Chelsea");
    close(p.home + p.draw + p.away, 1, 1e-12);
    assert.ok(p.home > p.away, "Arsenal at home should be favourites");
  });
});

describe("Elo", () => {
  it("is symmetric without home advantage and zero-sum", () => {
    close(eloExpectedHome(1500, 1500, 0), 0.5);
    const r = eloUpdate(1600, 1450, 0, 1);
    close(r.home + r.away, 3050);
    assert.ok(r.home < 1600 && r.away > 1450);
  });
});
