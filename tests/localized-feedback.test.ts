import { beforeEach, describe, expect, it } from "vitest";
import i18n from "../src/i18n";
import { feedbackTranslations } from "../src/i18n/feedbackTranslations";
import { localizedError } from "../src/lib/feedback";
import { localizedNotification } from "../src/lib/notificationText";
import { localizeTelegramNotification, normalizeLanguage } from "../supabase/functions/notify-dispatch/localization";

const languages = [
  { i18n: "en", messages: feedbackTranslations.en.feedback },
  { i18n: "fa-AF", messages: feedbackTranslations.fa.feedback },
  { i18n: "ps", messages: feedbackTranslations.ps.feedback },
] as const;

describe("localized notifications and feedback", () => {
  beforeEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("provides the same translated notification and error keys in every language", () => {
    const shape = (value: unknown): unknown => Array.isArray(value)
      ? value.map(shape)
      : value && typeof value === "object"
        ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)]))
        : "text";

    expect(shape(feedbackTranslations.fa.feedback)).toEqual(shape(feedbackTranslations.en.feedback));
    expect(shape(feedbackTranslations.ps.feedback)).toEqual(shape(feedbackTranslations.en.feedback));
  });

  it.each(languages)("translates backend permission errors in $i18n", async ({ i18n: language, messages }) => {
    await i18n.changeLanguage(language);
    expect(localizedError(new Error("not_authorized"))).toBe(messages.errors.not_authorized);
    expect(localizedError("plan_expired_read_only")).toBe(messages.errors.plan_expired_read_only);
  });

  it.each(languages)("translates authentication provider messages in $i18n", async ({ i18n: language, messages }) => {
    await i18n.changeLanguage(language);
    expect(localizedError("Invalid login credentials")).toBe(messages.errors.invalidLogin);
    expect(localizedError("Password is known to be weak and easy to guess, please choose a different one."))
      .toBe(messages.errors.weakPassword);
    expect(localizedError("Failed to fetch")).toBe(messages.errors.network);
  });

  it("does not show unknown English backend details in Dari or Pashto", async () => {
    for (const { i18n: language, messages } of languages.slice(1)) {
      await i18n.changeLanguage(language);
      expect(localizedError("Unexpected internal provider detail")).toBe(messages.genericError);
    }
  });

  it("passes through existing Dari and Pashto translations", async () => {
    await i18n.changeLanguage("fa-AF");
    expect(localizedError("ذخیره شد")).toBe("ذخیره شد");
    await i18n.changeLanguage("ps");
    expect(localizedError("خبرتیاوې ونه ساتل شوې")).toBe("خبرتیاوې ونه ساتل شوې");
  });

  it.each(languages.slice(1))("localizes stored low-stock and sale notifications in $i18n", async ({ i18n: language, messages }) => {
    await i18n.changeLanguage(language);
    expect(localizedNotification({
      kind: "low_stock",
      title: "Low stock: Swimming goggles",
      body: "Only 4 left in stock.",
    })).toEqual({
      title: messages.notifications.lowStockTitle.replace("{{name}}", "Swimming goggles"),
      body: messages.notifications.lowStockBody.replace("{{count}}", "4"),
    });
    expect(localizedNotification({
      kind: "sale_completed",
      title: "New sale completed",
      body: "Sale total: 1250",
    }).body).toBe(messages.notifications.saleCompletedBody.replace("{{amount}}", "1250"));
  });

  it.each(languages.slice(1))("localizes shift and membership notification details in $i18n", async ({ i18n: language, messages }) => {
    await i18n.changeLanguage(language);
    const shift = localizedNotification({
      kind: "cashbox_closed",
      title: "Shift closed",
      body: "Expected: 1000 / Counted: 950 / Variance: -50",
    });
    expect(shift.body).toContain("1000");
    expect(shift.body).toContain("950");
    expect(shift.body).toContain("-50");
    expect(shift.title).toBe(messages.notifications.cashboxClosedTitle);

    const membership = localizedNotification({
      kind: "membership_expiring",
      title: "Membership expiring soon",
      body: "Ahmad expires on 2026-12-10 (2 entries left)",
    });
    expect(membership.body).toContain("Ahmad");
    expect(membership.body).toContain("2026-12-10");
    expect(membership.body).toContain("2");
    expect(membership.title).toBe(messages.notifications.membershipExpiringTitle);
  });

  it("uses each Telegram recipient's preferred language", async () => {
    expect(normalizeLanguage("fa-AF")).toBe("fa");
    expect(normalizeLanguage("ps")).toBe("ps");
    expect(normalizeLanguage(null)).toBe("en");
    const notification = {
      kind: "low_stock",
      title: "Low stock: Goggles",
      body: "Only 3 left in stock.",
    };
    await i18n.changeLanguage("fa-AF");
    expect(localizeTelegramNotification(notification, "fa")).toEqual(
      localizedNotification(notification),
    );
    expect(localizeTelegramNotification(notification, "ps").title).toBe("لږ ذخیره: Goggles");
  });

  it("preserves user-authored announcement and support content", async () => {
    await i18n.changeLanguage("fa-AF");
    expect(localizedNotification({
      kind: "announcement",
      title: "Pool maintenance",
      body: "We reopen tomorrow.",
    })).toEqual({ title: "Pool maintenance", body: "We reopen tomorrow." });
    expect(localizedNotification({
      kind: "support_message",
      title: "New support reply",
      body: "Your custom reply stays unchanged.",
    }).body).toBe("Your custom reply stays unchanged.");
  });
});
