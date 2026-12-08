import { describe, it, expect } from 'vitest';
import { ledgerGroup, paymentAccount, periodTotals } from '../src/lib/partners/cashLedger';

describe('cash on hand ledger', () => {
  it('cash payments go to cash on hand, card to the default bank', () => {
    expect(paymentAccount('cash', 'C', 'B')).toBe('C');
    expect(paymentAccount('card', 'C', 'B')).toBe('B');
    expect(paymentAccount('card', 'C', null)).toBe('C');
  });
  it('groups expenses, withdrawals and income', () => {
    expect(ledgerGroup('expense_out')).toBe('expense');
    expect(ledgerGroup('payout')).toBe('withdrawal');
    expect(ledgerGroup('sale_void')).toBe('income');
  });
  it('closing = opening + income − expenses − withdrawals', () => {
    const r = periodTotals(1000, [500, -200, -150.5, 300, -500]);
    expect(r).toEqual({ totalIn: 800, totalOut: 850.5, closing: 949.5 });
  });
});
