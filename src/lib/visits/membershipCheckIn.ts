export function selectedVisitMembership(membershipId: string | null | undefined, useMembership: boolean) {
  return useMembership ? membershipId ?? null : null;
}

export function entriesRemainingAfterCurrentVisit(entriesTotal: number | null | undefined, includeCurrentVisit: boolean) {
  if (entriesTotal == null) return null;
  return Math.max(0, entriesTotal - (includeCurrentVisit ? 1 : 0));
}
