import type { ReactNode } from "react";

/** White rounded panel used for every page section. */
export function Card({ children, className = "", as: Tag = "section", ...rest }: {
  children: ReactNode; className?: string; as?: "section" | "div" | "article" | "aside"; "aria-labelledby"?: string;
}) {
  return (
    <Tag className={`flex flex-col gap-4 rounded-2xl border border-line bg-white p-6 ${className}`} {...rest}>
      {children}
    </Tag>
  );
}

export function SectionTitle({ id, children, sub, end }: { id?: string; children: ReactNode; sub?: ReactNode; end?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <div className="flex flex-col gap-1">
        <h2 id={id} className="text-lg font-bold">{children}</h2>
        {sub && <p className="text-[13px] text-muted">{sub}</p>}
      </div>
      {end}
    </div>
  );
}

/** Dark green pitch banner with field markings; mirrored in Arabic. */
export function PitchBanner({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`relative overflow-hidden rounded-[20px] bg-pitch text-white ${className}`}>
      <svg viewBox="0 0 1120 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="absolute inset-0 h-full w-full rtl:-scale-x-100">
        <g fill="#fff" fillOpacity="0.035">
          {[0, 160, 320, 480, 640, 800, 960].map((x) => <rect key={x} x={x} y="0" width="80" height="300" />)}
        </g>
        <g fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="2">
          <rect x="20" y="20" width="1080" height="260" />
          <line x1="560" y1="20" x2="560" y2="280" />
          <circle cx="560" cy="150" r="52" />
          <rect x="20" y="80" width="120" height="140" />
          <rect x="980" y="80" width="120" height="140" />
        </g>
      </svg>
      <div className="relative">{children}</div>
    </section>
  );
}

export function Crest({ code, size = "md" }: { code: string; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "size-[72px] text-base bg-white" : "size-10 text-xs bg-chip";
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full font-sans font-bold text-ink ${cls}`}>
      {code}
    </span>
  );
}
