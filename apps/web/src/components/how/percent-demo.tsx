"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

const OPTIONS = [30, 50, 60, 80];

/** "Played 10 times" picture: pick a percentage, see roughly how many of 10 the team wins. */
export function PercentDemo() {
  const t = useTranslations("how");
  const [p, setP] = useState(60);
  const wins = Math.round(p / 10);
  return (
    <div className="flex flex-wrap items-center gap-7">
      <div className="flex flex-[1_1_340px] flex-col gap-3">
        <h2 className="font-heading text-2xl font-bold">{t("pctTitle")}</h2>
        <p className="text-ink-2">{t("pctBody")}</p>
        <div role="group" aria-label={t("pctPick")} className="flex flex-wrap gap-2">
          {OPTIONS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={v === p}
              onClick={() => setP(v)}
              className={`min-h-11 min-w-16 cursor-pointer rounded-full border-[1.5px] px-3.5 font-display text-[15px] font-semibold transition ${
                v === p ? "border-ink bg-ink text-white" : "border-slate-300 bg-white text-ink hover:border-ink"
              }`}
            >
              {v}%
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-[1_1_420px] flex-col gap-4 rounded-xl bg-surface p-6">
        <div role="img" aria-label={t("pctAria", { p, wins })} className="grid grid-cols-[repeat(5,48px)] justify-center gap-3">
          {Array.from({ length: 10 }, (_, i) => {
            const on = i < wins;
            return (
              <svg key={i} width="48" height="48" viewBox="0 0 30 30" aria-hidden="true" className={`transition-transform duration-300 ${on ? "scale-105" : ""}`}>
                <circle cx="15" cy="15" r="13" fill={on ? "#15803d" : "#fff"} stroke={on ? "#15803d" : "#cbd2db"} strokeWidth="2" />
                <path d="M15 10.2l4.6 3.3-1.8 5.4h-5.6l-1.8-5.4z" fill={on ? "#fff" : "#cbd2db"} />
                <path d="M15 2.5v7.7M19.6 13.5l7-2.3M17.8 18.9l4.3 5.9M12.2 18.9l-4.3 5.9M10.4 13.5l-7-2.3" stroke={on ? "#fff" : "#cbd2db"} strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            );
          })}
        </div>
        <p className="text-center text-base" aria-live="polite">
          <strong>{t("pctLine")}</strong><br />
          <span className="text-muted">{t("pctWins", { wins })} {p < 50 ? t("upsetNote") : t("favNote")}</span>
        </p>
        <div className="flex justify-center gap-5 text-[13px] text-ink-2">
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-full bg-home" aria-hidden="true" />{t("legendWin")}</span>
          <span className="flex items-center gap-1.5"><span className="size-3 rounded-full border-2 border-slate-300 bg-white" aria-hidden="true" />{t("legendNot")}</span>
        </div>
      </div>
    </div>
  );
}
