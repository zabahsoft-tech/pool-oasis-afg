/** Payment summary for a single visit, derived from its tab charges and the customer's sales during the visit. */
export interface VisitChargeLite { visit_id: string; line_total: number; settled_sale_id: string | null }
export interface SaleLite { id: string; customer_id: string | null; created_at: string; total: number; status: string }
export interface VisitLite { id: string; customer_id: string; entry_time: string; exit_time: string | null; payment_due: boolean }

const MARGIN_MS = 5 * 60 * 1000;

export function visitSales(v: VisitLite, charges: VisitChargeLite[], sales: SaleLite[], now = Date.now()): SaleLite[] {
  const linked = new Set(charges.filter((c) => c.visit_id === v.id && c.settled_sale_id).map((c) => c.settled_sale_id as string));
  const start = new Date(v.entry_time).getTime() - MARGIN_MS;
  const end = (v.exit_time ? new Date(v.exit_time).getTime() : now) + MARGIN_MS;
  return sales.filter((s) => s.status === "completed" && (linked.has(s.id) ||
    (s.customer_id === v.customer_id && new Date(s.created_at).getTime() >= start && new Date(s.created_at).getTime() <= end)));
}

export function visitPaymentSummary(v: VisitLite, charges: VisitChargeLite[], sales: SaleLite[], now = Date.now()) {
  const paid = visitSales(v, charges, sales, now).reduce((a, s) => a + s.total, 0);
  const unpaid = charges.filter((c) => c.visit_id === v.id && !c.settled_sale_id).reduce((a, c) => a + c.line_total, 0);
  return { paid, unpaid, total: paid + unpaid, entryDue: v.payment_due };
}
