export type CustomerDeletionCounts = {
  completedSales: number;
  usableMemberships: number;
  openVisits: number;
  activeLockers: number;
};

export function customerDeletionBlockers(counts: CustomerDeletionCounts) {
  const blockers: string[] = [];
  if (counts.completedSales > 0) blockers.push("customer_has_completed_payments");
  if (counts.usableMemberships > 0) blockers.push("customer_has_active_packages");
  if (counts.openVisits > 0) blockers.push("customer_has_open_visit");
  if (counts.activeLockers > 0) blockers.push("customer_has_active_locker");
  return blockers;
}
