"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const ITEMS = [
  { href: "/", segment: null, key: "fixtures" },
  { href: "/league", segment: "league", key: "league" },
  { href: "/accuracy", segment: "accuracy", key: "trackRecord" },
  { href: "/how-it-works", segment: "how-it-works", key: "howItWorks" },
] as const;

/** `active` undefined = nothing highlighted (static fallback before the URL is known). */
export function NavLinksView({ active }: { active?: string | null }) {
  const t = useTranslations("nav");
  return (
    <nav aria-label={t("label")} className="flex flex-wrap gap-1">
      {ITEMS.map((item) => {
        const on = active !== undefined && item.segment === active;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={on ? "page" : undefined}
            className={`rounded-lg px-3.5 py-2.5 no-underline ${
              on ? "bg-brand-soft font-semibold text-brand-dark" : "font-medium text-ink-2 hover:bg-surface hover:text-ink"
            }`}
          >
            {t(item.key)}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavLinks() {
  const segment = useSelectedLayoutSegment();
  // Match pages belong to "Fixtures"
  return <NavLinksView active={segment === "match" ? null : segment} />;
}
