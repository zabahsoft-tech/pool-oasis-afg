import { parsePhoneNumberFromString } from "npm:libphonenumber-js@1.13.18/max";
import { z } from "npm:zod@3.23.8";

export const phoneSchema = z.string().transform((value, ctx) => {
  const text = value.trim().replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) - (digit >= "۰" ? 0x06f0 : 0x0660)));
  if (!text) return "";
  if (text.length <= 40 && /^\+?[\d\s().-]+$/.test(text)) {
    const number = parsePhoneNumberFromString(text.startsWith("00") ? `+${text.slice(2)}` : text, { defaultCountry: "AF", extract: false });
    if (number?.isValid() && !number.ext) return number.number;
  }
  ctx.addIssue({ code: z.ZodIssueCode.custom, message: "invalid_phone" });
  return z.NEVER;
});