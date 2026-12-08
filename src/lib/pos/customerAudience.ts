export type PosCustomerAudience = "pool" | "general";

export function customerBelongsToAudience(
  customerId: string,
  openCustomerIds: readonly string[],
  audience: PosCustomerAudience,
) {
  const isInPool = openCustomerIds.includes(customerId);
  return audience === "pool" ? isInPool : !isInPool;
}

export function filterCustomersByAudience<T extends { id: string }>(
  customers: readonly T[],
  openCustomerIds: readonly string[],
  audience: PosCustomerAudience,
) {
  const openIds = new Set(openCustomerIds);
  return customers.filter((customer) =>
    audience === "pool" ? openIds.has(customer.id) : !openIds.has(customer.id),
  );
}
