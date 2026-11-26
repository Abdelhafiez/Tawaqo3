import type { AccuracySummary } from "@tawaqo3/contracts";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pct } from "@/lib/percent";

export function TrackRecord({ data }: { data: AccuracySummary }) {
  const t = useTranslations("record");
  const hitRate = data.settled ? pct(data.topPickHits / data.settled) : 0;
  const stats = [
    { value: `${hitRate}%`, label: t("hits"), sub: t("hitsSub", { hits: data.topPickHits, settled: data.settled }) },
    { value: String(data.settled), label: t("settled"), sub: t("settledSub") },
    {
      value: data.logLoss.toFixed(2),
      label: t("logLoss"),
      sub: data.bookmakerLogLoss ? t("logLossSub", { book: data.bookmakerLogLoss.toFixed(2) }) : null,
    },
  ];
  return (
    <section aria-labelledby="record-title" className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="record-title" className="text-lg font-bold">{t("label")}</h2>
        <Link href="/how-it-works" className="text-sm font-semibold text-brand hover:text-brand-dark">{t("link")}</Link>
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-0.5 rounded-xl bg-surface px-4 py-3.5">
            <dd className="order-1 font-display text-[32px] font-bold leading-tight">{s.value}</dd>
            <dt className="order-2 text-sm font-semibold text-ink-2">{s.label}</dt>
            {s.sub && <dd className="order-3 text-[13px] text-muted">{s.sub}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
