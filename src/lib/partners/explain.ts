/** Presentation-only reconciliation. Signed ledger amounts include all reversals. */
export function ledgerBreakdown(kinds: Record<string, number>) {
  const sum = (...keys: string[]) => keys.reduce((n, key) => n + Number(kinds[key] ?? 0), 0);
  return [
    { key: 'sales', amount: sum('sale_in', 'sale_void') },
    { key: 'expenses', amount: sum('expense_out', 'expense_reversal') },
    { key: 'suppliers', amount: sum('supplier_payment') },
    { key: 'withdrawals', amount: sum('payout', 'payout_reversal') },
    { key: 'transfers', amount: sum('transfer_in', 'transfer_out', 'fee') },
    { key: 'adjustments', amount: Object.entries(kinds).filter(([k]) => !['sale_in', 'sale_void', 'expense_out', 'expense_reversal', 'supplier_payment', 'payout', 'payout_reversal', 'transfer_in', 'transfer_out', 'fee'].includes(k)).reduce((n, [, value]) => n + Number(value), 0) },
  ];
}

export type StatementEvent = { id: string; at: string; kind: 'dividend' | 'payment' | 'reversal'; amount: number; share?: number; distributed?: number; period?: string; reference?: string | null };
export function statementBalances(events: StatementEvent[]) {
  let cents = 0;
  return [...events].sort((a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id)).map(event => {
    cents += Math.round(event.amount * 100);
    return { ...event, balance: cents / 100 };
  });
}