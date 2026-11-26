import type { FixtureSummary } from "@tawaqo3/contracts";
import { getTranslations } from "next-intl/server";
import { Edges } from "@/components/home/edges";
import { FixtureCard } from "@/components/home/fixture-card";
import { Hero } from "@/components/home/hero";
import { KickoffTime } from "@/components/home/kickoff-time";
import { PlayTeaser } from "@/components/home/play-teaser";
import { TrackRecord } from "@/components/home/track-record";
import { getAccuracySummary, getFixtures } from "@/lib/api";

const LEAGUE = "epl";

/** Groups fixtures by calendar day (UTC; fine for Premier League kickoff times). */
function byDay(fixtures: FixtureSummary[]) {
  const days = new Map<string, FixtureSummary[]>();
  for (const f of [...fixtures].sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt))) {
    const key = f.kickoffAt.slice(0, 10);
    days.set(key, [...(days.get(key) ?? []), f]);
  }
  return [...days.values()];
}

export default async function HomePage() {
  const [{ fixtures }, accuracy, t] = await Promise.all([
    getFixtures(LEAGUE),
    getAccuracySummary(LEAGUE),
    getTranslations("fixtures"),
  ]);
  const week = fixtures[0]?.matchweek ?? 1;

  return (
    <main className="mx-auto flex max-w-[1120px] flex-col gap-7 px-6 pb-10 pt-8 *:animate-rise">
      <Hero week={week} />
      <TrackRecord data={accuracy} />

      <section id="fixtures" aria-labelledby="fixtures-title" className="flex scroll-mt-6 flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id="fixtures-title" className="font-heading text-2xl font-bold">{t("title")}</h2>
          <p className="text-sm text-muted">{t("sub", { week })}</p>
        </div>
        {fixtures.length === 0 && <p className="text-muted">{t("empty")}</p>}
        {byDay(fixtures).map((day) => (
          <div key={day[0].kickoffAt} className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold text-ink-2">
              <KickoffTime iso={day[0].kickoffAt} mode="day" />
            </h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {day.map((f) => <FixtureCard key={f.id} fixture={f} />)}
            </div>
          </div>
        ))}
      </section>

      <Edges />
      <PlayTeaser />
    </main>
  );
}
