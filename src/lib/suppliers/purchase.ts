export type PurchaseLine = { product_id: string; qty: string; unit_cost: string };

const cents = (n: number) => Math.round(n * 100);

/** Line total rounded to cents, as the server stores it. */
export function lineTotal(l: { qty: number | string; unit_cost: number | string }) {
  const q = Number(l.qty), c = Number(l.unit_cost);
  return Number.isFinite(q) && Number.isFinite(c) ? cents(q * c) / 100 : 0;
}

export function purchaseTotal(lines: PurchaseLine[]) {
  return lines.reduce((s, l) => s + cents(lineTotal(l)), 0) / 100;
}

/** Remaining to pay a supplier = all purchases − all payments. */
export function supplierDue(total: number, paid: number) {
  return (cents(total) - cents(paid)) / 100;
}

/** Returns an error key, or null when the purchase can be saved. */
export function purchaseError(lines: PurchaseLine[], paid: number) {
  if (!lines.length) return 'noItems';
  for (const l of lines) {
    if (!l.product_id) return 'pickProduct';
    if (!(Number(l.qty) > 0)) return 'badQty';
    if (!(Number(l.unit_cost) >= 0) || l.unit_cost === '') return 'badCost';
  }
  if (new Set(lines.map(l => l.product_id)).size !== lines.length) return 'duplicateProduct';
  if (!(paid >= 0) || cents(paid) > cents(purchaseTotal(lines))) return 'overpay';
  return null;
}

export function paymentError(amount: number, due: number) {
  if (!(amount > 0)) return 'badAmount';
  if (cents(amount) > cents(due)) return 'overpay';
  return null;
}

export function supplierErrorKey(e: unknown) {
  const m = e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  return ['supplier_overpay', 'supplier_no_items', 'supplier_invalid', 'supplier_not_found', 'product_not_found', 'plan_expired_read_only', 'not_authorized'].find(k => m.includes(k)) ?? 'failed';
}
