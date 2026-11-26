"use client";

import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";

const OPTIONS: { key: AppLocale; label: string; className: string }[] = [
  { key: "en", label: "EN", className: "font-sans text-[13px]" },
  { key: "ar", label: "العربية", className: "font-arabic text-sm" },
];

/** Presentational toggle; also used as the static fallback while the URL is unknown. */
export function LanguageSwitchView({
  locale, label, onPick, busy = false,
}: { locale: string; label: string; onPick?: (key: AppLocale) => void; busy?: boolean }) {
  return (
    <div role="group" aria-label={`${label} / Language`} aria-busy={busy} className="flex rounded-full bg-chip p-[3px]">
      {OPTIONS.map((o) => {
        const on = o.key === locale;
        return (
          <button
            key={o.key}
            type="button"
            lang={o.key}
            aria-pressed={on}
            disabled={!onPick}
            onClick={() => !on && onPick?.(o.key)}
            className={`min-h-[38px] cursor-pointer rounded-full px-3.5 font-semibold transition disabled:cursor-default ${o.className} ${
              on ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function LanguageSwitch() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  return (
    <LanguageSwitchView
      locale={locale}
      label={t("language")}
      busy={pending}
      onPick={(key) => startTransition(() => router.replace(pathname, { locale: key }))}
    />
  );
}
