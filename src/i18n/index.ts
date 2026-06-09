import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/en.json";
import fa from "./locales/fa.json";
import ps from "./locales/ps.json";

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
      en: { translation: en },
      "fa-AF": { translation: fa },
      ps: { translation: ps },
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
  const entry = SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];
  document.documentElement.setAttribute("lang", entry.code);
  document.documentElement.setAttribute("dir", entry.dir);
}
applyDir(i18n.language);
i18n.on("languageChanged", applyDir);

export default i18n;
