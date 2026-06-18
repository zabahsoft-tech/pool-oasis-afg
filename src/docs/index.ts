import en from "./content/en";
import fa from "./content/fa";
import ps from "./content/ps";
import type { LocaleContent } from "./types";

export function getDocsContent(lang: string): LocaleContent {
  if (lang === "fa-AF" || lang === "fa") return fa;
  if (lang === "ps") return ps;
  return en;
}
