import { useTranslations } from "next-intl";

const ICONS = [
  // speech bubble: reasons
  <path key="1" d="M5 6h14v9H10l-4 3v-3H5z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  // check list: public record
  <path key="2" d="M5 7l2 2 3-3M5 14l2 2 3-3M13 8h6M13 15h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />,
  // globe: languages
  <g key="3" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><path d="M4 12h16M12 4c2.5 2.5 2.5 13.5 0 16M12 4c-2.5 2.5-2.5 13.5 0 16" /></g>,
];

export function Edges() {
  const t = useTranslations("edges");
  const items = [1, 2, 3] as const;
  return (
    <section aria-labelledby="edges-title" className="flex flex-col gap-4">
      <h2 id="edges-title" className="font-heading text-2xl font-bold">{t("title")}</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {items.map((i) => (
          <article key={i} className="flex flex-col gap-2 rounded-2xl border border-line bg-white p-6">
            <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">{ICONS[i - 1]}</svg>
            </span>
            <h3 className="text-[17px] font-bold">{t(`e${i}Title`)}</h3>
            <p className="text-sm text-ink-2">{t(`e${i}Body`)}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
