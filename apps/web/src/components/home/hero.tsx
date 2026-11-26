import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function Hero({ week }: { week: number }) {
  const t = useTranslations("hero");
  return (
    <section className="relative overflow-hidden rounded-[20px] bg-pitch px-7 py-12 text-white sm:px-10">
      <svg
        viewBox="0 0 1120 360"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full rtl:-scale-x-100"
      >
        <g fill="#fff" fillOpacity="0.035">
          {[0, 160, 320, 480, 640, 800, 960].map((x) => <rect key={x} x={x} y="0" width="80" height="360" />)}
        </g>
        <g fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2">
          <rect x="20" y="20" width="1080" height="320" />
          <line x1="560" y1="20" x2="560" y2="340" />
          <circle cx="560" cy="180" r="56" />
          <rect x="950" y="90" width="150" height="180" />
          <rect x="1040" y="140" width="60" height="80" />
        </g>
        <rect x="1100" y="150" width="14" height="60" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="3" />
        <g className="animate-ball-roll [transform-box:fill-box] [transform-origin:center]">
          <circle cx="600" cy="220" r="11" fill="#fff" />
          <path d="M600 214.5l4.4 3.2-1.7 5.1h-5.4l-1.7-5.1z" fill="#0b5d43" />
        </g>
      </svg>
      <div className="relative flex max-w-[560px] flex-col gap-3">
        <span className="text-[13px] font-semibold text-white/85">{t("kicker", { week })}</span>
        <h1 className="font-heading text-4xl font-bold leading-tight sm:text-[46px]">{t("title")}</h1>
        <p className="text-[17px] text-white/90">{t("body")}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <a href="#fixtures" className="inline-flex min-h-11 items-center rounded-full bg-white px-5 font-semibold text-pitch no-underline hover:bg-brand-soft">
            {t("ctaFixtures")}
          </a>
          <Link href="/accuracy" className="inline-flex min-h-11 items-center rounded-full border border-white/60 px-5 font-semibold text-white no-underline hover:bg-white/10">
            {t("ctaRecord")}
          </Link>
        </div>
      </div>
    </section>
  );
}
