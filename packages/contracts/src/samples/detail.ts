import type {
  AccuracyResponse, FixtureDetail, FixtureSummary, FormResult, PredictionHistory, Scoreline, Team,
} from "../index.js";
import { sampleAccuracySummary, sampleFixtures } from "./data.js";

// SAMPLE DATA. Details are generated from each mock fixture so every match page has content.

/** Small deterministic hash so the same team always gets the same sample form. */
function seed(text: string) {
  let h = 0;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

const FORMS: FormResult[][] = [
  ["W", "W", "D", "W", "L"], ["W", "D", "L", "W", "D"], ["L", "W", "W", "D", "W"],
  ["D", "D", "W", "L", "W"], ["W", "L", "L", "D", "W"], ["L", "D", "W", "W", "W"],
];
const formFor = (team: Team) => FORMS[seed(team.id) % FORMS.length];

function poisson(k: number, lambda: number) {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return (Math.exp(-lambda) * lambda ** k) / f;
}

/** Top 5 scorelines from a simple independent-Poisson sketch (sample only). */
function scorelines(f: FixtureSummary): Scoreline[] {
  const p = f.prediction!.probabilities;
  const gap = p.home - p.away;
  const lh = Math.max(0.5, 1.35 + gap * 1.6);
  const la = Math.max(0.5, 1.1 - gap * 1.2);
  const all: Scoreline[] = [];
  for (let h = 0; h <= 5; h++) for (let a = 0; a <= 5; a++) all.push({ home: h, away: a, p: poisson(h, lh) * poisson(a, la) });
  return all.sort((x, y) => y.p - x.p).slice(0, 5).map((s) => ({ ...s, p: Math.round(s.p * 100) / 100 }));
}

function favoured(f: FixtureSummary) {
  const { home, draw, away } = f.prediction!.probabilities;
  if (home >= away && home >= draw) return { outcome: "home" as const, final: home };
  if (away >= draw) return { outcome: "away" as const, final: away };
  return { outcome: "draw" as const, final: draw };
}

const ARS_CHE: Partial<FixtureDetail> = {
  explanation: {
    summary: {
      en: "Arsenal are favourites at 48% after taking 10 points from their last 5 home games, while Chelsea have kept one clean sheet in 5. The AI layer trimmed Arsenal's chances slightly because one regular starter in defence is out, which also pushes both teams to score up to 58%.",
      ar: "آرسنال هو المرشح بنسبة 48% بعد أن حصد 10 نقاط من آخر 5 مباريات على أرضه، بينما حافظ تشيلسي على نظافة شباكه مرة واحدة فقط في 5 مباريات. خفّض الذكاء الاصطناعي حظوظ آرسنال قليلًا بسبب غياب مدافع أساسي، وهذا رفع أيضًا احتمال تسجيل الفريقين إلى 58%.",
    },
    factors: [
      { en: "Home form", ar: "الأداء على الأرض" },
      { en: "Defensive absence", ar: "غياب دفاعي" },
      { en: "London derby", ar: "ديربي لندن" },
    ],
  },
  steps: { outcome: "home", model: 0.51, afterContext: 0.48, final: 0.48 },
  scorelines: [
    { home: 1, away: 1, p: 0.12 }, { home: 2, away: 1, p: 0.1 }, { home: 1, away: 0, p: 0.09 },
    { home: 2, away: 0, p: 0.07 }, { home: 0, away: 1, p: 0.06 },
  ],
  form: { home: ["W", "W", "D", "W", "L"], away: ["W", "D", "L", "W", "D"] },
  absences: [
    { teamId: "t-ars", playerName: "[Player name]", position: "defender", importance: "regular", reason: "injured" },
    { teamId: "t-che", playerName: "[Player name]", position: "midfielder", importance: "rotation", reason: "suspended" },
  ],
  h2h: { homeWins: 2, draws: 2, awayWins: 1 },
  margin: "home_1",
  upsetRisk: "medium",
};

export function sampleFixtureDetail(id: string): FixtureDetail | null {
  const f = sampleFixtures.fixtures.find((x) => x.id === id);
  if (!f || !f.prediction) return null;
  const fav = favoured(f);
  const s = seed(f.id);
  const delta = [0.03, -0.02, 0.01, -0.03, 0.02][s % 5];
  const base: FixtureDetail = {
    ...f,
    margin: fav.outcome === "draw" ? "draw" : fav.final > 0.55 ? `${fav.outcome}_2plus` : `${fav.outcome}_1`,
    upsetRisk: fav.final > 0.55 ? "low" : fav.final > 0.42 ? "medium" : "high",
    explanation: f.prediction.why ? { summary: f.prediction.why, factors: [] } : null,
    steps: { outcome: fav.outcome, model: Math.min(0.95, Math.max(0.05, fav.final + delta)), afterContext: fav.final, final: fav.final },
    scorelines: scorelines(f),
    form: { home: formFor(f.home), away: formFor(f.away) },
    absences: [],
    h2h: { homeWins: (s % 3) + 1, draws: (s >>> 2) % 2, awayWins: (s >>> 4) % 2 },
  };
  return f.id === "f-1404" ? { ...base, ...ARS_CHE } : base;
}

export function samplePredictionHistory(id: string): PredictionHistory | null {
  const f = sampleFixtures.fixtures.find((x) => x.id === id);
  if (!f || !f.prediction) return null;
  const p = f.prediction.probabilities;
  const kickoff = new Date(f.kickoffAt).getTime();
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    fixtureId: id,
    versions: [
      { version: 2, cutoff: "T-1h", createdAt: new Date(kickoff - 3_600_000).toISOString(), probabilities: p, isFallback: false },
      {
        version: 1, cutoff: "T-24h", createdAt: new Date(kickoff - 86_400_000).toISOString(), isFallback: false,
        probabilities: { home: r2(p.home - 0.03), draw: r2(p.draw + 0.01), away: r2(p.away + 0.02), btts: r2(p.btts - 0.02), over25: r2(p.over25 - 0.01) },
      },
    ],
  };
}

