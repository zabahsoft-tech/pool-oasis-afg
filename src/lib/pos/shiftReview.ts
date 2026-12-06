export type ReviewSale = { id: string; status: string; total: number; subtotal: number; discount: number; payment_method: string };
export type ReviewItem = { sale_id: string; kind: string; qty: number; line_total: number; product_id: string | null; package_id: string | null; products: { name: string } | null; packages: { name: string } | null };
export function summarizeShift(openingFloat: number, sales: ReviewSale[], expenses: { amount: number; payment_method: string }[], items: ReviewItem[]) {
  const completed = sales.filter(s => s.status === 'completed');
  const ids = new Set(completed.map(s => s.id));
  const methods = { cash: 0, card: 0, other: 0 };
  for (const sale of completed) if (sale.payment_method in methods) methods[sale.payment_method as keyof typeof methods] += sale.total;
  const cashExpenses = expenses.filter(e => e.payment_method === 'cash').reduce((sum, e) => sum + e.amount, 0);
  const grouped = new Map<string, { key: string; kind: string; name: string | null; qty: number; gross: number }>();
  for (const item of items) {
    if (!ids.has(item.sale_id)) continue;
    const key = `${item.kind}:${item.product_id ?? item.package_id ?? 'other'}`;
    const group = grouped.get(key) ?? { key, kind: item.kind, name: item.products?.name ?? item.packages?.name ?? null, qty: 0, gross: 0 };
    group.qty += item.qty; group.gross += item.line_total; grouped.set(key, group);
  }
  return { methods, cashExpenses, expectedCash: openingFloat + methods.cash - cashExpenses,
    received: completed.reduce((sum, s) => sum + s.total, 0), discounts: completed.reduce((sum, s) => sum + s.discount, 0),
    completedCount: completed.length, voidedCount: sales.filter(s => s.status === 'voided').length,
    items: [...grouped.values()].sort((a,b) => b.gross - a.gross) };
}
export function validClosingAmount(value: string) { return value.trim() !== '' && Number.isSafeInteger(Number(value)) && Number(value) >= 0; }
