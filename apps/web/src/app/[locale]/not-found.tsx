import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <main className="mx-auto max-w-[1120px] px-6 py-16">
      <h1 className="font-heading text-3xl font-bold">{t("title")}</h1>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center font-semibold text-brand">{t("back")}</Link>
    </main>
  );
}
