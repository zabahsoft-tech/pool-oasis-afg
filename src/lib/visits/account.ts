export interface AccountCharge { id: string; name: string; qty: number; unit_price: number; line_total: number; settled_sale_id: string | null }
export interface AccountSale { id: string; total: number; payment_method: string; created_at: string; items: { name: string; kind: string; qty: number; unit_price: number; line_total: number }[] }
export interface VisitAccount { id: string; customer: string; member_code: string; key: string; locker: string | null; entry_time: string; exit_time: string | null; membership: boolean; entry_due: number; payment_due: boolean; charges: AccountCharge[]; sales: AccountSale[] }
export function accountTotals(accounts: VisitAccount[]) {
  const uniqueSales = new Map(accounts.flatMap(a => a.sales).map(s => [s.id, s]));
  return {
    paid: [...uniqueSales.values()].reduce((sum,s) => sum + Number(s.total), 0),
    due: accounts.reduce((sum,a) => sum + Number(a.entry_due) + a.charges.filter(c => !c.settled_sale_id).reduce((n,c) => n + Number(c.line_total),0),0),
  };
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
