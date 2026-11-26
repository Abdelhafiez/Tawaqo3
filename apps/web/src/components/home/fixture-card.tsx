import type { FixtureSummary } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pct, toPercents } from "@/lib/percent";
import { localized, teamName } from "@/lib/team";
import { KickoffTime } from "./kickoff-time";
import { ProbabilityBar } from "./probability-bar";

const CONFIDENCE_STYLE = {
  high: "bg-brand-soft text-brand-dark",
  medium: "bg-chip text-ink-2",
  low: "bg-white text-ink-2 border border-line",
} as const;

function Crest({ code }: { code: string }) {
  return (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-chip font-sans text-xs font-bold text-ink">
      {code}
    </span>
  );
}

export function FixtureCard({ fixture }: { fixture: FixtureSummary }) {
  const t = useTranslations("fixtures");
  const locale = useLocale();
  const home = teamName(fixture.home, locale);
  const away = teamName(fixture.away, locale);
  const p = fixture.prediction;
  const [h, d, a] = p ? toPercents([p.probabilities.home, p.probabilities.draw, p.probabilities.away]) : [0, 0, 0];

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
      <div className="flex items-center justify-between gap-3 text-[13px] text-muted">
        <KickoffTime iso={fixture.kickoffAt} mode="time" />
        {p && (
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${CONFIDENCE_STYLE[p.confidence]}`}>
            {p.isFallback ? t("fallback") : t(`confidence.${p.confidence}`)}
          </span>
        )}
      </div>

      <h3 className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-base font-bold">
        <span className="flex items-center gap-2.5"><Crest code={fixture.home.shortName} />{home}</span>
        <span className="text-xs font-medium text-muted">{t("vs")}</span>
        <span className="flex flex-row-reverse items-center gap-2.5 text-end"><Crest code={fixture.away.shortName} />{away}</span>
      </h3>

      {p ? (
        <>
          <ProbabilityBar h={h} d={d} a={a} home={home} away={away} />
          <div className="flex flex-wrap gap-2 text-[13px]">
            <span className="rounded-full bg-surface px-2.5 py-1 text-ink-2">{t("btts")} <strong className="text-ink">{pct(p.probabilities.btts)}%</strong></span>
            <span className="rounded-full bg-surface px-2.5 py-1 text-ink-2">{t("over25")} <strong className="text-ink">{pct(p.probabilities.over25)}%</strong></span>
          </div>
          {p.why && (
            <p className="text-sm text-ink-2"><strong className="text-ink">{t("why")}</strong> {localized(p.why, locale)}</p>
          )}
        </>
      ) : (
        <p className="text-sm text-muted">{t("noPrediction")}</p>
      )}

      <Link href={`/match/${fixture.id}`} className="mt-auto inline-flex min-h-11 items-center self-start font-semibold text-brand no-underline hover:text-brand-dark">
        {t("full")}
      </Link>
    </article>
  );
}
