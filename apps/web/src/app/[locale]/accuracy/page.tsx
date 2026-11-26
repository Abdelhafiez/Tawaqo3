import { getLocale, getTranslations } from "next-intl/server";
import { CalibrationChart } from "@/components/accuracy/calibration-chart";
import { LogLossChart } from "@/components/accuracy/logloss-chart";
import { Card, PitchBanner, SectionTitle } from "@/components/ui";
import { getAccuracy } from "@/lib/api";
import { pct } from "@/lib/percent";
import { teamName } from "@/lib/team";

const VARIANT_STYLE = {
  bookmaker: { color: "#8a94a3", size: 10, bold: false },
  hybrid: { color: "#0b6e4f", size: 16, bold: true },
  model: { color: "#334155", size: 10, bold: false },
  naive: { color: "#94a3b8", size: 10, bold: false },
} as const;

export default async function AccuracyPage() {
  const [data, t, locale] = await Promise.all([getAccuracy("epl"), getTranslations("accuracy"), getLocale()]);
  const s = data.summary;
  const weeks = data.weekly.map((w) => w.matchweek);
  const lo = 0.9, hi = 1.1;
  const left = (v: number) => Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100));
  const hits = data.recent.filter((r) => r.hit).length;
  const kpis = [
    { label: t("k1"), value: String(s.settled), sub: weeks.length ? t("k1Sub", { from: 1, to: Math.max(...weeks) }) : "" },
    { label: t("k2"), value: `${s.settled ? pct(s.topPickHits / s.settled) : 0}%`, sub: t("k2Sub", { hits: s.topPickHits, settled: s.settled }) },
    { label: t("k3"), value: s.logLoss.toFixed(2), sub: t("k3Sub", { book: s.bookmakerLogLoss?.toFixed(2) ?? "–", naive: s.naiveLogLoss.toFixed(2) }) },
    { label: t("k4"), value: s.ece.toFixed(3), sub: t("k4Sub") },
  ];

  return (
    <main className="mx-auto flex max-w-[1120px] flex-col gap-7 px-6 pb-10 pt-8 *:animate-rise">
      <PitchBanner className="p-9">
        <div className="flex max-w-[640px] flex-col gap-2">
          <span className="text-[13px] font-semibold text-white/85">{t("kicker", { season: s.season })}</span>
          <h1 className="font-heading text-4xl font-bold leading-tight sm:text-[44px]">{t("title")}</h1>
          <p className="text-white/90">{t("body")}</p>
          <span className="mt-2 self-start rounded-full bg-white px-4 py-2 text-sm font-semibold text-pitch">{t("market")}</span>
        </div>
      </PitchBanner>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className="flex flex-col gap-1 rounded-xl border border-line bg-white px-5 py-4">
            <dt className="text-[13px] text-muted">{k.label}</dt>
            <dd className="font-display text-[32px] font-bold leading-tight">{k.value}</dd>
            <dd className="text-[13px] text-muted">{k.sub}</dd>
          </div>
        ))}
      </dl>

      <Card>
        <SectionTitle
          sub={t("compSub", { n: s.settled })}
          end={
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-semibold ${data.gate1Passed ? "bg-brand-soft text-brand-dark" : "bg-chip text-ink-2"}`}>
              {data.gate1Passed && <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.4l2.6 2.6L11 4.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              {data.gate1Passed ? t("gate") : t("gatePending")}
            </span>
          }
        >
          {t("compTitle")}
        </SectionTitle>
        <ul className="flex flex-col">
          {data.variants.map((v) => {
            const st = VARIANT_STYLE[v.key];
            return (
              <li key={v.key} className="grid min-h-11 grid-cols-[minmax(140px,240px)_1fr_52px] items-center gap-4 border-b border-line-soft">
                <span className={`text-sm ${st.bold ? "font-bold" : "font-medium"}`}>{t(`variant.${v.key}`)}</span>
                <span dir="ltr" className="relative block h-6" aria-hidden="true">
                  <span className="absolute inset-x-0 top-[11px] h-0.5 bg-chip" />
                  <span className="absolute top-3 rounded-full shadow-[0_0_0_2px_#fff]" style={{ left: `${left(v.logLoss)}%`, width: st.size, height: st.size, margin: `-${st.size / 2}px 0 0 -${st.size / 2}px`, background: st.color }} />
                </span>
                <span className={`text-end ${st.bold ? "font-bold" : ""}`}>{v.logLoss.toFixed(2)}</span>
              </li>
            );
          })}
        </ul>
        <div className="grid grid-cols-[minmax(140px,240px)_1fr_52px] gap-4" aria-hidden="true">
          <span />
          <span dir="ltr" className="flex justify-between text-[11px] text-muted">{[0.9, 0.95, 1.0, 1.05, 1.1].map((v) => <span key={v}>{v.toFixed(2)}</span>)}</span>
          <span />
        </div>
      </Card>

      <div className="flex flex-wrap gap-6">
        <Card className="min-w-0 flex-[1_1_440px] gap-2">
          <h2 className="text-lg font-bold">{t("calTitle")}</h2>
          <p className="text-[13px] text-muted">{t("calSub")}</p>
          <CalibrationChart buckets={data.calibration} />
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">{t("tableView")}</summary>
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-muted"><th className="py-1 text-start font-medium">{t("xCal")}</th><th className="py-1 text-end font-medium">{t("yCal")}</th><th className="py-1 text-end font-medium">{t("perBucket")}</th></tr></thead>
              <tbody>
                {data.calibration.map((b) => (
                  <tr key={b.from} className="border-t border-line-soft">
                    <td className="py-1"><bdi dir="ltr">{pct(b.from)}–{pct(b.to)}%</bdi></td>
                    <td className="py-1 text-end">{pct(b.observed)}%</td>
                    <td className="py-1 text-end">{b.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Card>

        <Card className="min-w-0 flex-[1_1_440px] gap-2">
          <h2 className="text-lg font-bold">{t("llTitle")}</h2>
          <p className="text-[13px] text-muted">{t("llSub")}</p>
          <div className="flex flex-wrap gap-4 text-[13px] text-ink-2">
            <span className="flex items-center gap-1.5"><svg width="20" height="4" aria-hidden="true"><line x1="0" y1="2" x2="20" y2="2" stroke="#0f172a" strokeWidth="2.5" /></svg>{t("ours")}</span>
            <span className="flex items-center gap-1.5"><svg width="20" height="4" aria-hidden="true"><line x1="0" y1="2" x2="20" y2="2" stroke="#8a94a3" strokeWidth="2" strokeDasharray="4 3" /></svg>{t("book")}</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-[2px] bg-ink/10" aria-hidden="true" />{t("gap")}</span>
          </div>
          <LogLossChart weeks={data.weekly} naive={s.naiveLogLoss} />
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer content-center font-semibold text-brand">{t("tableView")}</summary>
            <table className="w-full border-collapse text-[13px]">
              <thead><tr className="text-muted"><th className="py-1 text-start font-medium">{t("xLl")}</th><th className="py-1 text-end font-medium">{t("ours")}</th><th className="py-1 text-end font-medium">{t("bookShort")}</th></tr></thead>
              <tbody>
                {data.weekly.map((w) => (
                  <tr key={w.matchweek} className="border-t border-line-soft">
                    <td className="py-1">{w.matchweek}</td>
                    <td className="py-1 text-end">{w.logLoss.toFixed(2)}</td>
                    <td className="py-1 text-end">{w.bookmakerLogLoss?.toFixed(2) ?? "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </Card>
      </div>

      <Card>
        <SectionTitle end={<span className="text-[13px] text-muted">{t("recentSum", { hits, total: data.recent.length })}</span>}>{t("recentTitle")}</SectionTitle>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-sm">
            <thead>
              <tr className="text-[13px] text-muted">
                {[t("thMatch"), t("thPick"), t("thScore"), t("thOutcome")].map((h) => <th key={h} className="border-b border-line py-2 text-start font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.recent.map((r) => {
                const home = teamName(r.home, locale);
                const away = teamName(r.away, locale);
                return (
                  <tr key={r.fixtureId}>
                    <td className="border-b border-line-soft py-3 font-semibold">{t("vs", { home, away })}</td>
                    <td className="border-b border-line-soft py-3">{t(`pick.${r.pick}`, { home, away, p: pct(r.pickProbability) })}</td>
                    <td className="border-b border-line-soft py-3"><bdi dir="ltr">{r.score.home} – {r.score.away}</bdi></td>
                    <td className="border-b border-line-soft py-3">
                      {r.hit ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="#0f172a" /><path d="M4.5 8.2l2.2 2.2 4.8-4.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                          {t("correct")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-muted">
                          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="none" stroke="#8a94a3" strokeWidth="1.5" /><path d="M5.5 5.5l5 5M10.5 5.5l-5 5" stroke="#556070" strokeWidth="1.6" strokeLinecap="round" /></svg>
                          {t("missed")}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </main>
  );
}
