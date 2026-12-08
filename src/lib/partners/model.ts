import type { Database } from '@/integrations/supabase/types';
export type Partner = Database['public']['Tables']['tenant_partners']['Row'] & { earned: number; paid: number };
export type Distribution = Database['public']['Tables']['partner_distributions']['Row'];
export type Payout = Database['public']['Tables']['partner_payouts']['Row'];
export type PartnerDraft = { id?: string; full_name: string; phone: string; share_percentage: number; initial_capital: number };
export type PartnerOverview = { partners: Partner[]; retained: number; next_start: string | null; read_only: boolean };
export type DistributionPreview = { start: string; end: string; revenue: number; expenses: number; provision: number; profit: number; opening_retained: number; reserve: number; distributed: number; closing_retained: number; partners: { id: string; name: string; share: number }[] };
export function splitDividend(amount: number, partners: { id: string; share: number }[]) {
  const cents = Math.round(amount * 100);
  if (!Number.isSafeInteger(cents) || cents < 0 || !partners.length || partners.some(p => !Number.isFinite(p.share) || p.share <= 0) || Math.abs(partners.reduce((s,p) => s+p.share,0)-100)>0.000001) throw new Error('partner_shares_total');
  const rows = partners.map(p => { const exact = cents * p.share / 100; return { id:p.id, cents:Math.floor(exact), remainder:exact-Math.floor(exact) }; });
  let remaining = cents - rows.reduce((s,p)=>s+p.cents,0);
  const ranked = [...rows].sort((a,b)=>b.remainder-a.remainder || a.id.localeCompare(b.id));
  for (const row of ranked) { if (remaining <= 0) break; row.cents++; remaining--; }
  return rows.map(p=>({id:p.id,amount:p.cents/100}));
}
export function validatePartners(rows: PartnerDraft[]) {
  if (!rows.length || rows.length>100 || rows.some(p=>!p.full_name.trim() || p.full_name.length>200 || !Number.isFinite(p.share_percentage) || p.share_percentage<=0 || p.share_percentage>100 || !Number.isFinite(p.initial_capital) || p.initial_capital<0)) return 'partner_invalid_setup';
  if (Math.round(rows.reduce((s,p)=>s+p.share_percentage,0)*10000)!==1000000) return 'partner_shares_total';
  return null;
}
export function dividendSummary(revenue: number, expenses: number, provision: number, opening: number, reserve: number) {
  const profit = revenue-expenses-provision;
  const distributed = Math.round(Math.max(0,opening+profit)*(100-reserve))/100;
  return {profit, distributed, closing: Math.round((opening+profit-distributed)*100)/100};
}
export function canPayDividend(amount: number, earned: number, paid: number) {
  return Number.isFinite(amount) && amount>0 && Number.isSafeInteger(Math.round(amount*100)) && Math.abs(amount*100-Math.round(amount*100))<0.000001 && amount<=earned-paid;
}
export function partnerError(error: unknown) {
  const message = error && typeof error==='object' && 'message' in error ? String(error.message) : String(error);
  return ['partner_month_not_ended','partner_month_declared','partner_month_locked','money_insufficient','money_account_archived','partner_invalid_setup','partner_shares_total','partner_not_found','partner_invalid_period','partner_period_sequence','partner_review_changed','partner_invalid_payout','partner_reference_required','partner_insufficient_balance','partner_reason_required','partner_payout_not_found','plan_expired_read_only','email_verification_required','not_authorized'].find(k=>message.includes(k)) ?? 'failed';
}
