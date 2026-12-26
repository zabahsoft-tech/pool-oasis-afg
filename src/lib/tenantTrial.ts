/** Display saved trial history without changing subscription access or inventing dates. */
export function tenantTrial(endsAt: string | null | undefined, now = Date.now()) {
  const end = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(end)) return { status: "none" as const, daysLeft: 0, endsAt: null };
  const remaining = end - now;
  return {
    status: remaining > 0 ? "active" as const : "expired" as const,
    daysLeft: Math.max(0, Math.ceil(remaining / 86_400_000)),
    endsAt: endsAt!,
  };
}