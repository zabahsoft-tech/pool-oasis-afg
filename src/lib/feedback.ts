import i18n from "@/i18n";
import { toast } from "sonner";

const ERROR_NAMESPACES = [
  "sessions.errors",
  "shifts.errors",
  "rentals.errors",
  "entranceFlow.errors",
  "hr.errors",
  "feedback.errors",
  "superAdmin.users.errors",
  "pos.errors",
  "pos.correction.errors",
  "paymentsPage.errors",
  "packages.errors",
  "lockers.errors",
  "billing.errors",
  "customers.archive.errors",
  "customers.delete.errors",
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

export function getErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message;
  if (!isRecord(error)) return error == null ? "" : String(error);
  for (const key of ["message", "error", "code"] as const) {
    const value = error[key];
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

const MESSAGE_RULES: Array<[RegExp, string]> = [
  [/invalid_phone/, "phoneValidation.invalid"],
  [/membership_already_active/, "memberships.oneActiveOnly"],
  [/invalid_discount/, "memberships.invalidDiscount"],
  [/^invalid login credentials$/i, "feedback.errors.invalidLogin"],
  [/^email not confirmed$/i, "feedback.errors.emailNotConfirmed"],
  [/user already registered|already been registered/i, "feedback.errors.userAlreadyRegistered"],
  [/password is known to be weak|password.*easy to guess|weak password/i, "feedback.errors.weakPassword"],
  [/password should be at least|password.*at least \d+ characters/i, "feedback.errors.passwordTooShort"],
  [/new password should be different/i, "feedback.errors.samePassword"],
  [/over email send rate limit|too many requests|rate limit/i, "feedback.errors.rateLimited"],
  [/invalid refresh token|refresh token not found|session.*expired/i, "feedback.errors.sessionExpired"],
  [/failed to fetch|networkerror|network request failed|fetch failed|connection.*lost/i, "feedback.errors.network"],
  [/duplicate key value violates unique constraint/i, "feedback.errors.duplicate"],
  [/row-level security policy|permission denied for/i, "feedback.errors.rowSecurity"],
  [/^save failed$/i, "feedback.saveFailed"],
  [/^request_failed$/i, "feedback.requestFailed"],
  [/^error$/i, "feedback.genericError"],
];

function translatedKey(key: string): string | null {
  return i18n.exists(key) ? i18n.t(key) : null;
}

/** Localize backend codes and known provider messages without exposing raw English in RTL locales. */
export function localizedError(error: unknown): string {
  const message = getErrorMessage(error).trim();
  if (!message) return i18n.t("feedback.genericError");

  for (const [pattern, key] of MESSAGE_RULES) {
    if (pattern.test(message)) return i18n.t(key);
  }

  const code = message.replace(/^feature_locked:\s*.*$/, "feature_locked");
  for (const namespace of ERROR_NAMESPACES) {
    const translated = translatedKey(`${namespace}.${code}`);
    if (translated) return translated;
  }
  const walletError = translatedKey(`wallet.err_${code}`);
  if (walletError) return walletError;

  if (i18n.language === "en") return message;

  // Messages already returned by the app's translation function must pass through unchanged.
  if (/[\u0600-\u06ff]/.test(message)) return message;
  return i18n.t("feedback.genericError");
}

/** Install one shared error-toast adapter so every existing and future caller is localized. */
export function installToastLocalization() {
  const originalError = toast.error;
  toast.error = ((message: unknown, ...args: unknown[]) => {
    const localized = typeof message === "string" ? localizedError(message) : message;
    return (originalError as (...input: unknown[]) => unknown)(localized, ...args);
  }) as typeof toast.error;
}
