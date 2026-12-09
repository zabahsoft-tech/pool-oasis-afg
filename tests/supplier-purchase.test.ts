import { describe, it, expect } from 'vitest';
import { purchaseError, purchaseTotal, supplierDue, paymentError, supplierPurchasePayload } from '../src/lib/suppliers/purchase';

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
  it('records unpaid received stock as a supplier purchase with the entire cost remaining', () => {
    const payload = supplierPurchasePayload('supplier-a', [{ product_id: 'jacket', qty: '10', unit_cost: '25' }], 0, 'cash', '2026-12-09', 'INV-1', '', 'request-a');
    expect(payload._supplier).toBe('supplier-a');
    expect(payload._items).toEqual([{ product_id: 'jacket', qty: 10, unit_cost: 25 }]);
    expect(payload._paid).toBe(0);
    expect(supplierDue(purchaseTotal([{ product_id: 'jacket', qty: '10', unit_cost: '25' }]), payload._paid)).toBe(250);
    expect(payload._request_id).toBe('request-a');
  });
  it('partial receipt payments leave only the unpaid purchase cost', () => {
    const payload = supplierPurchasePayload('supplier-a', lines, 200, 'bank', '2026-12-09', '', '', 'request-b');
    expect(payload._method).toBe('bank');
    expect(supplierDue(purchaseTotal(lines), payload._paid)).toBe(171.5);
  });
  it('does not create a purchase with an unknown price or excessive payment', () => {
    expect(() => supplierPurchasePayload('s', [{ product_id: 'p', qty: '1', unit_cost: '' }], 0, 'cash', '', '', '', 'r')).toThrow('badCost');
    expect(() => supplierPurchasePayload('s', lines, 400, 'cash', '', '', '', 'r')).toThrow('overpay');
    expect(purchaseError([{ product_id: 'p', qty: 'Infinity', unit_cost: '2' }], 0)).toBe('badQty');
  });
});
