import type { LocalizedText, Team } from "@tawaqo3/contracts";

export const teamName = (team: Team, locale: string) =>
  locale === "ar" ? (team.nameAr ?? team.name) : team.name;

export const localized = (text: LocalizedText, locale: string) =>
  locale === "ar" ? (text.ar ?? text.en) : text.en;
