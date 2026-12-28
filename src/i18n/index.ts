import i18n from "i18next";
import { helpTranslations } from "./helpTranslations";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/en.json";
import fa from "./locales/fa.json";
import ps from "./locales/ps.json";
import { shiftTranslations } from "./shiftTranslations";
import { hrTranslations } from "./hrTranslations";
import { feedbackTranslations } from "./feedbackTranslations";
import { siteTranslations } from "./siteTranslations";
import { siteExtraTranslations, mergeSite } from "./siteExtraTranslations";
import { analyticsTranslations } from "./analyticsTranslations";
import { visitHistoryTranslations } from "./visitHistoryTranslations";
import { entranceTranslations } from "./entranceTranslations";
import { phoneTranslations } from "./phoneTranslations";
import { membershipTranslations } from "./membershipTranslations";
import { partnerTranslations } from "./partnerTranslations";
import { accountsTranslations, partnerExtraTranslations } from "./accountsTranslations";
import { supplierTranslations } from "./supplierTranslations";

import { financeClarityTranslations } from "./financeClarityTranslations";
import { rentalTranslations } from "./rentalTranslations";
import { calendarTranslations } from "./calendarTranslations";
import { publicPricingTranslations } from "./publicPricingTranslations";
import { websiteContactTranslations } from "./websiteContactTranslations";
import { telegramChannelTranslations } from "./telegramChannelTranslations";

export const SUPPORTED_LANGUAGES = [
  { code: "fa-AF", label: "دری", dir: "rtl" },
  { code: "ps", label: "پښتو", dir: "rtl" },
  { code: "en", label: "English", dir: "ltr" },
] as const;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: { ...en, financeClarity: financeClarityTranslations.en, rentals: rentalTranslations.en, memberships: { ...en.memberships, ...membershipTranslations.en }, phoneValidation: phoneTranslations.en, entranceFlow: entranceTranslations.en, partners: { ...partnerTranslations.en, ...partnerExtraTranslations.en }, moneyAccounts: accountsTranslations.en, supplierFlow: supplierTranslations.en, shifts: shiftTranslations.en, hr: hrTranslations.en, site: mergeSite(siteTranslations.en, siteExtraTranslations.en), analytics: analyticsTranslations.en, visitHistory: visitHistoryTranslations.en, feedback: feedbackTranslations.en.feedback } },
      "fa-AF": { translation: { ...fa, financeClarity: financeClarityTranslations.fa, rentals: rentalTranslations.fa, memberships: { ...fa.memberships, ...membershipTranslations.fa }, phoneValidation: phoneTranslations.fa, entranceFlow: entranceTranslations.fa, partners: { ...partnerTranslations.fa, ...partnerExtraTranslations.fa }, moneyAccounts: accountsTranslations.fa, supplierFlow: supplierTranslations.fa, shifts: shiftTranslations.fa, hr: hrTranslations.fa, site: mergeSite(siteTranslations.fa, siteExtraTranslations.fa), analytics: analyticsTranslations.fa, visitHistory: visitHistoryTranslations.fa, feedback: feedbackTranslations.fa.feedback } },
      ps: { translation: { ...ps, financeClarity: financeClarityTranslations.ps, rentals: rentalTranslations.ps, memberships: { ...ps.memberships, ...membershipTranslations.ps }, phoneValidation: phoneTranslations.ps, entranceFlow: entranceTranslations.ps, partners: { ...partnerTranslations.ps, ...partnerExtraTranslations.ps }, moneyAccounts: accountsTranslations.ps, supplierFlow: supplierTranslations.ps, shifts: shiftTranslations.ps, hr: hrTranslations.ps, site: mergeSite(siteTranslations.ps, siteExtraTranslations.ps), analytics: analyticsTranslations.ps, visitHistory: visitHistoryTranslations.ps, feedback: feedbackTranslations.ps.feedback } },
    },
    fallbackLng: "fa-AF",
    supportedLngs: ["fa-AF", "ps", "en"],
    interpolation: { escapeValue: false },
    detection: {
      order: ["localStorage", "navigator"],
      caches: ["localStorage"],
    },
  });

function applyDir(lang: string) {
  if (typeof document === "undefined") return;
  const entry = SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];
  document.documentElement.setAttribute("lang", entry.code);
  document.documentElement.setAttribute("dir", entry.dir);
}
applyDir(i18n.language);
i18n.on("languageChanged", applyDir);

for (const [language, labels] of Object.entries(calendarTranslations)) {
  i18n.addResourceBundle(language === 'fa' ? 'fa-AF' : language, 'translation', { calendar: labels }, true, true);
}

export default i18n;

for (const [language, labels] of Object.entries(websiteContactTranslations)) {
  i18n.addResourceBundle(language, "translation", { websiteContact: labels }, true, true);
}

for (const [language, labels] of Object.entries(publicPricingTranslations)) {
  i18n.addResourceBundle(language, "translation", { publicPricing: labels }, true, true);
}

for (const [language, labels] of Object.entries({
  en: { title: "Free trial", active: "Trial active", expired: "Trial expired", remaining: "{{days}} days remaining", ends: "Trial expires", none: "No free trial" },
  "fa-AF": { title: "دوره آزمایشی رایگان", active: "دوره آزمایشی فعال", expired: "دوره آزمایشی پایان یافته", remaining: "{{days}} روز باقی‌مانده", ends: "پایان دوره آزمایشی", none: "بدون دوره آزمایشی رایگان" },
  ps: { title: "وړیا ازمایښتي موده", active: "ازمایښتي موده فعاله ده", expired: "ازمایښتي موده پای ته رسېدلې", remaining: "{{days}} ورځې پاتې دي", ends: "د ازمایښتي مودې پای", none: "وړیا ازمایښتي موده نشته" },
})) {
  i18n.addResourceBundle(language, "translation", { tenantTrial: labels }, true, true);
}

for (const [language, labels] of Object.entries({
  en: { developedBy: "Developed by", contact: "Contact", links: "Footer links" },
  "fa-AF": { developedBy: "توسعه‌یافته توسط", contact: "تماس با ما", links: "پیوندهای پاورقی" },
  ps: { developedBy: "جوړ شوی د", contact: "له موږ سره اړیکه", links: "د پاڼې پای لینکونه" },
})) {
  i18n.addResourceBundle(language, "translation", { platformFooter: labels }, true, true);
}

import { marketingTranslations } from "./marketingTranslations";
for (const [language, labels] of Object.entries(marketingTranslations)) {
  i18n.addResourceBundle(language === 'fa' ? 'fa-AF' : language, 'translation', { marketing: labels }, true, true);
}

for (const [language, labels] of Object.entries(helpTranslations)) {
  i18n.addResourceBundle(language, 'translation', { help: labels }, true, true);
}

import { helpAssistantTranslations } from './helpAssistantTranslations';
for (const [language, labels] of Object.entries(helpAssistantTranslations)) {
  i18n.addResourceBundle(language, 'translation', { helpAI: labels }, true, true);
}

for (const [language, labels] of Object.entries(telegramChannelTranslations)) {
  i18n.addResourceBundle(language, "translation", { telegramChannel: labels }, true, true);
}
