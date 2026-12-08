import { accountDiscountError } from "./account";

export type EntrancePaymentMethod = "cash" | "card" | "other";

export function entrancePaymentError(
  payAtEntrance: boolean,
  totalFee: number,
  discount: number,
  paymentMethod: EntrancePaymentMethod,
) {
  if (!payAtEntrance || totalFee <= 0) return discount === 0 ? null : "discount";
  if (accountDiscountError(discount, totalFee)) return "discount";
  if (!["cash", "card", "other"].includes(paymentMethod)) return "method";
  return null;
}

export function entranceAmountToPay(totalFee: number, discount: number) {
  return accountDiscountError(discount, totalFee) ? totalFee : totalFee - discount;
}
