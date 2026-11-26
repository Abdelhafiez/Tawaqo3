import type { FixtureDetail, FormResult } from "@tawaqo3/contracts";
import { useLocale, useTranslations } from "next-intl";
import { teamName } from "@/lib/team";
import { Card } from "../ui";

const CHIP: Record<FormResult, string> = {
  W: "bg-ink text-white",
  D: "bg-line text-ink",
  L: "bg-white text-ink border-[1.5px] border-slate-400",
};

function FormRow({ name, results }: { name: string; results: FormResult[] }) {
  const t = useTranslations("match");
  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-semibold">{name}</span>
      <ol className="flex gap-1.5" aria-label={`${name}: ${results.map((r) => t(`formWord.${r}`)).join(", ")}`}>
        {results.map((r, i) => (
          <li key={i} aria-hidden="true" className={`grid size-8 place-items-center rounded-md text-[13px] font-bold ${CHIP[r]}`}>
            {t(`formLetter.${r}`)}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function MatchSidebar({ fixture }: { fixture: FixtureDetail }) {
  const t = useTranslations("match");
  const locale = useLocale();
  const home = teamName(fixture.home, locale);
  const away = teamName(fixture.away, locale);
  const nameOf = (teamId: string) => (teamId === fixture.home.id ? home : away);
  const h2h = [
    { v: fixture.h2h.homeWins, label: t("h2hWins", { team: home }) },
    { v: fixture.h2h.draws, label: t("h2hDraws") },
    { v: fixture.h2h.awayWins, label: t("h2hWins", { team: away }) },
  ];
  return (
    <aside className="flex flex-col gap-6">
      <Card>
        <h2 className="text-lg font-bold">{t("formTitle")}</h2>
        <FormRow name={home} results={fixture.form.home} />
        <FormRow name={away} results={fixture.form.away} />
        <p className="text-xs text-muted">{t("formNote")}</p>
      </Card>
      <Card className="gap-2">
        <h2 className="text-lg font-bold">{t("absTitle")}</h2>
        {fixture.absences.length === 0 && <p className="text-sm text-muted">{t("absNone")}</p>}
        <ul>
          {fixture.absences.map((a, i) => (
            <li key={i} className="flex justify-between gap-3 border-b border-line-soft py-2.5 last:border-0">
              <span>
                <strong>{a.playerName}</strong><br />
                <span className="text-[13px] text-muted">{nameOf(a.teamId)} · {t(`position.${a.position}`)} · {t(`importance.${a.importance}`)}</span>
              </span>
              <span className="text-[13px] text-ink-2">{t(`reason.${a.reason}`)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="gap-3">
        <h2 className="text-lg font-bold">{t("h2hTitle")}</h2>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {h2h.map((x) => (
            <div key={x.label} className="flex flex-col rounded-xl bg-surface px-1 py-3">
              <dd className="order-1 font-display text-2xl font-bold">{x.v}</dd>
              <dt className="order-2 text-xs text-muted">{x.label}</dt>
            </div>
          ))}
        </dl>
      </Card>
    </aside>
  );
}
