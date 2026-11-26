import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HistoryCard, ScorelinesCard, StepsCard, WhyCard } from "@/components/match/details";
import { MatchHeader } from "@/components/match/match-header";
import { ResultCard } from "@/components/match/result-card";
import { MatchSidebar } from "@/components/match/sidebar";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getFixture, getFixtures, getPredictionHistory } from "@/lib/api";

/** Prerender this week's fixtures; other ids render on request. */
export async function generateStaticParams() {
  const { fixtures } = await getFixtures("epl");
  return fixtures.map((f) => ({ id: f.id }));
}

async function MatchContent({ params }: { params: PageProps<"/[locale]/match/[id]">["params"] }) {
  const { id } = await params;
  const [fixture, history, t] = await Promise.all([getFixture(id), getPredictionHistory(id), getTranslations("match")]);
  if (!fixture) notFound();

  return (
    <>
      <MatchHeader fixture={fixture} latest={history?.versions[0] ?? null} />
      {fixture.prediction ? (
        <>
          <ResultCard fixture={fixture} />
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
              <WhyCard fixture={fixture} />
              <StepsCard fixture={fixture} />
              <ScorelinesCard fixture={fixture} />
              <HistoryCard fixture={fixture} history={history} />
            </div>
            <div className="flex-[1_1_320px]"><MatchSidebar fixture={fixture} /></div>
          </div>
        </>
      ) : (
        <Card><p className="text-muted">{t("noPrediction")}</p></Card>
      )}
    </>
  );
}

function MatchSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-6">
      <div className="h-[300px] animate-pulse rounded-[20px] bg-pitch/80" />
      <div className="h-[260px] animate-pulse rounded-2xl bg-white" />
    </div>
  );
}

export default async function MatchPage({ params }: PageProps<"/[locale]/match/[id]">) {
  const t = await getTranslations("match");
  return (
    <main className="mx-auto flex max-w-[1120px] flex-col gap-6 px-6 pb-10 pt-6">
      <Link href="/" className="inline-flex min-h-11 items-center self-start font-semibold text-brand no-underline">{t("back")}</Link>
      <Suspense fallback={<MatchSkeleton />}>
        <MatchContent params={params} />
      </Suspense>
    </main>
  );
}
