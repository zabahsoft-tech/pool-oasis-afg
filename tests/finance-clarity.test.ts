import { describe, it, expect } from 'vitest';
import { ledgerBreakdown, statementBalances } from '../src/lib/partners/explain';

describe('finance explanation uses every recorded movement', () => {
  it('includes supplier outflow, voids, transfers and adjustments in cash reconciliation', () => {
    const lines = ledgerBreakdown({ sale_in: 1000, sale_void: -100, expense_out: -200, expense_reversal: 20, supplier_payment: -150, payout: -100, payout_reversal: 50, transfer_in: 300, fee: -5, opening: 500, adjustment: -10, reversal: 10 });
    expect(lines.find(r => r.key === 'suppliers')?.amount).toBe(-150);
    expect(lines.reduce((sum, r) => sum + r.amount, 0)).toBe(1315);
  });
  it('keeps a saved 50% allocation and reverses a payment at its own date', () => {
    const rows = statementBalances([
      { id: 'credit', at: '2026-12-01', kind: 'dividend', amount: 500, share: 50, distributed: 1000 },
      { id: 'pay', at: '2026-12-02', kind: 'payment', amount: -200 },
      { id: 'undo', at: '2026-12-03', kind: 'reversal', amount: 200 },
    ]);
    expect(rows.map(r => r.balance)).toEqual([500, 300, 500]);
    expect(rows[0].share).toBe(50);
  });
});