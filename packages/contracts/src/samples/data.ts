import type { AccuracySummary, FixturesResponse, Team } from "../index.js";

// SAMPLE DATA for building the UI before the NestJS API exists. Not real predictions.

const team = (id: string, name: string, nameAr: string, shortName: string): Team => ({
  id, name, nameAr, shortName, logoUrl: null,
});

const T = {
  liv: team("t-liv", "Liverpool", "ليفربول", "LIV"),
  bha: team("t-bha", "Brighton", "برايتون", "BHA"),
  new: team("t-new", "Newcastle", "نيوكاسل", "NEW"),
  tot: team("t-tot", "Tottenham", "توتنهام", "TOT"),
  eve: team("t-eve", "Everton", "إيفرتون", "EVE"),
  ful: team("t-ful", "Fulham", "فولهام", "FUL"),
  ars: team("t-ars", "Arsenal", "آرسنال", "ARS"),
  che: team("t-che", "Chelsea", "تشيلسي", "CHE"),
  mci: team("t-mci", "Manchester City", "مانشستر سيتي", "MCI"),
  avl: team("t-avl", "Aston Villa", "أستون فيلا", "AVL"),
  bou: team("t-bou", "Bournemouth", "بورنموث", "BOU"),
  cry: team("t-cry", "Crystal Palace", "كريستال بالاس", "CRY"),
  mun: team("t-mun", "Manchester United", "مانشستر يونايتد", "MUN"),
  wol: team("t-wol", "Wolverhampton", "وولفرهامبتون", "WOL"),
};

const fixture = (
  id: string, kickoffAt: string, home: Team, away: Team,
  [h, d, a, btts, over25]: [number, number, number, number, number],
  confidence: "low" | "medium" | "high", en: string, ar: string,
) => ({
  id, leagueId: "epl", matchweek: 14, kickoffAt, status: "scheduled" as const, home, away, score: null,
  prediction: {
    version: 2, createdAt: "2026-11-27T12:00:00Z",
    probabilities: { home: h, draw: d, away: a, btts, over25 },
    confidence, isFallback: false, why: { en, ar },
  },
});

export const sampleFixtures: FixturesResponse = {
  fixtures: [
    fixture("f-1401", "2026-11-28T12:30:00Z", T.liv, T.bha, [0.58, 0.24, 0.18, 0.55, 0.61], "high",
      "Liverpool have won 6 of their last 7 at home; Brighton concede early on the road.",
      "فاز ليفربول في 6 من آخر 7 مباريات على أرضه، وبرايتون يستقبل أهدافًا مبكرة خارج أرضه."),
    fixture("f-1402", "2026-11-28T15:00:00Z", T.new, T.tot, [0.44, 0.27, 0.29, 0.62, 0.58], "medium",
      "Both sides score freely; Tottenham have scored in all 6 away games.",
      "الفريقان يسجلان كثيرًا، وتوتنهام سجّل في كل مبارياته الست خارج أرضه."),
    fixture("f-1403", "2026-11-28T15:00:00Z", T.eve, T.ful, [0.36, 0.31, 0.33, 0.49, 0.44], "low",
      "Two evenly matched mid-table sides; a draw is unusually likely.",
      "فريقان متكافئان في منتصف الجدول، والتعادل محتمل أكثر من المعتاد."),
    fixture("f-1404", "2026-11-28T17:30:00Z", T.ars, T.che, [0.48, 0.27, 0.25, 0.58, 0.54], "medium",
      "Strong home form, but one regular starter in Arsenal's defence is out.",
      "أداء قوي على الأرض، لكن آرسنال يفتقد مدافعًا أساسيًا."),
    fixture("f-1405", "2026-11-29T14:00:00Z", T.mci, T.avl, [0.61, 0.21, 0.18, 0.52, 0.63], "high",
      "City average 2.4 goals at home; Villa played 3 days earlier in Europe.",
      "يسجل سيتي 2.4 هدف في المتوسط على أرضه، وفيلا لعب قبل 3 أيام في أوروبا."),
    fixture("f-1406", "2026-11-29T14:00:00Z", T.bou, T.cry, [0.41, 0.29, 0.30, 0.57, 0.52], "low",
      "Close ratings; Palace's away form has picked up in the last month.",
      "تقييمات متقاربة، وتحسّن أداء بالاس خارج أرضه في الشهر الأخير."),
    fixture("f-1407", "2026-11-29T16:30:00Z", T.mun, T.wol, [0.52, 0.25, 0.23, 0.51, 0.53], "medium",
      "United are favourites at home, but have kept just one clean sheet in 6.",
      "يونايتد مرشح على أرضه، لكنه حافظ على نظافة شباكه مرة واحدة فقط في 6 مباريات."),
  ],
};

export const sampleAccuracySummary: AccuracySummary = {
  leagueId: "epl", season: "2026/27", settled: 128, topPickHits: 68,
  logLoss: 0.98, bookmakerLogLoss: 0.96, naiveLogLoss: 1.05, ece: 0.024,
};
