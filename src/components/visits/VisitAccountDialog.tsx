import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { getErrorMessage, localizedError } from '@/lib/feedback';
import { resolveLogoUrl } from '@/lib/tenantLogo';
import { accountDiscountError, accountSaleItems, accountTotals, canPrintClearance, discountedAccountTotal, type VisitAccount } from '@/lib/visits/account';
import { printVisitAccount } from '@/lib/visits/printAccount';
import { MembershipAccountCard } from '@/components/visits/MembershipAccountCard';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Receipt, ShieldCheck, LogOut, KeyRound, AlertCircle, BadgePercent } from 'lucide-react';
import { toast } from 'sonner';

export function VisitAccountDialog({ visitIds, onClose, onDone }: { visitIds: string[]; onClose: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const { tenant } = useAuth();
  const [payment, setPayment] = useState<'cash' | 'card' | 'other'>('cash');
  const [discount, setDiscount] = useState(0);
  const [printing, setPrinting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const account = useQuery({
    queryKey: ['exit-account', ...visitIds],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)('visit_account', { _visit_ids: visitIds });
      if (error) throw error;
      return data as VisitAccount[];
    },
    refetchInterval: completed ? false : 5000,
  });
  const accounts = account.data ?? [];
  const totals = accountTotals(accounts);
  const discountError = accountDiscountError(discount, totals.due);
  const amountToPay = discountedAccountTotal(totals.due, discount);
  const cleared = canPrintClearance(accounts);
  const closed = accounts.length > 0 && accounts.every(a => !!a.exit_time);
  const settle = useMutation({
    mutationFn: async () => {
      if (discountError) throw new Error(t('entranceFlow.discountInvalid'));
      const { error } = await (supabase.rpc as any)('checkout_visit_group', {
        _visit_ids: visitIds,
        _payment_method: payment,
        _discount: discount,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setCompleted(true);
      onDone();
      toast.success(t('entranceFlow.done'));
      await account.refetch();
    },
    onError: e => {
      const message = getErrorMessage(e);
      toast.error(message.includes('invalid_discount') ? t('entranceFlow.discountInvalid') : localizedError(e));
    },
  });
  const print = async (clearance: boolean) => {
    const popup = window.open('', '_blank', 'width=820,height=950');
    if (!popup) { toast.error(t('entranceFlow.printFailed')); return; }
    setPrinting(true);
    try {
      const latest = await account.refetch();
      if (latest.error || !latest.data || !tenant) throw latest.error ?? new Error('visit_not_found');
      const logo = await resolveLogoUrl(tenant.logo_url ?? null);
      printVisitAccount(latest.data, { name: tenant.name, logo_url: logo }, clearance, popup);
    } catch (e) {
      popup.close();
      toast.error(localizedError(e));
    } finally {
      setPrinting(false);
    }
  };

  return <Dialog open onOpenChange={v => !v && !settle.isPending && onClose()}>
    <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" />{t('entranceFlow.review')}</DialogTitle></DialogHeader>
      {account.isPending ? <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-40" /></div> : account.isError ? <div role="alert" className="space-y-3 text-destructive"><p>{localizedError(account.error)}</p><Button variant="outline" onClick={() => account.refetch()}>{t('entranceFlow.retry')}</Button></div> : <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <Badge variant={cleared ? 'default' : 'secondary'} className="gap-2">{cleared ? <ShieldCheck className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}{cleared ? t('entranceFlow.cleared') : totals.due > 0 ? t('entranceFlow.notCleared') : t('visits.nothingDue')}</Badge>
          <span className="text-sm text-muted-foreground">{t('entranceFlow.people', { count: accounts.length })}</span>
        </div>
        {accounts.map(a => <section key={a.id} className="space-y-3 border-b pb-4">
          <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold">{a.customer}</h3><bdi className="text-xs text-muted-foreground">{a.member_code}</bdi></div><div className="flex gap-2 items-center"><Badge variant="outline">{t('entranceFlow.key')}: <bdi className="ms-1">{a.key}</bdi></Badge>{a.locker && <Badge variant="outline"><bdi>{a.locker}</bdi></Badge>}{a.exit_time && <Badge>{t('entranceFlow.closed')}</Badge>}</div></div>
          {a.membership_details ? <MembershipAccountCard membership={a.membership_details} /> : a.membership && <p className="text-sm text-muted-foreground">{t('entranceFlow.included')}</p>}
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-muted-foreground"><th className="text-start py-2">{t('entranceFlow.item')}</th><th className="text-end px-2">{t('entranceFlow.quantity')}</th><th className="text-end px-2">{t('entranceFlow.total')}</th><th className="text-end">{t('entranceFlow.paid')}</th></tr></thead><tbody>
            {a.sales.flatMap(s => accountSaleItems(a, s).map((i, n) => <tr key={`${s.id}-${n}`} className="border-b"><td className="py-2 pe-2">{i.kind === 'entry' ? t('entranceFlow.entry') : i.name}</td><td className="text-end px-2"><bdi>{i.qty}</bdi></td><td className="text-end px-2 whitespace-nowrap"><bdi>{i.line_total} ؋</bdi></td><td className="text-end text-muted-foreground">{t('entranceFlow.paid')}</td></tr>))}
            {!a.membership && a.entry_due > 0 && <tr className="border-b"><td className="py-2">{t('entranceFlow.entry')}</td><td className="text-end px-2">1</td><td className="text-end px-2"><bdi>{a.entry_due} ؋</bdi></td><td className="text-end text-destructive">{t('entranceFlow.due')}</td></tr>}
            {a.charges.filter(c => !c.settled_sale_id).map(c => <tr key={c.id} className="border-b"><td className="py-2 pe-2">{c.name}</td><td className="text-end px-2"><bdi>{c.qty}</bdi></td><td className="text-end px-2 whitespace-nowrap"><bdi>{c.line_total} ؋</bdi></td><td className="text-end text-destructive">{t('entranceFlow.due')}</td></tr>)}
          </tbody></table></div>
          {a.sales.filter(s => Number(s.discount ?? 0) > 0).map(s => <div key={`discount-${s.id}`} className="flex justify-between text-xs text-muted-foreground"><span>{t('entranceFlow.discount')} · <bdi>{s.id.slice(0, 8)}</bdi></span><bdi>−{s.discount} ؋</bdi></div>)}
        </section>)}
        <div className="flex justify-between gap-4"><div className="text-sm text-muted-foreground">{t('entranceFlow.paid')}<bdi className="block text-xl font-semibold text-foreground">{totals.paid} ؋</bdi></div><div className="text-end text-sm text-muted-foreground">{t('entranceFlow.due')}<bdi className="block text-xl font-semibold text-primary">{totals.due} ؋</bdi></div></div>
        {!closed && totals.due > 0 && <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
          <div className="space-y-2">
            <Label htmlFor="visit-account-discount" className="flex items-center gap-2"><BadgePercent className="h-4 w-4 text-primary" />{t('entranceFlow.discount')} (؋)</Label>
            <Input
              id="visit-account-discount"
              type="number"
              min={0}
              max={totals.due}
              step={1}
              value={discount}
              disabled={settle.isPending}
              aria-invalid={!!discountError}
              aria-describedby="visit-account-discount-hint"
              onChange={e => setDiscount(Number(e.target.value) || 0)}
            />
            <p id="visit-account-discount-hint" className="text-xs text-muted-foreground">{t('entranceFlow.discountHint')}</p>
            {discountError && <p role="alert" className="text-xs text-destructive">{t('entranceFlow.discountInvalid')}</p>}
            <div className="grid grid-cols-5 gap-1">
              {[0, 5, 10, 20, 100].map(percent => <Button
                key={percent}
                type="button"
                size="sm"
                variant={discount === Math.round(totals.due * percent / 100) ? 'default' : 'outline'}
                disabled={settle.isPending}
                onClick={() => setDiscount(Math.round(totals.due * percent / 100))}
              >{percent === 0 ? t('entranceFlow.clearDiscount') : `${percent}%`}</Button>)}
            </div>
          </div>
          <div className="space-y-1 border-t pt-3 text-sm">
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t('entranceFlow.beforeDiscount')}</span><bdi>{totals.due} ؋</bdi></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">{t('entranceFlow.discount')}</span><bdi>−{discount} ؋</bdi></div>
            <div className="flex justify-between items-baseline gap-3 pt-1"><span className="font-medium">{t('entranceFlow.amountToPay')}</span><bdi className="text-2xl font-bold text-primary">{amountToPay} ؋</bdi></div>
          </div>
          <div className="space-y-2"><Label>{t('entranceFlow.method')}</Label><Select value={payment} onValueChange={v => setPayment(v as typeof payment)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="cash">{t('pos.cash')}</SelectItem><SelectItem value="card">{t('pos.card')}</SelectItem><SelectItem value="other">{t('pos.otherPay')}</SelectItem></SelectContent></Select></div>
        </div>}
        <p className="text-xs text-muted-foreground">{t('entranceFlow.association')}</p>
      </>}
      <DialogFooter className="flex-wrap gap-2"><Button variant="outline" onClick={onClose} disabled={settle.isPending}>{t('entranceFlow.close')}</Button><Button variant="outline" disabled={!accounts.length || account.isError || printing || settle.isPending} onClick={() => print(false)}><Receipt className="h-4 w-4 me-2" />{t('entranceFlow.bill')}</Button>{closed ? <Button disabled={!cleared || printing || account.isError} onClick={() => print(true)}><ShieldCheck className="h-4 w-4 me-2" />{t('entranceFlow.clearance')}</Button> : <Button disabled={!accounts.length || account.isError || settle.isPending || !!discountError} onClick={() => settle.mutate()}><LogOut className="h-4 w-4 me-2" />{settle.isPending ? t('visits.processingPayment') : totals.due > 0 ? t('entranceFlow.confirm') : t('entranceFlow.freeExit')}</Button>}</DialogFooter>
    </DialogContent>
  </Dialog>;
}
