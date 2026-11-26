import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** Stand-in for pages built in later tasks (T41–T43). */
export function ComingSoon({ task }: { task: string }) {
  const t = useTranslations("comingSoon");
  return (
    <main className="mx-auto max-w-[1120px] px-6 py-16">
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-white p-8">
        <span className="rounded-full bg-chip px-2.5 py-0.5 font-sans text-xs font-semibold text-ink-2">{task}</span>
        <h1 className="font-heading text-3xl font-bold">{t("title")}</h1>
        <p className="text-ink-2">{t("body")}</p>
        <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-brand">{t("back")}</Link>
      </div>
    </main>
  );
}
