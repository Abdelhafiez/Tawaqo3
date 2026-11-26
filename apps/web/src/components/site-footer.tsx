import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function SiteFooter() {
  const t = useTranslations("footer");
  return (
    <footer className="mx-auto max-w-[1120px] px-6 pb-16">
      <div className="flex flex-wrap justify-between gap-x-6 gap-y-2 rounded-xl bg-chip p-5 text-[13px] text-ink-2">
        <p><strong>{t("entertainment")}</strong> {t("disclaimer")}</p>
        <Link href="/how-it-works" className="text-brand hover:text-brand-dark">{t("howMade")}</Link>
      </div>
    </footer>
  );
}
