"use client";

import { useLocale } from "next-intl";

/** Full kickoff date and time in the viewer's time zone, Latin digits in Arabic. */
export function DateTime({ iso }: { iso: string }) {
  const locale = useLocale();
  const text = new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-GB", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(iso));
  return <time dateTime={iso} suppressHydrationWarning>{text}</time>;
}
