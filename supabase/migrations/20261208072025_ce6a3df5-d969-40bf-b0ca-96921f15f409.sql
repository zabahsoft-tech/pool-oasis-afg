CREATE INDEX IF NOT EXISTS money_movements_account_idx ON public.money_movements(account_id);
CREATE INDEX IF NOT EXISTS money_movements_reversal_idx ON public.money_movements(reversal_of);
CREATE INDEX IF NOT EXISTS partner_payouts_account_idx ON public.partner_payouts(account_id);