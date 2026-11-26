"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

const OPTIONS = [90, 70, 50, 30, 10];
const penalty = (p: number) => -Math.log(p / 100);
const MAX = penalty(10);

/** Log-loss for one prediction: the penalty is −ln(probability we gave to what happened). */
export function LogLossDemo({ ours, book }: { ours: string; book: string }) {
  const t = useTranslations("how");
  const [chosen, setChosen] = useState(70);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-2xl font-bold">{t("llTitle")}</h2>
        <p className="max-w-[760px] text-ink-2">{t("llBody")}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        {OPTIONS.map((p) => {
          const on = p === chosen;
          const v = penalty(p);
          return (
            <button
              key={p}
              type="button"
              aria-pressed={on}
              onClick={() => setChosen(p)}
              className={`grid min-h-12 cursor-pointer grid-cols-[minmax(170px,260px)_1fr_56px] items-center gap-4 rounded-xl border-[1.5px] px-3.5 py-1.5 text-start text-sm transition ${
                on ? "border-ink bg-surface" : "border-line bg-white hover:border-slate-400"
              }`}
            >
              <span>{t("said", { p })}</span>
              <span className="block h-3 overflow-hidden rounded bg-line-soft">
                <span className={`block h-full rounded transition-[width] duration-500 ${on ? "bg-ink" : "bg-slate-400"}`} style={{ width: `${Math.max(3, (v / MAX) * 100)}%` }} />
              </span>
              <span className="text-end font-display font-bold">{v.toFixed(2)}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-1 rounded-xl border-s-4 border-brand bg-[#f3faf6] px-4 py-4" aria-live="polite">
        <strong>{t("said", { p: chosen })} · {t("penalty", { value: penalty(chosen).toFixed(2) })}</strong>
        <span className="text-sm text-ink-2">{t("llRef", { book, ours })}</span>
      </div>
    </div>
  );
}
