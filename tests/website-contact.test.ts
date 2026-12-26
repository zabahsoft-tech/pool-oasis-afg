import { describe, expect, it } from "vitest";
import { contactSchema, safeSocialUrl, validateContactSettings } from "../src/lib/websiteContact";
describe("website contact validation", () => {
  const valid = { name: "Pool owner", email: "owner@example.com", phone: "+93764741155", message: "Please show me the platform", trap: "" };
  it("accepts a real contact message and optional phone", () => { expect(contactSchema.safeParse(valid).success).toBe(true); expect(contactSchema.safeParse({ ...valid, phone: "" }).success).toBe(true); });
  it("rejects missing names, invalid emails, phones and oversized messages", () => { for (const change of [{ name: " " }, { email: "invalid" }, { phone: "abc" }, { message: "x".repeat(3001) }]) expect(contactSchema.safeParse({ ...valid, ...change }).success).toBe(false); });
  it("only renders safe web social URLs and validates settings", () => { expect(safeSocialUrl("javascript:alert(1)")).toBeNull(); expect(safeSocialUrl("https://facebook.com/zpool")).toBeTruthy(); expect(validateContactSettings({ email: "", mapUrl: "", social: [{ platform: "Facebook", href: "javascript:alert(1)" }] })).toBe(false); });
});