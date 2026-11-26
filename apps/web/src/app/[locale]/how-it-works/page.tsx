import { getTranslations } from "next-intl/server";
import { LogLossDemo } from "@/components/how/logloss-demo";
import { PercentDemo } from "@/components/how/percent-demo";
import { Card, PitchBanner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getAccuracySummary, getFixtures } from "@/lib/api";
import { pct } from "@/lib/percent";

const STEP_EXAMPLES = ["51%", "s2Value", "48%"] as const;

export default async function HowItWorksPage() {
  const [s, t, { fixtures }] = await Promise.all([getAccuracySummary("epl"), getTranslations("how"), getFixtures("epl")]);
  // The worked example follows Arsenal vs Chelsea; link to it only if that fixture is listed
  const example = fixtures.find((f) => f.home.shortName === "ARS" && f.away.shortName === "CHE");
  const steps = [1, 2, 3] as const;
  const metrics = [
    { k: 1, value: `${s.settled ? pct(s.topPickHits / s.settled) : 0}%` },
    { k: 2, value: s.ece.toFixed(3) },
    { k: 3, value: s.logLoss.toFixed(2) },
  ] as const;

  return (
    <main className="mx-auto flex max-w-[1120px] flex-col gap-7 px-6 pb-10 pt-8 *:animate-rise">
      <PitchBanner className="px-9 py-10">
        <div className="flex max-w-[680px] flex-col gap-2.5">
          <span className="text-[13px] font-semibold text-white/85">{t("kicker")}</span>
          <h1 className="font-heading text-4xl font-bold leading-tight sm:text-[44px]">{t("title")}</h1>
          <p className="text-[17px] text-white/90">{t("body")}</p>
        </div>
      </PitchBanner>

      <Card className="gap-5 p-7">
        <div className="flex flex-col gap-1">
          <h2 className="font-heading text-2xl font-bold">{t("stepsTitle")}</h2>
          <p className="text-muted">{t("stepsSub")}</p>
        </div>
        <ol className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {steps.map((n, i) => {
            const final = n === 3;
            const ex = STEP_EXAMPLES[i];
            return (
              <li key={n} className={`flex flex-col gap-2.5 rounded-2xl p-5 ${final ? "border-2 border-brand bg-[#f3faf6]" : "border border-line"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={`grid size-8 place-items-center rounded-full font-bold ${final ? "bg-brand text-white" : "bg-chip text-ink-2"}`}>{n}</span>
                  <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[13px] text-ink-2">
                    {t("example")} <strong className="font-heading text-ink">{ex === "s2Value" ? t("s2Value") : ex}</strong>
                  </span>
                </div>
                <h3 className="text-[17px] font-bold">{t(`s${n}`)}</h3>
                <p className="text-sm text-ink-2">{t(`s${n}Body`)}</p>
              </li>
            );
          })}
        </ol>
        <p className="text-[13px] text-muted">
          {t("stepsNote")}{" "}
          {example && <Link href={`/match/${example.id}`} className="text-brand hover:text-brand-dark">{t("seeMatch")}</Link>}
        </p>
      </Card>

      <Card className="p-7"><PercentDemo /></Card>

      <section aria-labelledby="check-title" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="check-title" className="font-heading text-2xl font-bold">{t("checkTitle")}</h2>
          <p className="text-muted">{t("checkBody")} <Link href="/accuracy" className="text-brand hover:text-brand-dark">{t("seeRecord")}</Link></p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {metrics.map(({ k, value }) => (
            <Card as="article" key={k} className="gap-2.5">
              <span className="text-[13px] font-semibold text-brand-dark">{t(`m${k}Kicker`)}</span>
              <h3 className="text-lg font-bold">{t(`m${k}Title`)}</h3>
              <p className="text-sm text-ink-2">{t(`m${k}Body`)}</p>
              {k === 2 && (
                <svg style={{ direction: "ltr" }} viewBox="0 0 260 90" role="img" aria-label={t("m2Aria")} className="h-auto w-full">
                  <line x1="20" y1="80" x2="250" y2="80" stroke="#cbd2db" />
                  <line x1="20" y1="80" x2="250" y2="10" stroke="#94a3b8" strokeDasharray="4 4" />
                  {[[60, 69], [110, 52], [158, 40], [205, 22]].map(([cx, cy]) => (
                    <circle key={cx} cx={cx} cy={cy} r="5" fill="#0f172a" stroke="#fff" strokeWidth="2" />
                  ))}
                </svg>
              )}
              <div className="mt-auto flex items-baseline gap-2 border-t border-line-soft pt-2">
                <span className="font-display text-[28px] font-bold">{value}</span>
                <span className="text-[13px] text-muted">{t(`m${k}Value`)}</span>
              </div>
            </Card>
          ))}
        </div>
      </section>

      <Card className="p-7">
        <LogLossDemo ours={s.logLoss.toFixed(2)} book={s.bookmakerLogLoss?.toFixed(2) ?? "–"} />
      </Card>

      <div className="flex flex-wrap gap-4">
        <Card className="flex-[1_1_420px] p-7">
          <h2 className="font-heading text-2xl font-bold">{t("promTitle")}</h2>
          <ul className="flex flex-col gap-3">
            {([1, 2, 3, 4, 5] as const).map((i) => (
              <li key={i} className="flex items-start gap-3">
                <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" className="mt-0.5 shrink-0"><circle cx="11" cy="11" r="10" fill="#eaf4ef" /><path d="M6.5 11.3l3 3 6-6" fill="none" stroke="#0b6e4f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span><strong>{t(`p${i}`)}</strong> <span className="text-ink-2">{t(`p${i}Body`)}</span></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex-[1_1_420px] gap-2 p-7">
          <h2 className="mb-1.5 font-heading text-2xl font-bold">{t("faqTitle")}</h2>
          {([1, 2, 3, 4] as const).map((i) => (
            <details key={i} className="group border-b border-line-soft">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                {t(`q${i}`)}
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0 transition-transform group-open:rotate-180"><path d="M4 6l4 4 4-4" fill="none" stroke="#556070" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </summary>
              <p className="mb-3.5 text-sm text-ink-2">{t(`a${i}`)}</p>
            </details>
          ))}
        </Card>
      </div>
    </main>
  );
}
