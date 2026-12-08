export interface AccountCharge { id: string; name: string; qty: number; unit_price: number; line_total: number; settled_sale_id: string | null }
export interface AccountSale { id: string; subtotal?: number; discount?: number; total: number; payment_method: string; created_at: string; items: { name: string; kind: string; qty: number; unit_price: number; line_total: number }[] }
export interface AccountMembership { id: string; package_name: string | null; package_type: string | null; starts_at: string | null; expires_at: string | null; entries_total: number | null; entries_used: number; entries_remaining: number | null; status: string; price_paid: number; discount_percent: number | null }
export interface VisitAccount { id: string; customer: string; member_code: string; key: string; locker: string | null; entry_time: string; exit_time: string | null; membership: boolean; membership_details?: AccountMembership | null; entry_due: number; payment_due: boolean; charges: AccountCharge[]; sales: AccountSale[] }

/** Membership-covered visits show entitlement details rather than an entrance-fee payment line. */
export function accountSaleItems(account: Pick<VisitAccount, 'membership'>, sale: AccountSale) {
  return account.membership ? sale.items.filter(item => item.kind !== 'entry') : sale.items;
}
export function accountTotals(accounts: VisitAccount[]) {
  const uniqueSales = new Map(accounts.flatMap(a => a.sales).map(s => [s.id, s]));
  return {
    paid: [...uniqueSales.values()].reduce((sum,s) => sum + Number(s.total), 0),
    discount: [...uniqueSales.values()].reduce((sum,s) => sum + Number(s.discount ?? 0), 0),
    due: accounts.reduce((sum,a) => sum + Number(a.entry_due) + a.charges.filter(c => !c.settled_sale_id).reduce((n,c) => n + Number(c.line_total),0),0),
  };
}

export function accountDiscountError(discount: number, due: number) {
  if (!Number.isInteger(discount) || discount < 0 || discount > due) return 'invalid';
  return null;
}

export function discountedAccountTotal(due: number, discount: number) {
  return due - discount;
}

/** Mirrors the cumulative proportional allocation used by checkout_visit_group. */
export function allocateAccountDiscount(amounts: number[], discount: number) {
  const total = amounts.reduce((sum, amount) => sum + amount, 0);
  if (accountDiscountError(discount, total) || amounts.some(amount => !Number.isInteger(amount) || amount < 0)) {
    throw new Error('invalid_discount');
  }
  let cumulative = 0;
  let allocated = 0;
  return amounts.map(amount => {
    cumulative += amount;
    const target = total > 0 ? Math.floor((discount * cumulative) / total) : 0;
    const share = target - allocated;
    allocated = target;
    return share;
  });
}

export function canPrintClearance(accounts: VisitAccount[]) {
  return accounts.length > 0 && accounts.every(a => !!a.exit_time && !a.payment_due && a.charges.every(c => !!c.settled_sale_id));
}
export function suggestedKey(keys: { id: string; key_code: string }[], selected: string) {
  if (keys.some(k => k.id === selected)) return selected;
  return [...keys].sort((a,b) => a.key_code.localeCompare(b.key_code,undefined,{ numeric:true }))[0]?.id ?? '';
}

export function assignAvailableKeys(people: {id:string}[], keys: {id:string;key_code:string}[], selections: Record<string,string>) {
 const next: Record<string,string> = {}; const used = new Set<string>();
 for (const person of people) { const choice = selections[person.id]; if(keys.some(k=>k.id===choice) && !used.has(choice)) { next[person.id]=choice;used.add(choice); } }
 for (const person of people) { if(!next[person.id]) { const choice=suggestedKey(keys.filter(k=>!used.has(k.id)), ''); next[person.id]=choice; if(choice) used.add(choice); } }
 return next;
}
