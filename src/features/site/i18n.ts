// Site content localization + social link helpers. Content values may be a plain string (legacy) or { en, fa, ps }.
import { DEFAULT_TEXT } from "./defaultText";
import { normalizeWhatsApp } from "@/lib/phone";

export type SiteLang = "en" | "fa" | "ps";
export const SITE_LANGS: SiteLang[] = ["en", "fa", "ps"];
export const LANG_LABEL: Record<SiteLang, string> = { en: "English", fa: "دری", ps: "پښتو" };
export const toI18n = (l: SiteLang) => (l === "fa" ? "fa-AF" : l);
export const fromI18n = (code: string): SiteLang => (code.startsWith("fa") ? "fa" : code.startsWith("ps") ? "ps" : "en");
export const langDir = (l: SiteLang) => (l === "en" ? "ltr" : "rtl");

export type LocalText = Partial<Record<SiteLang, string>>;
export const isLocal = (v: unknown): v is LocalText =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length > 0 && Object.keys(v as object).every((k) => (SITE_LANGS as string[]).includes(k));

/** Pick the visitor's language, then the site's main language, then any filled value. */
export function tr(v: unknown, lang: SiteLang, fallback: SiteLang = "en"): unknown {
  if (!isLocal(v)) return v;
  return v[lang] || v[fallback] || SITE_LANGS.map((l) => v[l]).find(Boolean) || "";
}

export function resolveProps<T>(v: T, lang: SiteLang, fallback: SiteLang): T {
  if (isLocal(v)) return tr(v, lang, fallback) as T;
  if (Array.isArray(v)) return v.map((x) => resolveProps(x, lang, fallback)) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, resolveProps(x, lang, fallback)])) as T;
  return v;
}

/** Turn English defaults into { en, fa, ps } using the ready-made translations. */
export function localizeDefaults<T>(v: T): T {
  if (typeof v === "string") { const t = DEFAULT_TEXT[v]; return (t ? { en: v, fa: t[0], ps: t[1] } : v) as T; }
  if (Array.isArray(v)) return v.map(localizeDefaults) as T;
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, /href|url|image|phone|date|endsAt/i.test(k) ? x : localizeDefaults(x)])) as T;
  return v;
}

/** Write one language into a field value, converting legacy strings into the main language slot. */
export function setLocal(prev: unknown, lang: SiteLang, main: SiteLang, next: string): string | LocalText {
  if (isLocal(prev)) return { ...prev, [lang]: next };
  if (lang === main) return next;
  const base = typeof prev === "string" && prev ? { [main]: prev } : {};
  return { ...base, [lang]: next };
}
export const readLocal = (v: unknown, lang: SiteLang, main: SiteLang) => (isLocal(v) ? v[lang] ?? "" : lang === main && typeof v === "string" ? v : "");

export const SOCIALS = ["instagram", "facebook", "tiktok", "youtube", "telegram", "whatsapp", "x", "website", "email"] as const;
export type SocialKind = (typeof SOCIALS)[number];
export type Socials = Partial<Record<SocialKind, string>>;

/** Accept @handles, bare numbers or full links and return a safe URL (or null). */
export function socialUrl(kind: SocialKind, raw?: string | null): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  if (kind === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : null;
  if (kind === "whatsapp") { try { return `https://wa.me/${normalizeWhatsApp(v).slice(1)}`; } catch { return null; } }
  if (/^https?:\/\//i.test(v)) return v;
  const h = v.replace(/^@/, "").replace(/[^\w.\-]/g, "");
  if (!h) return null;
  const base: Record<Exclude<SocialKind, "email" | "whatsapp">, string> = {
    instagram: "https://instagram.com/", facebook: "https://facebook.com/", tiktok: "https://tiktok.com/@", youtube: "https://youtube.com/@",
    telegram: "https://t.me/", x: "https://x.com/", website: "https://",
  };
  return base[kind] + h;
}

export interface SiteSettings { default_lang: SiteLang; languages: SiteLang[]; socials: Socials; floating: "none" | "whatsapp" | "call" }
export function readSettings(theme: unknown): SiteSettings {
  const t = (theme && typeof theme === "object" ? theme : {}) as Record<string, any>;
  const def: SiteLang = SITE_LANGS.includes(t.default_lang) ? t.default_lang : "en";
  const langs = Array.isArray(t.languages) ? (t.languages.filter((l: string) => (SITE_LANGS as string[]).includes(l)) as SiteLang[]) : [];
  return { default_lang: def, languages: langs.length ? Array.from(new Set([def, ...langs])) : [...SITE_LANGS], socials: (t.socials ?? {}) as Socials, floating: ["whatsapp", "call"].includes(t.floating) ? t.floating : "none" };
}
