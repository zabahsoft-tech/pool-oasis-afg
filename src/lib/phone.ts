import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { z } from "zod";

/** Removes invisible direction marks that come with pasted or right-to-left typed numbers; a trailing "+" is moved to the front. */
export function cleanPhoneText(value: string): string {
  const text = value.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u061c]/g, "").replace(/\u00a0|\u202f/g, " ").replace(/\uff0b/g, "+").trim()
    .replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)));
  return /^[\d\s().-]+\+$/.test(text) ? `+${text.slice(0, -1).trim()}` : text;
}

/** Afghan national numbers or explicit international numbers; never strip letters. */
export function normalizePhone(value: string): string {
  const text = cleanPhoneText(value);
  if (!text) return "";
  if (text.length > 40 || !/^\+?[\d\s().-]+$/.test(text)) throw new Error("invalid_phone");
  const number = parsePhoneNumberFromString(text.startsWith("00") ? `+${text.slice(2)}` : text, { defaultCountry: "AF", extract: false });
  if (!number?.isValid() || number.ext) throw new Error("invalid_phone");
  return number.number;
}

export const phoneSchema = z.string().transform((value, ctx) => {
  try { return normalizePhone(value); }
  catch { ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid_phone" }); return z.NEVER; }
});

export function isValidPhone(value: string | null | undefined): boolean {
  return phoneSchema.safeParse(value ?? "").success;
}

export function normalizeWhatsApp(value: string): string {
  if (!/^https?:\/\//i.test(value.trim())) return normalizePhone(value);
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("invalid_phone"); }
  const phone = url.hostname === "wa.me" ? url.pathname.slice(1)
    : ["api.whatsapp.com", "web.whatsapp.com"].includes(url.hostname) ? url.searchParams.get("phone") : null;
  if (!phone || !/^\d+$/.test(phone)) throw new Error("invalid_phone");
  return normalizePhone(`+${phone}`);
}

/** Phone-bearing CMS fields stay nonlocalized and are validated before save/publish. */
export function normalizePhoneContent<T>(value: T): T {
  if (Array.isArray(value)) return value.map(normalizePhoneContent) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, field]) => [key,
      typeof field === "string" && /(^|_)phone$|^whatsapp$/.test(key)
        ? key === "whatsapp" ? normalizeWhatsApp(field) : normalizePhone(field)
        : normalizePhoneContent(field),
    ])) as T;
  }
  return value;
}

/** Validate before writes, including screens with Save buttons outside forms. */
export function normalizePhoneFields<T extends object>(fields: T): T {
  const result = { ...fields };
  const values = result as Record<string, unknown>;
  for (const key of Object.keys(result)) {
    if (/(^|_)phone$|^whatsapp$/.test(key) && typeof values[key] === "string") {
      values[key] = key === "whatsapp" ? normalizeWhatsApp(values[key]) : normalizePhone(values[key]);
    }
  }
  return result;
}