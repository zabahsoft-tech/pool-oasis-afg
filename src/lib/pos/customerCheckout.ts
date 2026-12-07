export type PosPaymentMethod = "cash" | "card" | "other";

export type PosCustomerRuleInput = {
  customerId: string;
  paymentMethod: PosPaymentMethod;
  hasMembershipLine: boolean;
};

/** Mirrors create_pos_sale: walk-ins are cash-only and cannot buy memberships. */
export function posCustomerRuleError({ customerId, paymentMethod, hasMembershipLine }: PosCustomerRuleInput) {
  if (!customerId && hasMembershipLine) return "membershipNeedsCustomer";
  if (!customerId && paymentMethod !== "cash") return "walkInCashOnly";
  return null;
}
