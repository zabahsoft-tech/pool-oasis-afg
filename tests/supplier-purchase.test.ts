import { describe, it, expect } from 'vitest';
import { purchaseError, purchaseTotal, supplierDue, paymentError } from '../src/lib/suppliers/purchase';

describe('supplier purchases', () => {
  const lines = [{ product_id: 'a', qty: '10', unit_cost: '25' }, { product_id: 'b', qty: '3', unit_cost: '40.5' }];
  it('totals several items in one purchase', () => { expect(purchaseTotal(lines)).toBe(371.5); });
  it('remaining = purchases − paid', () => { expect(supplierDue(371.5, 200)).toBe(171.5); });
  it('cannot pay more than the purchase', () => { expect(purchaseError(lines, 400)).toBe('overpay'); expect(purchaseError(lines, 371.5)).toBeNull(); });
  it('rejects the same product twice and zero qty', () => {
    expect(purchaseError([lines[0], lines[0]], 0)).toBe('duplicateProduct');
    expect(purchaseError([{ product_id: 'a', qty: '0', unit_cost: '1' }], 0)).toBe('badQty');
  });
  it('later payment cannot exceed what is owed', () => { expect(paymentError(200, 171.5)).toBe('overpay'); expect(paymentError(171.5, 171.5)).toBeNull(); });
});
