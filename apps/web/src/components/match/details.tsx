import type { FixtureDetail, PredictionHistory } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { pct } from "@/lib/percent";
import { localized, teamName } from "@/lib/team";
import { Card, SectionTitle } from "../ui";

export function WhyCard({ fixture }: { fixture: FixtureDetail }) {
  const t = useTranslations("match");
  const locale = useLocale();
  if (!fixture.explanation) return null;
  return (
    <Card>
      <h2 className="text-lg font-bold">{t("whyTitle")}</h2>
      <p className="text-base leading-7 text-ink">{localized(fixture.explanation.summary, locale)}</p>
      {fixture.explanation.factors.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {fixture.explanation.factors.map((f) => (
            <li key={f.en} className="rounded-full bg-chip px-2.5 py-1 text-[13px] text-ink-2">{localized(f, locale)}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function StepsCard({ fixture }: { fixture: FixtureDetail }) {
  const t = useTranslations("match");
  const locale = useLocale();
  const s = fixture.steps;
  if (!s) return null;
  const outcome = s.outcome === "draw" ? t("draw")
    : t("teamWin", { team: teamName(s.outcome === "home" ? fixture.home : fixture.away, locale) });
  const delta = pct(s.afterContext) - pct(s.model);
  const deltaText = t("pts", { value: delta > 0 ? `+${delta}` : delta < 0 ? `−${Math.abs(delta)}` : "±0" });
  const steps = [
    { n: 1, title: t("step1"), value: `${pct(s.model)}%`, sub: t("step1Sub"), final: false },
    { n: 2, title: t("step2"), value: deltaText, sub: t("step2Sub"), final: false },
    { n: 3, title: t("step3"), value: `${pct(s.final)}%`, sub: t("step3Sub"), final: true },
  ];
  return (
    <Card>
      <SectionTitle sub={t("stepsSub", { outcome })}>{t("stepsTitle", { value: pct(s.final) })}</SectionTitle>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {steps.map((step) => (
          <li key={step.n} className={`flex flex-col gap-1.5 rounded-xl p-4 ${step.final ? "border-2 border-brand bg-[#f3faf6]" : "border border-line"}`}>
            <span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${step.final ? "bg-brand text-white" : "bg-chip text-ink-2"}`}>{step.n}</span>
            <span className="text-[13px] text-ink-2">{step.title}</span>
            <span className="font-heading text-[26px] font-bold leading-tight">{step.value}</span>
            <span className="text-xs text-muted">{step.sub}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function ScorelinesCard({ fixture }: { fixture: FixtureDetail }) {
  const t = useTranslations("match");
  const locale = useLocale();
  if (fixture.scorelines.length === 0) return null;
  const max = Math.max(...fixture.scorelines.map((s) => s.p));
  return (
    <Card>
      <SectionTitle end={<span className="text-[13px] text-muted">{teamName(fixture.home, locale)} – {teamName(fixture.away, locale)}</span>}>
        {t("scoresTitle")}
      </SectionTitle>
      <ul className="flex flex-col gap-3">
        {fixture.scorelines.map((s, i) => (
          <li key={`${s.home}-${s.away}`} className="grid grid-cols-[96px_1fr_48px] items-center gap-4">
            <bdi dir="ltr" className="font-display text-[17px] font-semibold">{s.home} – {s.away}</bdi>
            <span className="block h-2.5 overflow-hidden rounded bg-line-soft">
              <span className={`block h-full origin-left animate-grow rounded rtl:origin-right ${i === 0 ? "bg-brand" : "bg-slate-400"}`} style={{ width: `${(s.p / max) * 100}%` }} />
            </span>
            <span className="text-end font-bold">{pct(s.p)}%</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function HistoryCard({ fixture, history }: { fixture: FixtureDetail; history: PredictionHistory | null }) {
  const t = useTranslations("match");
  const locale = useLocale();
  if (!history || history.versions.length === 0) return null;
  const [latest, previous] = history.versions;
  const diff = previous ? pct(latest.probabilities.home) - pct(previous.probabilities.home) : 0;
  const cell = "py-3 border-b border-line-soft text-end";
  return (
    <Card>
      <SectionTitle end={<span className="text-[13px] text-muted">{t("historySub")}</span>}>{t("historyTitle")}</SectionTitle>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="text-[13px] text-muted">
              <th className="border-b border-line py-2 text-start font-medium">{t("version")}</th>
              <th className="border-b border-line py-2 text-end font-medium">{teamName(fixture.home, locale)}</th>
              <th className="border-b border-line py-2 text-end font-medium">{t("draw")}</th>
              <th className="border-b border-line py-2 text-end font-medium">{teamName(fixture.away, locale)}</th>
              <th className="border-b border-line py-2 text-end font-medium">{t("thBtts")}</th>
              <th className="border-b border-line py-2 text-end font-medium">{t("thOver")}</th>
            </tr>
          </thead>
          <tbody>
            {history.versions.map((v, i) => (
              <tr key={v.version}>
                <td className="border-b border-line-soft py-3">
                  <strong>{t(`cutoff.${v.cutoff}`)}</strong>
                  {i === 0 && <span className="text-muted"> · {t("current")}</span>}
                </td>
                <td className={`${cell} ${i === 0 ? "font-bold" : ""}`}>
                  {pct(v.probabilities.home)}%
                  {i === 0 && previous && diff !== 0 && <span className="font-medium text-muted"> (<bdi dir="ltr">{diff > 0 ? `+${diff}` : diff}</bdi>)</span>}
                </td>
                <td className={cell}>{pct(v.probabilities.draw)}%</td>
                <td className={cell}>{pct(v.probabilities.away)}%</td>
                <td className={cell}>{pct(v.probabilities.btts)}%</td>
                <td className={cell}>{pct(v.probabilities.over25)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
