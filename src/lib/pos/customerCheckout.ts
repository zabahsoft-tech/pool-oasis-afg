import type { PosCustomerAudience } from "./customerAudience";

export type PosPaymentMethod = "cash" | "card" | "other";

export type PosCustomerRuleInput = {
  customerId: string;
  paymentMethod: PosPaymentMethod;
  hasMembershipLine: boolean;
  salesMode?: PosCustomerAudience;
  hasOpenVisit?: boolean;
};

/** Mirrors create_pos_sale and keeps the two POS audiences from crossing over. */
export function posCustomerRuleError({ customerId, paymentMethod, hasMembershipLine, salesMode, hasOpenVisit }: PosCustomerRuleInput) {
  if (salesMode === "pool" && !customerId) return "poolCustomerRequired";
  if (salesMode === "pool" && hasOpenVisit === false) return "customerNotInPool";
  if (salesMode === "general" && customerId && hasOpenVisit) return "customerInPool";
  if (!customerId && hasMembershipLine) return "membershipNeedsCustomer";
  if (!customerId && paymentMethod !== "cash") return "walkInCashOnly";
  return null;
}
