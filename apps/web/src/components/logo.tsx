import { Link } from "@/i18n/navigation";

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5 text-ink no-underline">
      <svg className="animate-logo-in group-hover:rotate-[360deg] transition-transform duration-700" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
        <circle cx="15" cy="15" r="13" fill="#fff" stroke="currentColor" strokeWidth="2.5" className="text-brand" />
        <path d="M15 10.2l4.6 3.3-1.8 5.4h-5.6l-1.8-5.4z" className="fill-brand" />
        <path d="M15 2.5v7.7M19.6 13.5l7-2.3M17.8 18.9l4.3 5.9M12.2 18.9l-4.3 5.9M10.4 13.5l-7-2.3" className="stroke-brand" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span className="font-display text-xl font-bold" lang="en">Tawaqo3</span>
      <span className="font-arabic text-[17px] font-semibold text-muted" lang="ar">توقّع</span>
    </Link>
  );
}
