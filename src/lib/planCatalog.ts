/** Free is an internal fallback, not an offered subscription. */
export function isPaidCatalogPlan(plan: { code: string }) {
  return plan.code !== "free";
}

export function isOfferedPlan(plan: { code: string; archived_at?: string | null }) {
  return isPaidCatalogPlan(plan) && !plan.archived_at;
}