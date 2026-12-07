import i18n from "@/i18n";

export interface SystemNotificationText {
  kind?: string | null;
  title?: string | null;
  body?: string | null;
}

/** Translate system-generated text while preserving user-authored announcements and support replies. */
export function localizedNotification(notification: SystemNotificationText) {
  const kind = notification.kind ?? "";
  const title = notification.title ?? "";
  const body = notification.body ?? "";
  const t = (key: string, values?: Record<string, string | number>) =>
    i18n.t(`feedback.notifications.${key}`, values);

  if (kind === "low_stock") {
    const name = title.replace(/^Low stock:\s*/i, "") || title;
    const count = body.match(/Only\s+(-?[\d.]+)\s+left in stock/i)?.[1] ?? body;
    return {
      title: t("lowStockTitle", { name }),
      body: t("lowStockBody", { count }),
    };
  }

  if (kind === "shift_variance") {
    const amount = body.match(/Variance of\s+(-?[\d.]+)/i)?.[1] ?? body;
    return {
      title: t("shiftVarianceTitle"),
      body: t("shiftVarianceBody", { amount }),
    };
  }

  if (kind === "membership_expiring") {
    const match = body.match(/^(.*?)(?: expires on (\d{4}-\d{2}-\d{2}))?(?: \((-?\d+) entries left\))?$/i);
    if (!match) return { title: t("membershipExpiringTitle"), body };
    const [, name, date, entries] = match;
    const details = [
      date ? t("membershipExpiresOn", { date }) : "",
      entries != null ? t("membershipEntriesLeft", { count: entries }) : "",
    ].filter(Boolean).join(" · ");
    return {
      title: t("membershipExpiringTitle"),
      body: details ? t("membershipBody", { name, details }) : name,
    };
  }

  if (kind === "sale_completed") {
    const amount = body.match(/Sale total:\s*(-?[\d.]+)/i)?.[1] ?? body;
    return {
      title: t("saleCompletedTitle"),
      body: t("saleCompletedBody", { amount }),
    };
  }

  if (kind === "cashbox_closed") {
    const match = body.match(/Expected:\s*(-?[\d.]+)\s*\/\s*Counted:\s*(-?[\d.]+)\s*\/\s*Variance:\s*(-?[\d.]+)/i);
    if (!match) return { title: t("cashboxClosedTitle"), body };
    return {
      title: t("cashboxClosedTitle"),
      body: t("cashboxClosedBody", { expected: match[1], counted: match[2], variance: match[3] }),
    };
  }

  if (kind === "support_message") {
    return { title: t("supportReplyTitle"), body };
  }

  if (kind === "daily_summary" && title.toLowerCase() === "daily summary") {
    return { title: t("dailySummaryTitle"), body };
  }

  return { title, body };
}
