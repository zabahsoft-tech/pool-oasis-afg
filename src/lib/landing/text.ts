import type { Lang, LocalizedText } from "./types";

export function pickText(value: LocalizedText | string | undefined, lang: string): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  const l = (lang || "en").slice(0, 2) as Lang;
  return value[l] || value.en || value.fa || value.ps || "";
}
