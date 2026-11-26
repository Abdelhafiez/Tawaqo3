"use client";

import { useLocale } from "next-intl";

/**
 * Formats a kickoff in the viewer's own time zone. The server renders UTC;
 * the browser re-renders with the local zone (hence suppressHydrationWarning).
 * Arabic keeps Latin digits to match the rest of the UI.
 */
export function KickoffTime({ iso, mode }: { iso: string; mode: "time" | "day" }) {
  const locale = useLocale();
  const intlLocale = locale === "ar" ? "ar-u-nu-latn" : "en-GB";
  const opts: Intl.DateTimeFormatOptions =
    mode === "time" ? { hour: "2-digit", minute: "2-digit" } : { weekday: "long", day: "numeric", month: "long" };
  const text = new Intl.DateTimeFormat(intlLocale, opts).format(new Date(iso));
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