const team = (id: string, name: string, nameAr: string, shortName: string): Team => ({ id, name, nameAr, shortName, logoUrl: null });
const R = {
  tot: team("t-tot", "Tottenham", "توتنهام", "TOT"), bre: team("t-bre", "Brentford", "برينتفورد", "BRE"),
  che: team("t-che", "Chelsea", "تشيلسي", "CHE"), eve: team("t-eve", "Everton", "إيفرتون", "EVE"),
  avl: team("t-avl", "Aston Villa", "أستون فيلا", "AVL"), new: team("t-new", "Newcastle", "نيوكاسل", "NEW"),
  ful: team("t-ful", "Fulham", "فولهام", "FUL"), liv: team("t-liv", "Liverpool", "ليفربول", "LIV"),
  whu: team("t-whu", "West Ham", "وست هام", "WHU"), ars: team("t-ars", "Arsenal", "آرسنال", "ARS"),
  bha: team("t-bha", "Brighton", "برايتون", "BHA"), wol: team("t-wol", "Wolverhampton", "وولفرهامبتون", "WOL"),
};

const ourWeekly = [1.02, 0.99, 1.01, 0.97, 0.96, 1.0, 0.95, 0.98, 0.97, 0.96];
const bookWeekly = [0.98, 0.97, 0.99, 0.96, 0.95, 0.97, 0.95, 0.96, 0.96, 0.95];
const cal: [number, number, number][] = [
  [0.04, 0, 38], [0.13, 0.1, 61], [0.27, 0.2, 72], [0.33, 0.3, 54], [0.47, 0.4, 41],
  [0.52, 0.5, 30], [0.68, 0.6, 22], [0.71, 0.7, 14], [0.83, 0.8, 8],
];

export const sampleAccuracy: AccuracyResponse = {
  summary: sampleAccuracySummary,
  calibration: cal.map(([observed, from, count]) => ({ from, to: Math.round((from + 0.1) * 10) / 10, observed, count })),
  weekly: ourWeekly.map((logLoss, i) => ({ matchweek: i + 5, logLoss, bookmakerLogLoss: bookWeekly[i] })),
  variants: [
    { key: "bookmaker", logLoss: 0.96 }, { key: "hybrid", logLoss: 0.98 },
    { key: "model", logLoss: 1.0 }, { key: "naive", logLoss: 1.05 },
  ],
  gate1Passed: true,
  recent: [
    { fixtureId: "f-1301", home: R.tot, away: R.bre, pick: "home", pickProbability: 0.55, score: { home: 2, away: 1 }, hit: true },
    { fixtureId: "f-1302", home: R.che, away: R.eve, pick: "home", pickProbability: 0.61, score: { home: 1, away: 1 }, hit: false },
    { fixtureId: "f-1303", home: R.avl, away: R.new, pick: "home", pickProbability: 0.42, score: { home: 2, away: 0 }, hit: true },
    { fixtureId: "f-1304", home: R.ful, away: R.liv, pick: "away", pickProbability: 0.57, score: { home: 1, away: 3 }, hit: true },
    { fixtureId: "f-1305", home: R.whu, away: R.ars, pick: "away", pickProbability: 0.59, score: { home: 1, away: 0 }, hit: false },
    { fixtureId: "f-1306", home: R.bha, away: R.wol, pick: "home", pickProbability: 0.5, score: { home: 3, away: 1 }, hit: true },
  ],
};
