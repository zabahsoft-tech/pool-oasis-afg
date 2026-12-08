import { test, expect } from 'bun:test';
import { accountDiscountError, accountSaleItems, accountTotals, allocateAccountDiscount, canPrintClearance, discountedAccountTotal, suggestedKey, assignAvailableKeys, type VisitAccount } from '../src/lib/visits/account';
const visit = (changes: Partial<VisitAccount> = {}): VisitAccount => ({ id:'visit1',customer:'Ahmad',member_code:'A1',key:'12',locker:null,entry_time:'2026-12-07T08:00:00Z',exit_time:null,membership:false,payment_due:false,entry_due:0,charges:[],sales:[],...changes });
test('account discount covers the complete unpaid balance and produces the amount to pay',()=>{
 expect(accountDiscountError(40,140)).toBeNull();
 expect(discountedAccountTotal(140,40)).toBe(100);
 expect(accountDiscountError(141,140)).toBe('invalid');
 expect(accountDiscountError(-1,140)).toBe('invalid');
 expect(accountDiscountError(1.5,140)).toBe('invalid');
});
test('group account discounts are allocated exactly and never exceed a person\'s balance',()=>{
 expect(allocateAccountDiscount([100,40,60],50)).toEqual([25,10,15]);
 expect(allocateAccountDiscount([100,0,50],100)).toEqual([66,0,34]);
 expect(allocateAccountDiscount([0,0],0)).toEqual([0,0]);
 expect(()=>allocateAccountDiscount([100],101)).toThrow('invalid_discount');
});
test('recorded sale discounts are included once in shared-account totals',()=>{
 const sale={id:'discounted',subtotal:200,discount:50,total:150,payment_method:'cash',created_at:'2026-12-07T08:00:00Z',items:[]};
 expect(accountTotals([visit({sales:[sale]}),visit({id:'v2',sales:[sale]})])).toMatchObject({paid:150,discount:50});
});
test('membership account replaces entrance-fee lines but preserves membership and product records',()=>{
 const sale={id:'membership-sale',total:500,payment_method:'cash',created_at:'2026-12-07T08:00:00Z',items:[{name:'Entrance',kind:'entry',qty:1,unit_price:100,line_total:100},{name:'Two visits',kind:'membership',qty:1,unit_price:500,line_total:500}]};
 expect(accountSaleItems(visit({membership:true}),sale)).toEqual([sale.items[1]]);
 expect(accountSaleItems(visit({membership:false}),sale)).toEqual(sale.items);
});
test('default key is the lowest available numeric code',()=>expect(suggestedKey([{id:'ten',key_code:'10'},{id:'two',key_code:'2'}], '')).toBe('two'));
test('staff-selected available key is preserved',()=>expect(suggestedKey([{id:'ten',key_code:'10'},{id:'two',key_code:'2'}], 'ten')).toBe('ten'));
test('a stale unavailable key is replaced',()=>expect(suggestedKey([{id:'two',key_code:'2'}],'old')).toBe('two'));
test('no free key means no selection',()=>expect(suggestedKey([],'old')).toBe(''));
test('entrance and POS charges are combined into the exit balance',()=>expect(accountTotals([visit({entry_due:100,payment_due:true,charges:[{id:'c',name:'Water',qty:2,unit_price:20,line_total:40,settled_sale_id:null}]})]).due).toBe(140));
test('settled POS items are not collected twice',()=>expect(accountTotals([visit({charges:[{id:'c',name:'Water',qty:2,unit_price:20,line_total:40,settled_sale_id:'sale'}]})]).due).toBe(0));
test('shared-account payment receipts are counted once',()=>{const sale={id:'s',total:200,payment_method:'cash',created_at:'2026-12-07T08:00:00Z',items:[]};expect(accountTotals([visit({sales:[sale]}),visit({id:'v2',sales:[sale]})]).paid).toBe(200)});
test('no gate clearance before exit is recorded',()=>expect(canPrintClearance([visit()])).toBe(false));
test('unpaid POS items block clearance even if exit is set',()=>expect(canPrintClearance([visit({exit_time:'2026-12-07T09:00:00Z',charges:[{id:'c',name:'Water',qty:1,unit_price:20,line_total:20,settled_sale_id:null}]})])).toBe(false));
test('unpaid entrance blocks clearance',()=>expect(canPrintClearance([visit({exit_time:'2026-12-07T09:00:00Z',payment_due:true})])).toBe(false));
test('fully settled exited visit can print clearance',()=>expect(canPrintClearance([visit({exit_time:'2026-12-07T09:00:00Z'})])).toBe(true));
test('whole shared key must be closed for a group clearance',()=>expect(canPrintClearance([visit({exit_time:'2026-12-07T09:00:00Z'}),visit({id:'v2'})])).toBe(false));
test('an empty account is not cleared',()=>expect(canPrintClearance([])).toBe(false));

test('individual entrance gets a different default key for each person',()=>expect(assignAvailableKeys([{id:'a'},{id:'b'}],[{id:'k10',key_code:'10'},{id:'k2',key_code:'2'}],{})).toEqual({a:'k2',b:'k10'}));
test('not enough available keys leaves the extra person unassigned',()=>expect(assignAvailableKeys([{id:'a'},{id:'b'}],[{id:'k2',key_code:'2'}],{})).toEqual({a:'k2',b:''}));
