import { describe, expect, test } from "bun:test";
import { isValidPhone, normalizePhone, normalizePhoneFields, normalizePhoneContent, normalizeWhatsApp, phoneSchema } from "../src/lib/phone";

describe("platform phone validation", () => {
  test("Afghan local and international numbers normalize consistently", () => {
    for (const value of ["0701234567", "070 123 4567", "+93 70 123 4567", "0093701234567", "701234567"]) {
      expect(normalizePhone(value)).toBe("+93701234567");
    }
  });
  test("Dari and Arabic digits are accepted", () => {
    expect(normalizePhone("۰۷۰۱۲۳۴۵۶۷")).toBe("+93701234567");
    expect(normalizePhone("٠٧٠١٢٣٤٥٦٧")).toBe("+93701234567");
  });
  test("international mobile and landline numbers retain their country", () => {
    expect(normalizePhone("+44 20 7946 0018")).toBe("+442079460018");
    expect(normalizePhone("+1 (202) 555-0123")).toBe("+12025550123");
    expect(normalizePhone("020 234 5678")).toBe("+93202345678");
  });
  test("short, long, impossible, letters, extensions and injection input are rejected", () => {
    for (const value of ["123", "070123456", "07012345678", "0000000000", "0801234567", "+999123456789", "call 0701234567", "0701234567 ext 2", "0701234567;DROP TABLE", "7".repeat(41)]) {
      expect(isValidPhone(value)).toBe(false);
      expect(() => normalizePhone(value)).toThrow("invalid_phone");
    }
  });
  test("optional blank contacts remain optional", () => {
    expect(normalizePhone("  ")).toBe("");
    expect(isValidPhone(null)).toBe(true);
    expect(phoneSchema.safeParse(123).success).toBe(false);
  });
  test("both primary and emergency fields validate before a write", () => {
    expect(normalizePhoneFields({ phone: "0701234567", emergency_contact_phone: "۰۷۰۱۲۳۴۵۶۷", full_name: "Customer" })).toEqual({ phone: "+93701234567", emergency_contact_phone: "+93701234567", full_name: "Customer" });
    expect(() => normalizePhoneFields({ phone: "0701234567", emergency_contact_phone: "bad" })).toThrow("invalid_phone");
  });
  test("website contact and WhatsApp links require valid numbers", () => {
    expect(normalizeWhatsApp("https://wa.me/93701234567")).toBe("+93701234567");
    expect(normalizePhoneContent({ socials: { whatsapp: "0701234567" }, draft: [{ props: { phone: "۰۷۰۱۲۳۴۵۶۷" } }] })).toEqual({ socials: { whatsapp: "+93701234567" }, draft: [{ props: { phone: "+93701234567" } }] });
    expect(() => normalizeWhatsApp("https://example.com/93701234567")).toThrow("invalid_phone");
    expect(() => normalizePhoneContent({ props: { phone: "abc" } })).toThrow("invalid_phone");
  });
  test("pasted numbers with invisible direction marks or a trailing plus are accepted", () => {
    for (const value of ["+93764741155", "\u202a+93764741155\u202c", "\u200e+93764741155", "+93764741155\u200f", "\uff0b93764741155", "+93\u00a0764741155", "93764741155+"]) {
      expect(normalizePhone(value)).toBe("+93764741155");
    }
  });
});