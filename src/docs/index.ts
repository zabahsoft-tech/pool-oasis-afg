import en from "./content/en";
import fa from "./content/fa";
import ps from "./content/ps";
import type { LocaleContent } from "./types";
import { accountsTranslations } from "@/i18n/accountsTranslations";

function withMoney(c: LocaleContent, a: typeof accountsTranslations.en): LocaleContent {
  return { ...c, topics: { ...c.topics, "money-dividends": { title: a.howTitle, summary: a.subtitle, body: [
    { type: "ol", items: [a.how1, a.how2, a.how3, a.how4, a.how5, a.how6] },
    { type: "h", text: a.title },
    { type: "ul", items: [a.k_cash, a.k_bank, a.k_sarrafi, a.k_other] },
  ] } } };
}
const EN = withMoney(en, accountsTranslations.en), FA = withMoney(fa, accountsTranslations.fa), PS = withMoney(ps, accountsTranslations.ps);

export function getDocsContent(lang: string): LocaleContent {
  if (lang === "fa-AF" || lang === "fa") return FA;
  if (lang === "ps") return PS;
  return EN;
}
