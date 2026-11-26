"use client";

import { useLocale } from "next-intl";
import { useSyncExternalStore } from "react";

// A clock that ticks once a minute. The server snapshot is null, so nothing
// time-dependent is rendered until the browser knows the current time.
const subscribe = (onTick: () => void) => {
  const id = setInterval(onTick, 60_000);
  return () => clearInterval(id);
};
const nowMinute = () => Math.floor(Date.now() / 60_000);
const serverMinute = () => null;

/** "in 2 days" / "بعد يومين", relative to the viewer's clock. */
export function RelativeTime({ iso }: { iso: string }) {
  const locale = useLocale();
  const now = useSyncExternalStore(subscribe, nowMinute, serverMinute);
  if (now === null) return null;
  const diffMin = Math.round(new Date(iso).getTime() / 60_000) - now;
  const rtf = new Intl.RelativeTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en", { numeric: "auto" });
  const abs = Math.abs(diffMin);
  const text = abs < 60 ? rtf.format(diffMin, "minute")
    : abs < 48 * 60 ? rtf.format(Math.round(diffMin / 60), "hour")
    : rtf.format(Math.round(diffMin / 1440), "day");
  return <span>{text}</span>;
}
