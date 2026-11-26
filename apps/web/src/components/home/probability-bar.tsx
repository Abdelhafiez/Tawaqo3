import { useTranslations } from "next-intl";

/** Green / yellow / red bar for home win / draw / away win. Values are whole percentages adding to 100. */
export function ProbabilityBar({ h, d, a, home, away }: { h: number; d: number; a: number; home: string; away: string }) {
  const t = useTranslations("fixtures");
  const cells = [
    { v: h, label: t("homeWin"), color: "bg-home", align: "items-start" },
    { v: d, label: t("draw"), color: "bg-draw", align: "items-center" },
    { v: a, label: t("awayWin"), color: "bg-away", align: "items-end" },
  ];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between">
        {cells.map((c) => (
          <span key={c.label} className={`flex flex-col ${c.align}`}>
            <span className="font-display text-2xl font-bold leading-none">{c.v}%</span>
            <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-2">
              <span className={`size-2.5 rounded-[2px] ${c.color}`} aria-hidden="true" />
              {c.label}
            </span>
          </span>
        ))}
      </div>
      <div
        role="img"
        aria-label={t("barLabel", { home, away, h, d, a })}
        className="flex h-3 animate-grow gap-[2px] overflow-hidden rounded origin-left rtl:origin-right"
      >
        <div className="bg-home" style={{ flex: `${h} 1 0` }} />
        <div className="bg-draw" style={{ flex: `${d} 1 0` }} />
        <div className="bg-away" style={{ flex: `${a} 1 0` }} />
      </div>
    </div>
  );
}
