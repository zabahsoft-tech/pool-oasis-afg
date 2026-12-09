import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';

export type LedgerGroup = 'all' | 'income' | 'expense' | 'withdrawal' | 'transfer' | 'adjustment';
export type LedgerRow = { id: string; kind: string; amount: number; note: string | null; occurred_on: string; created_at: string; balance: number; by: string | null; reversed: boolean };
export type Ledger = { account_id: string | null; opening: number; closing: number; total_in: number; total_out: number; by_kind: Record<string, number>; count: number; rows: LedgerRow[] };
export type CashSummary = { cash_on_hand: number; all_accounts: number; income: number; expenses: number; withdrawals: number; pos_drawer?: number; shift_variance?: number };

/** Which ledger group a movement kind belongs to — mirrors the money_ledger SQL. */
export function ledgerGroup(kind: string): Exclude<LedgerGroup, 'all'> {
  if (kind === 'sale_in' || kind === 'sale_void') return 'income';
  if (kind === 'expense_out' || kind === 'expense_reversal' || kind === 'supplier_payment') return 'expense';
  if (kind === 'payout' || kind === 'payout_reversal') return 'withdrawal';
  if (kind === 'transfer_in' || kind === 'transfer_out' || kind === 'fee') return 'transfer';
  return 'adjustment';
}

/** Net change for a period from signed amounts; closing = opening + in − out. */
export function periodTotals(opening: number, amounts: number[]) {
  const cents = (n: number) => Math.round(n * 100);
  const inC = amounts.filter(a => a > 0).reduce((s, a) => s + cents(a), 0);
  const outC = amounts.filter(a => a < 0).reduce((s, a) => s - cents(a), 0);
  return { totalIn: inC / 100, totalOut: outC / 100, closing: (cents(opening) + inC - outC) / 100 };
}

/** Which account a payment lands in: cash goes to Cash on hand, everything else to the default bank when one exists. */
export function paymentAccount(method: string, cashId: string, bankId: string | null) {
  return method === 'cash' || !bankId ? cashId : bankId;
}

export function todayIso(d = new Date()) { return d.toISOString().slice(0, 10); }

export function useLedger(account: string | null, from: string, to: string, group: LedgerGroup, page: number) {
  const { tenant, canViewAccounting } = useAuth();
  return useQuery({ queryKey: ['money-movements', 'ledger', tenant?.id, account, from, to, group, page], enabled: !!tenant && canViewAccounting, queryFn: async () => {
    const { data, error } = await (supabase.rpc as any)('money_ledger', { _account: account, _from: from || null, _to: to || null, _group: group, _limit: 50, _offset: page * 50 });
    if (error) throw error; return data as Ledger;
  } });
}

export function useCashSummary(from: string, to: string) {
  const { tenant, canViewAccounting } = useAuth();
  return useQuery({ queryKey: ['money-movements', 'summary', tenant?.id, from, to], enabled: !!tenant && canViewAccounting, queryFn: async () => {
    const { data, error } = await (supabase.rpc as any)('cash_summary', { _from: from, _to: to });
    if (error) throw error; return data as CashSummary;
  } });
}
