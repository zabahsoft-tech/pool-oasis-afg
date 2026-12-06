import { describe, it, expect } from 'bun:test';
import { summarizeShift, validClosingAmount } from '../src/lib/pos/shiftReview';
const sale = {id:'cash', status:'completed', total:900, subtotal:1000, discount:100, payment_method:'cash'};
describe('shift review before closure', () => {
  it('reports payments by method and excludes voided receipts', () => {
    const summary = summarizeShift(200,[sale,{...sale,id:'card',total:300,payment_method:'card',discount:0},{...sale,id:'other',total:50,payment_method:'other',discount:0},{...sale,id:'void',total:999,status:'voided'}],[],[]);
    expect(summary.methods).toEqual({cash:900,card:300,other:50}); expect(summary.received).toBe(1250); expect(summary.completedCount).toBe(3); expect(summary.voidedCount).toBe(1); expect(summary.discounts).toBe(100);
  });
  it('reconciles opening float plus completed cash payments minus cash expenses', () => {
    expect(summarizeShift(200,[sale],[{amount:80,payment_method:'cash'},{amount:500,payment_method:'card'}],[]).expectedCash).toBe(1020);
  });
  it('counts quantities and gross sales only for completed receipts', () => {
    const item = {sale_id:'cash',kind:'product',qty:2,line_total:1000,product_id:'water',package_id:null,products:{name:'Water'},packages:null};
    const summary = summarizeShift(0,[sale,{...sale,id:'void',status:'voided'}],[],[item,{...item,qty:1,line_total:500},{...item,sale_id:'void',qty:10}]);
    expect(summary.items[0]).toMatchObject({name:'Water',qty:3,gross:1500});
  });
  it('requires a nonnegative whole counted cash amount, including explicit zero', () => {
    expect(validClosingAmount('')).toBe(false); expect(validClosingAmount('-1')).toBe(false); expect(validClosingAmount('1.5')).toBe(false); expect(validClosingAmount('0')).toBe(true); expect(validClosingAmount('1020')).toBe(true);
  });
});
