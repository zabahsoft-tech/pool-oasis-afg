import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { z } from "zod";

/** Afghan national numbers or explicit international numbers; never strip letters. */
export function normalizePhone(value: string): string {
  const text = value.trim().replace(/[۰-۹٠-٩]/g, (digit) =>
    String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)),
  );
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

/** Validate before writes, including screens with Save buttons outside forms. */
export function normalizePhoneFields<T extends Record<string, unknown>>(fields: T): T {
  const result = { ...fields };
  for (const key of Object.keys(result)) {
    if (/(^|_)phone$|^whatsapp$/.test(key) && typeof result[key] === "string") {
      (result as Record<string, unknown>)[key] = normalizePhone(result[key] as string);
    }
  }
  return result;
}