import type { FixtureDetail } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { pct, toPercents } from "@/lib/percent";
import { teamName } from "@/lib/team";
import { Card } from "../ui";

export function ResultCard({ fixture }: { fixture: FixtureDetail }) {
  const t = useTranslations("match");
  const locale = useLocale();
  const p = fixture.prediction!.probabilities;
  const home = teamName(fixture.home, locale);
  const away = teamName(fixture.away, locale);
  const [h, d, a] = toPercents([p.home, p.draw, p.away]);
  const outcomes = [
    { v: h, label: t("teamWin", { team: home }), color: "bg-home", align: "items-start" },
    { v: d, label: t("draw"), color: "bg-draw", align: "items-center" },
    { v: a, label: t("teamWin", { team: away }), color: "bg-away", align: "items-end" },
  ];
  const top = outcomes.reduce((best, o) => (o.v > best.v ? o : best));
  const tiles = [
    { label: t("btts"), value: `${pct(p.btts)}%`, num: true },
    { label: t("over25"), value: `${pct(p.over25)}%`, num: true },
    ...(fixture.margin ? [{ label: t("margin"), value: t(`marginValue.${fixture.margin}`, { home, away }), num: false }] : []),
    ...(fixture.upsetRisk ? [{ label: t("upset"), value: t(`risk.${fixture.upsetRisk}`), num: false }] : []),
  ];

  return (
    <Card className="gap-6 p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">{t("resultTitle")}</h2>
        <span className="text-[13px] text-muted">{t("mostLikely", { outcome: top.label })}</span>
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="flex justify-between gap-2">
          {outcomes.map((o) => (
            <span key={o.label} className={`flex flex-col ${o.align}`}>
              <span className="font-display text-4xl font-bold leading-none">{o.v}%</span>
              <span className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-2">
                <span className={`size-2.5 rounded-[2px] ${o.color}`} aria-hidden="true" />{o.label}
              </span>
            </span>
          ))}
        </div>
        <div role="img" aria-label={t("barLabel", { home, away, h, d, a })} className="flex h-4 origin-left animate-grow gap-[2px] overflow-hidden rounded rtl:origin-right">
          <div className="bg-home" style={{ flex: `${h} 1 0` }} />
          <div className="bg-draw" style={{ flex: `${d} 1 0` }} />
          <div className="bg-away" style={{ flex: `${a} 1 0` }} />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="flex flex-col gap-0.5 rounded-xl bg-surface px-4 py-3.5">
            <dt className="text-[13px] text-muted">{tile.label}</dt>
            <dd className={`text-2xl font-bold ${tile.num ? "font-display" : "font-heading"}`}>{tile.value}</dd>
          </div>
        ))}
      </dl>
      {fixture.prediction!.isFallback && <p className="text-[13px] text-muted">{t("fallbackNote")}</p>}
    </Card>
  );
}
