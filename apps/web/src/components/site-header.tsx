import { useLocale, useTranslations } from "next-intl";
import { Suspense } from "react";
import { LanguageSwitch, LanguageSwitchView } from "./language-switch";
import { Logo } from "./logo";
import { NavLinks, NavLinksView } from "./nav-links";

export function SiteHeader() {
  const locale = useLocale();
  const t = useTranslations("nav");
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex min-h-16 max-w-[1120px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-6 py-2">
        <Logo />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* The URL is only known at request time on dynamic routes, so these stream in */}
          <Suspense fallback={<NavLinksView />}>
            <NavLinks />
          </Suspense>
          <Suspense fallback={<LanguageSwitchView locale={locale} label={t("language")} />}>
            <LanguageSwitch />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
