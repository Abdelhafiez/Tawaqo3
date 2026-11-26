"use client";

import type { AccuracyResponse } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

type Bucket = AccuracyResponse["calibration"][number];

const X = (p: number) => 64 + p * 472;
const Y = (p: number) => 304 - p * 280;
const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1];

/** Predicted vs observed, one dot per 10% bucket, with a hover tooltip and counts strip. */
export function CalibrationChart({ buckets }: { buckets: Bucket[] }) {
  const t = useTranslations("accuracy");
  const rtl = useLocale() === "ar";
  const [hover, setHover] = useState<number | null>(null);
  const maxN = Math.max(1, ...buckets.map((b) => b.count));
  const pts = buckets.map((b) => {
    const mid = (b.from + b.to) / 2;
    const bh = Math.max(3, (b.count / maxN) * 40);
    return { b, mid, x: X(mid), y: Y(b.observed), r: 4 + Math.sqrt(b.count / maxN) * 6, bh, colX: X(b.from), colW: X(b.to) - X(b.from) };
  });
  const path = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const band = [[0, 0.05], [0.95, 1], [1, 1], [1, 0.95], [0.05, 0], [0, 0]].map(([a, b]) => `${X(a)},${Y(b)}`).join(" ");
  const tip = hover === null ? null : (() => {
    const p = pts[hover];
    const bx = p.x > 330 ? p.x - 238 : p.x + 18;
    const by = Math.max(28, Math.min(p.y - 28, 240));
    return { p, bx, by, tx: rtl ? bx + 206 : bx + 14 };
  })();

  return (
    <svg style={{ direction: "ltr" }} viewBox="0 0 560 430" role="img" aria-label={t("calAria")} className="h-auto w-full" onMouseLeave={() => setHover(null)}>
      <g aria-hidden="true">
        {TICKS.map((v) => (
          <g key={v}>
            <line x1="64" x2="536" y1={Y(v)} y2={Y(v)} stroke="#eef1f5" />
            <line x1={X(v)} x2={X(v)} y1="24" y2="304" stroke="#f3f5f8" />
            <text x="56" y={Y(v) + 4} textAnchor="end" fontSize="12" fill="#556070">{Math.round(v * 100)}%</text>
            <text x={X(v)} y="322" textAnchor="middle" fontSize="12" fill="#556070">{Math.round(v * 100)}%</text>
          </g>
        ))}
        <polygon points={band} fill="#0b6e4f" fillOpacity="0.1" />
        <line x1="64" y1="304" x2="536" y2="24" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="5 5" />
        <text x="530" y="46" textAnchor="end" fontSize="12" fill="#556070">{t("perfect")}</text>
        <text x="200" y="250" fontSize="12" fontWeight="600" fill="#08523b">{t("band")}</text>
        <line x1="64" y1="304" x2="536" y2="304" stroke="#cbd2db" />
        <line x1="64" y1="24" x2="64" y2="304" stroke="#cbd2db" />
        <text transform="rotate(-90)" x="-164" y="16" textAnchor="middle" fontSize="13" fill="#334155">{t("yCal")}</text>
        <text x="300" y="344" textAnchor="middle" fontSize="13" fill="#334155">{t("xCal")}</text>
        <text x="64" y="366" fontSize="12" fill="#556070">{t("perBucket")}</text>
        <line x1="64" y1="416" x2="536" y2="416" stroke="#cbd2db" />
      </g>
      <path d={path} fill="none" stroke="#334155" strokeOpacity="0.45" strokeWidth="1.5" />
      {pts.map((p, i) => (
        <rect key={`bar${i}`} x={p.colX + 4} y={416 - p.bh} width={p.colW - 8} height={p.bh} rx="3" fill={hover === i ? "#334155" : "#d5dae1"} />
      ))}
      {tip && (
        <g>
          <line x1={tip.p.x} x2={tip.p.x} y1={tip.p.y} y2={Y(tip.p.mid)} stroke="#0b6e4f" strokeWidth="2" strokeDasharray="3 3" />
          <text x={tip.p.x} y={416 - tip.p.bh - 6} textAnchor="middle" fontSize="12" fontWeight="700" fill="#0f172a">{tip.p.b.count}</text>
        </g>
      )}
      {pts.map((p, i) => (
        <circle key={`dot${i}`} cx={p.x} cy={p.y} r={p.r} fill={hover === null || hover === i ? "#0f172a" : "#94a3b8"} stroke="#fff" strokeWidth="2" />
      ))}
      {pts.map((p, i) => (
        <rect key={`hit${i}`} x={p.colX} y="24" width={p.colW} height="392" fill="transparent" onMouseEnter={() => setHover(i)} />
      ))}
      {tip && (
        <g pointerEvents="none">
          <rect x={tip.bx} y={tip.by} width="220" height="56" rx="8" fill="#0f172a" />
          <text x={tip.tx} y={tip.by + 23} textAnchor={rtl ? "end" : "start"} fontSize="13" fontWeight="700" fill="#fff">
            {t("tipPredicted", { from: Math.round(tip.p.b.from * 100), to: Math.round(tip.p.b.to * 100) })}
          </text>
          <text x={tip.tx} y={tip.by + 43} textAnchor={rtl ? "end" : "start"} fontSize="13" fill="#e2e8f0">
            {t("tipHappened", { observed: Math.round(tip.p.b.observed * 100), count: tip.p.b.count })}
          </text>
        </g>
      )}
    </svg>
  );
}
