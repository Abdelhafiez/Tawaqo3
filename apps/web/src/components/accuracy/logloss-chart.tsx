"use client";

import type { AccuracyResponse } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

type Week = AccuracyResponse["weekly"][number];

/** Weekly log-loss: Tawaqo3 (solid) vs bookmaker odds (dashed), shaded gap, crosshair tooltip. */
export function LogLossChart({ weeks, naive }: { weeks: Week[]; naive: number }) {
  const t = useTranslations("accuracy");
  const rtl = useLocale() === "ar";
  const [hover, setHover] = useState<number | null>(null);
  if (weeks.length < 2) return null;

  const values = weeks.flatMap((w) => [w.logLoss, w.bookmakerLogLoss ?? w.logLoss, naive]);
  const lo = Math.floor((Math.min(...values) - 0.02) * 50) / 50;
  const hi = Math.ceil((Math.max(...values) + 0.01) * 50) / 50;
  const step = 406 / (weeks.length - 1);
  const LX = (i: number) => 64 + i * step;
  const LY = (v: number) => 284 - ((v - lo) / (hi - lo)) * 260;
  const line = (vs: number[]) => vs.map((v, i) => `${LX(i).toFixed(1)} ${LY(v).toFixed(1)}`);
  const ours = weeks.map((w) => w.logLoss);
  const book = weeks.map((w) => w.bookmakerLogLoss ?? w.logLoss);
  const hasBook = weeks.every((w) => w.bookmakerLogLoss !== null);
  const ticks = Array.from({ length: 4 }, (_, i) => lo + ((hi - lo) * i) / 3);
  const last = weeks.length - 1;
  const tip = hover === null ? null : (() => {
    const x = LX(hover);
    const bx = x > 300 ? x - 178 : x + 14;
    return { x, bx, tx: rtl ? bx + 150 : bx + 14, w: weeks[hover] };
  })();
  const anchor = rtl ? "end" : "start";

  return (
    <svg style={{ direction: "ltr" }} viewBox="0 0 560 350" role="img" aria-label={t("llAria")} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
      <g aria-hidden="true">
        {ticks.map((v) => (
          <g key={v}>
            <line x1="64" x2="470" y1={LY(v)} y2={LY(v)} stroke="#eef1f5" />
            <text x="56" y={LY(v) + 4} textAnchor="end" fontSize="12" fill="#556070">{v.toFixed(2)}</text>
          </g>
        ))}
        {weeks.map((w, i) => (
          <text key={w.matchweek} x={LX(i)} y="304" textAnchor="middle" fontSize="12" fill={hover === i ? "#0f172a" : "#556070"} fontWeight={hover === i ? 700 : 400}>{w.matchweek}</text>
        ))}
        <line x1="64" y1="284" x2="470" y2="284" stroke="#cbd2db" />
        <line x1="64" y1={LY(naive)} x2="470" y2={LY(naive)} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="2 4" />
        <text x="476" y={LY(naive) + 4} fontSize="11" fill="#556070">{t("naive", { value: naive.toFixed(2) })}</text>
        <text transform="rotate(-90)" x="-154" y="16" textAnchor="middle" fontSize="13" fill="#334155">{t("yLl")}</text>
        <text x="267" y="334" textAnchor="middle" fontSize="13" fill="#334155">{t("xLl")}</text>
      </g>
      {hasBook && <path d={`M${line(ours).join(" L")} L${line(book).reverse().join(" L")} Z`} fill="#0f172a" fillOpacity="0.08" />}
      {tip && <line x1={tip.x} x2={tip.x} y1="24" y2="284" stroke="#94a3b8" />}
      {hasBook && <path d={`M${line(book).join(" L")}`} fill="none" stroke="#8a94a3" strokeWidth="2" strokeDasharray="5 4" />}
      <path d={`M${line(ours).join(" L")}`} fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinejoin="round" />
      {ours.map((v, i) => (
        <circle key={i} cx={LX(i)} cy={LY(v)} r={hover === i ? 6 : 4} fill="#0f172a" stroke="#fff" strokeWidth="2" />
      ))}
      {tip && hasBook && <circle cx={tip.x} cy={LY(book[hover!])} r="5" fill="#fff" stroke="#8a94a3" strokeWidth="2" />}
      <text x="476" y={LY(ours[last]) - 2} fontSize="12" fontWeight="700" fill="#0f172a">{t("ours")} {ours[last].toFixed(2)}</text>
      {hasBook && <text x="476" y={LY(book[last]) + 12} fontSize="11" fill="#556070">{t("bookShort")} {book[last].toFixed(2)}</text>}
      {weeks.map((w, i) => (
        <rect key={`hit${w.matchweek}`} x={LX(i) - step / 2} y="24" width={step} height="290" fill="transparent" onMouseEnter={() => setHover(i)} />
      ))}
      {tip && (
        <g pointerEvents="none">
          <rect x={tip.bx} y="30" width="164" height={hasBook ? 94 : 56} rx="8" fill="#0f172a" />
          <text x={tip.tx} y="52" textAnchor={anchor} fontSize="13" fontWeight="700" fill="#fff">{t("tipWeek", { week: tip.w.matchweek })}</text>
          <text x={tip.tx} y="72" textAnchor={anchor} fontSize="13" fill="#e2e8f0">{t("ours")} {tip.w.logLoss.toFixed(2)}</text>
          {hasBook && (
            <>
              <text x={tip.tx} y="90" textAnchor={anchor} fontSize="13" fill="#e2e8f0">{t("bookShort")} {tip.w.bookmakerLogLoss!.toFixed(2)}</text>
              <text x={tip.tx} y="110" textAnchor={anchor} fontSize="13" fontWeight="600" fill="#86efac">{t("gap")} {(tip.w.logLoss - tip.w.bookmakerLogLoss!).toFixed(2)}</text>
            </>
          )}
        </g>
      )}
    </svg>
  );
}
