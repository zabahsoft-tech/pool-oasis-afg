export type CorrectionSale = {
  status: string;
  cashbox_sessions?: { status: string } | null;
  sale_items?: { kind: string; memberships?: { entries_used: number } | null }[];
  visit_charges?: { id: string }[];
  locker_rentals?: { id: string }[];
};

export function correctionBlockReason(sale: CorrectionSale) {
  if (sale.status !== "completed") return "sale_already_voided";
  if (sale.cashbox_sessions && sale.cashbox_sessions.status !== "open") return "closed_shift_correction";
  if (sale.visit_charges?.length || sale.locker_rentals?.length) return "sale_has_settled_dependencies";
  const items = sale.sale_items ?? [];
  if (items.length === 0 || items.some((item) => !["product", "membership"].includes(item.kind))) {
    return "unsupported_sale_correction";
  }
  if (items.some((item) => (item.memberships?.entries_used ?? 0) > 0)) return "membership_already_used";
  return null;
}

export type CorrectionLine = {
  id: string;
  kind: "product" | "membership";
  product_id: string | null;
  package_id: string | null;
  qty: number;
  unit_price: number;
  removed: boolean;
};

export function correctionTotals(lines: CorrectionLine[], discount: number) {
  const subtotal = lines
    .filter((line) => !line.removed)
    .reduce((sum, line) => sum + line.qty * line.unit_price, 0);
  return { subtotal, total: subtotal - discount };
}

export function correctionPayload(lines: CorrectionLine[]) {
  return lines
    .filter((line) => !line.removed)
    .map((line) => ({
      kind: line.kind,
      product_id: line.kind === "product" ? line.product_id : null,
      package_id: line.kind === "membership" ? line.package_id : null,
      qty: line.qty,
      unit_price: line.unit_price,
    }));
}

export function canSubmitCorrection(lines: CorrectionLine[], reason: string, discount: number) {
  const remaining = lines.filter((line) => !line.removed);
  const { subtotal, total } = correctionTotals(lines, discount);
  return reason.trim().length >= 3
    && remaining.length > 0
    && Number.isInteger(discount)
    && discount >= 0
    && discount <= subtotal
    && total >= 0
    && remaining.every((line) =>
      Number.isInteger(line.qty)
      && Number.isInteger(line.unit_price)
      && line.unit_price >= 0
      && (line.kind === "membership" ? line.qty === 1 : line.qty > 0)
      && (line.kind === "product" ? !!line.product_id : !!line.package_id),
    );
}
