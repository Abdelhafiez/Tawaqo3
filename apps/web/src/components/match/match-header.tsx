import type { FixtureDetail, PredictionVersion } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { teamName } from "@/lib/team";
import { DateTime } from "../date-time";
import { RelativeTime } from "../relative-time";
import { Crest, PitchBanner } from "../ui";

export function MatchHeader({ fixture, latest }: { fixture: FixtureDetail; latest: PredictionVersion | null }) {
  const t = useTranslations("match");
  const locale = useLocale();
  const side = (team: FixtureDetail["home"], label: string) => (
    <div className="flex flex-col items-center gap-2.5 text-center">
      <Crest code={team.shortName} size="lg" />
      <span className="font-heading text-2xl font-bold leading-tight sm:text-3xl">{teamName(team, locale)}</span>
      <span className="text-[13px] text-white/85">{label}</span>
    </div>
  );
  return (
    <PitchBanner className="p-7">
      <div className="flex flex-col gap-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-white/90">
          <span>{t("meta", { week: fixture.matchweek })} · <DateTime iso={fixture.kickoffAt} /></span>
          {fixture.status === "scheduled" && (
            <span className="inline-flex items-center gap-2 rounded-full bg-black/25 px-3 py-1 font-semibold text-white">
              {t("kickoffIn")} <RelativeTime iso={fixture.kickoffAt} />
            </span>
          )}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
          {side(fixture.home, t("home"))}
          <span className="grid size-12 place-items-center rounded-full border-2 border-white/55 text-sm font-bold">{t("vs")}</span>
          {side(fixture.away, t("away"))}
        </div>
        {latest && (
          <p className="flex items-center justify-center gap-2 text-[13px] text-white/90">
            <span className="size-2 animate-pulse rounded-full bg-green-300" aria-hidden="true" />
            {t("updated", { version: latest.version, cutoff: t(`cutoff.${latest.cutoff}`) })}
          </p>
        )}
      </div>
    </PitchBanner>
  );
}
