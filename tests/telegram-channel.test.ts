import { describe, expect, it } from "vitest";
import { telegramChannelUrl, telegramHandle } from "../src/lib/websiteContact";
import { withDefaults } from "../src/lib/landing/defaults";
import { telegramChannelTranslations as tr } from "../src/i18n/telegramChannelTranslations";

describe("Telegram channel link", () => {
  it("accepts the ways an admin can type a channel and stores one clean link", () => {
    for (const v of ["https://t.me/zpool_af", "t.me/zpool_af", "@zpool_af", "http://telegram.me/zpool_af/", " https://t.me/zpool_af?utm=1 "])
      expect(telegramChannelUrl(v)).toBe("https://t.me/zpool_af");
    expect(telegramChannelUrl("https://t.me/+AbCdEf123456")).toBe("https://t.me/+AbCdEf123456");
    expect(telegramHandle("https://t.me/zpool_af")).toBe("@zpool_af");
    expect(telegramHandle("https://t.me/+AbCdEf123456")).toBeNull();
  });
  it("never produces a QR code for anything that is not Telegram", () => {
    for (const v of ["", "   ", "javascript:alert(1)", "https://evil.example/t.me/zpool", "https://t.me.evil.example/zpool", "https://user:pw@t.me/zpool_af", "https://t.me/", "https://t.me/a/b/c", "tg://resolve?domain=x", "x".repeat(400)])
      expect(telegramChannelUrl(v)).toBeNull();
    expect(telegramChannelUrl(null)).toBeNull();
  });
  it("older saved website content gets an empty, hidden Telegram section", () => {
    const c = withDefaults({ hero: { title: { en: "x", fa: "x", ps: "x" } } });
    expect(c.telegram.url).toBe("");
    expect(telegramChannelUrl(c.telegram.url)).toBeNull();
  });
  it("has every label in English, Dari and Pashto", () => {
    const keys = Object.keys(tr.en).sort();
    for (const lang of ["fa-AF", "ps"] as const) {
      expect(Object.keys(tr[lang]).sort()).toEqual(keys);
      for (const k of keys) expect((tr[lang] as Record<string, string>)[k].trim()).not.toBe("");
    }
  });
});
