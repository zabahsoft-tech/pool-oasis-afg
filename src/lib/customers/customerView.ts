export type CustomerView = "active" | "archived" | "all";

export function customerMatchesView(
  customer: { archived_at?: string | null },
  view: CustomerView,
) {
  if (view === "all") return true;
  const archived = Boolean(customer.archived_at);
  return view === "archived" ? archived : !archived;
}
