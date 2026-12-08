import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';

export type AccountKind = 'cash' | 'bank' | 'sarrafi' | 'other';
export type MoneyAccount = { id: string; name: string; kind: AccountKind; account_number: string | null; archived: boolean; balance: number; created_at: string };
export type MoneyOverview = { can_manage: boolean; read_only: boolean; accounts: MoneyAccount[] };
export type Movement = { id: string; account_id: string; amount: number; kind: string; transfer_group: string | null; reversal_of: string | null; reversed_at: string | null; note: string | null; occurred_on: string; created_at: string };
export type MonthRef = { year: number; month: number };

export function useMoneyAccounts() {
  const { tenant, canViewAccounting } = useAuth();
  const cache = useQueryClient();
  const overview = useQuery({ queryKey: ['money-accounts', tenant?.id], enabled: !!tenant && canViewAccounting, queryFn: async () => {
    const { data, error } = await supabase.rpc('money_overview'); if (error) throw error; return data as unknown as MoneyOverview;
  } });
  const refresh = () => { cache.invalidateQueries({ queryKey: ['money-accounts'] }); cache.invalidateQueries({ queryKey: ['money-movements'] }); cache.invalidateQueries({ queryKey: ['partners'] }); };
  return { overview, refresh, tenant };
}

/** Months still to declare, oldest first: from the month containing nextStart (or last month when nothing is declared) up to the last fully finished month. */
export function monthsToDeclare(nextStart: string | null, today: Date = new Date()): MonthRef[] {
  const lastY = today.getUTCMonth() === 0 ? today.getUTCFullYear() - 1 : today.getUTCFullYear();
  const lastM = today.getUTCMonth() === 0 ? 12 : today.getUTCMonth();
  let y = lastY, m = lastM;
  if (nextStart) { const [sy, sm] = nextStart.split('-').map(Number); y = sy; m = sm; }
  const out: MonthRef[] = [];
  while (y < lastY || (y === lastY && m <= lastM)) { out.push({ year: y, month: m }); m++; if (m > 12) { m = 1; y++; } if (out.length > 240) break; }
  return out;
}

export function monthLabel(ref: MonthRef, locale: string) {
  return new Date(Date.UTC(ref.year, ref.month - 1, 15)).toLocaleDateString(locale, { year: 'numeric', month: 'long', timeZone: 'UTC' });
}

/** Balance after applying signed movements; used to pre-check transfers before the server confirms. */
export function canMove(balance: number, amount: number, fee = 0) {
  return Number.isFinite(amount) && amount > 0 && fee >= 0 && Math.round((amount + fee) * 100) <= Math.round(balance * 100);
}

export function moneyError(error: unknown) {
  const message = error && typeof error === 'object' && 'message' in error ? String((error as { message: unknown }).message) : String(error);
  return ['money_invalid', 'money_insufficient', 'money_account_not_found', 'money_account_archived', 'money_archive_nonzero', 'money_reason_required', 'money_cannot_reverse', 'plan_expired_read_only', 'not_authorized'].find(k => message.includes(k)) ?? 'failed';
}
