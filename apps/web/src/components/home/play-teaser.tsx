import { useTranslations } from "next-intl";

/** Phase 2 (T47–T48) placeholder: picks and leaderboards are not built yet. */
export function PlayTeaser() {
  const t = useTranslations("teaser");
  return (
    <aside className="flex flex-col gap-2 rounded-2xl border border-dashed border-brand/40 bg-brand-soft/50 p-6">
      <span className="self-start rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-brand-dark">{t("badge")}</span>
      <h2 className="font-heading text-xl font-bold">{t("title")}</h2>
      <p className="text-sm text-ink-2">{t("body")}</p>
    </aside>
  );
}
