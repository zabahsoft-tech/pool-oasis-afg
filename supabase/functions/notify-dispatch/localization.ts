export type NotificationLanguage = "en" | "fa" | "ps";

export interface NotificationRecord {
  kind?: string | null;
  title?: string | null;
  body?: string | null;
}

const copy = {
  en: {
    open: "Open",
    lowStockTitle: "Low stock: {{name}}",
    lowStockBody: "Only {{count}} left in stock.",
    shiftVarianceTitle: "Cash variance on closed shift",
    shiftVarianceBody: "A variance of {{amount}} was detected when closing the shift.",
    membershipExpiringTitle: "Membership expiring soon",
    membershipBody: "{{name}} · {{details}}",
    membershipExpiresOn: "expires on {{date}}",
    membershipEntriesLeft: "{{count}} entries left",
    saleCompletedTitle: "New sale completed",
    saleCompletedBody: "Sale total: {{amount}}",
    cashboxClosedTitle: "Shift closed",
    cashboxClosedBody: "Expected: {{expected}} · Counted: {{counted}} · Variance: {{variance}}",
    supportReplyTitle: "New support reply",
    dailySummaryTitle: "Daily summary",
  },
  fa: {
    open: "باز کردن",
    lowStockTitle: "موجودی کم: {{name}}",
    lowStockBody: "فقط {{count}} عدد در موجودی باقی مانده است.",
    shiftVarianceTitle: "اختلاف صندوق در شیفت بسته‌شده",
    shiftVarianceBody: "هنگام بستن شیفت اختلاف {{amount}} ثبت شد.",
    membershipExpiringTitle: "عضویت به‌زودی به پایان می‌رسد",
    membershipBody: "{{name}} · {{details}}",
    membershipExpiresOn: "تاریخ انقضا {{date}}",
    membershipEntriesLeft: "{{count}} ورود باقی مانده",
    saleCompletedTitle: "فروش جدید انجام شد",
    saleCompletedBody: "مبلغ فروش: {{amount}}",
    cashboxClosedTitle: "شیفت بسته شد",
    cashboxClosedBody: "مبلغ مورد انتظار: {{expected}} · مبلغ شمرده‌شده: {{counted}} · اختلاف: {{variance}}",
    supportReplyTitle: "پاسخ جدید پشتیبانی",
    dailySummaryTitle: "خلاصه روزانه",
  },
  ps: {
    open: "پرانیستل",
    lowStockTitle: "لږ ذخیره: {{name}}",
    lowStockBody: "په ذخیره کې یوازې {{count}} پاتې دي.",
    shiftVarianceTitle: "د تړل شوي شفټ د صندوق توپیر",
    shiftVarianceBody: "د شفټ په تړلو کې {{amount}} توپیر ثبت شو.",
    membershipExpiringTitle: "غړیتوب ژر پای ته رسي",
    membershipBody: "{{name}} · {{details}}",
    membershipExpiresOn: "د پای نېټه {{date}}",
    membershipEntriesLeft: "{{count}} ننوتنې پاتې دي",
    saleCompletedTitle: "نوی خرڅلاو بشپړ شو",
    saleCompletedBody: "د خرڅلاو ټوله بیه: {{amount}}",
    cashboxClosedTitle: "شفټ وتړل شو",
    cashboxClosedBody: "تمه لرل شوی: {{expected}} · شمېرل شوی: {{counted}} · توپیر: {{variance}}",
    supportReplyTitle: "د ملاتړ نوی ځواب",
    dailySummaryTitle: "ورځنی لنډیز",
  },
} as const;

export function normalizeLanguage(value: unknown): NotificationLanguage {
  const language = String(value ?? "").toLowerCase();
  if (language.startsWith("fa")) return "fa";
  if (language.startsWith("ps")) return "ps";
  return "en";
}

export function localizeTelegramNotification(notification: NotificationRecord, language: NotificationLanguage) {
  const t = copy[language];
  const fill = (template: string, values: Record<string, string>) =>
    Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{{${key}}}`, value), template);
  const kind = notification.kind ?? "";
  const title = notification.title ?? "";
  const body = notification.body ?? "";

  if (kind === "low_stock") {
    return {
      title: fill(t.lowStockTitle, { name: title.replace(/^Low stock:\s*/i, "") || title }),
      body: fill(t.lowStockBody, { count: body.match(/Only\s+(-?[\d.]+)\s+left in stock/i)?.[1] ?? body }),
    };
  }
  if (kind === "shift_variance") {
    return {
      title: t.shiftVarianceTitle,
      body: fill(t.shiftVarianceBody, { amount: body.match(/Variance of\s+(-?[\d.]+)/i)?.[1] ?? body }),
    };
  }
  if (kind === "membership_expiring") {
    const match = body.match(/^(.*?)(?: expires on (\d{4}-\d{2}-\d{2}))?(?: \((-?\d+) entries left\))?$/i);
    if (!match) return { title: t.membershipExpiringTitle, body };
    const [, name, date, entries] = match;
    const details = [
      date ? fill(t.membershipExpiresOn, { date }) : "",
      entries != null ? fill(t.membershipEntriesLeft, { count: entries }) : "",
    ].filter(Boolean).join(" · ");
    return {
      title: t.membershipExpiringTitle,
      body: details ? fill(t.membershipBody, { name, details }) : name,
    };
  }
  if (kind === "sale_completed") {
    return {
      title: t.saleCompletedTitle,
      body: fill(t.saleCompletedBody, { amount: body.match(/Sale total:\s*(-?[\d.]+)/i)?.[1] ?? body }),
    };
  }
  if (kind === "cashbox_closed") {
    const match = body.match(/Expected:\s*(-?[\d.]+)\s*\/\s*Counted:\s*(-?[\d.]+)\s*\/\s*Variance:\s*(-?[\d.]+)/i);
    if (!match) return { title: t.cashboxClosedTitle, body };
    return {
      title: t.cashboxClosedTitle,
      body: fill(t.cashboxClosedBody, { expected: match[1], counted: match[2], variance: match[3] }),
    };
  }
  if (kind === "support_message") return { title: t.supportReplyTitle, body };
  if (kind === "daily_summary" && title.toLowerCase() === "daily summary") {
    return { title: t.dailySummaryTitle, body };
  }
  return { title, body };
}
