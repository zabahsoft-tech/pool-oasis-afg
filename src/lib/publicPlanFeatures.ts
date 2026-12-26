export const PUBLIC_FEATURE_KEYS = [
  "pos", "keys_management", "lockers", "sessions", "accounting", "multi_staff",
  "insights", "attendance_forecast", "customer_portal", "announcements", "notifications",
  "cohort_retention", "audit_export",
] as const;

/** Only advertise features explicitly enabled in saved plan data. */
export function publicPlanFeatures(features: unknown): { key: string; label?: string }[] {
  if (Array.isArray(features)) return features.filter((f): f is string => typeof f === "string" && !!f.trim()).map((label, i) => ({ key: String(i), label }));
  if (!features || typeof features !== "object") return [];
  return PUBLIC_FEATURE_KEYS.filter((key) => (features as Record<string, unknown>)[key] === true).map((key) => ({ key }));
}