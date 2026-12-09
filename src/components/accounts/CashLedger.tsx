import { useState } from 'react';
import { appDate } from '@/lib/dates/calendar';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { moneyError, type MoneyAccount } from '@/lib/partners/accounts';
import { BalanceExplanation } from './BalanceExplanation';
import { useLedger, type LedgerGroup } from '@/lib/partners/cashLedger';

const groups: LedgerGroup[] = ['all', 'income', 'expense', 'withdrawal', 'transfer', 'adjustment'];

export function CashLedger({ accounts, canEdit, onChanged }: { accounts: (MoneyAccount & { is_default_cash?: boolean; is_default_bank?: boolean })[]; canEdit: boolean; onChanged: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const cash = accounts.find(a => a.is_default_cash) ?? accounts.find(a => a.kind === 'cash');
  const bank = accounts.find(a => a.is_default_bank);
  const monthStart = new Date(); monthStart.setUTCDate(1);
  const [account, setAccount] = useState<string>(''); const [from, setFrom] = useState(monthStart.toISOString().slice(0, 10)); const [to, setTo] = useState('');
  const [group, setGroup] = useState<LedgerGroup>('all'); const [page, setPage] = useState(0);
  const acc = account || cash?.id || null;
  const q = useLedger(acc, from, to, group, page);
  const money = (n: number) => <bdi>{Number(n ?? 0).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  const setBank = async (id: string) => { const { error } = await (supabase.rpc as any)('set_default_bank', { _id: id === 'none' ? null : id }); if (error) toast.error(tr(moneyError(error))); else { toast.success(tr('saved')); onChanged(); } };
  const reset = () => setPage(0);

  return <section id="ledger" className="space-y-4" dir={i18n.dir()}>
    <div><h2 className="text-lg font-semibold">{tr('ledgerTitle')}</h2><p className="text-sm text-muted-foreground">{tr('ledgerHint')}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <div className="space-y-1"><Label>{tr('account')}</Label><Select value={acc ?? ''} onValueChange={v => { setAccount(v); reset(); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1"><Label>{tr('fromDate')}</Label><Input type="date" value={from} onChange={e => { setFrom(e.target.value); reset(); }} /></div>
      <div className="space-y-1"><Label>{tr('toDate')}</Label><Input type="date" value={to} onChange={e => { setTo(e.target.value); reset(); }} /></div>
      <div className="space-y-1"><Label>{tr('type')}</Label><Select value={group} onValueChange={v => { setGroup(v as LedgerGroup); reset(); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{groups.map(g => <SelectItem key={g} value={g}>{tr(`g_${g}`)}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-1"><Label>{tr('defaultBank')}</Label><Select disabled={!canEdit} value={bank?.id ?? 'none'} onValueChange={setBank}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">{tr('noBankUseCash')}</SelectItem>{accounts.filter(a => a.kind !== 'cash' && !a.archived).map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
    </div>
    {q.isError ? <p role="alert" className="text-destructive">{tr(moneyError(q.error))}</p> : q.isPending ? <Skeleton className="h-24" /> : <>
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-6">
        {[['opening', q.data.opening], ['totalIn', q.data.total_in], ['g_income', (q.data.by_kind.sale_in ?? 0) + (q.data.by_kind.sale_void ?? 0)], ['g_expense', -((q.data.by_kind.expense_out ?? 0) + (q.data.by_kind.expense_reversal ?? 0) + (q.data.by_kind.supplier_payment ?? 0))], ['g_withdrawal', -((q.data.by_kind.payout ?? 0) + (q.data.by_kind.payout_reversal ?? 0))], ['closing', q.data.closing]].map(([k, v]) =>
          <Card key={k as string}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{tr(k as string)}</p><p className="text-lg font-semibold">{money(v as number)}</p></CardContent></Card>)}
      </div>
      <BalanceExplanation ledger={q.data} />
      <p className="text-sm text-muted-foreground">{tr('totalOut')}: {money(q.data.total_out)}</p>
      <Table><TableHeader><TableRow><TableHead>{tr('date')}</TableHead><TableHead>{tr('kind')}</TableHead><TableHead>{tr('note')}</TableHead><TableHead>{tr('recordedBy')}</TableHead><TableHead>{tr('amount')}</TableHead><TableHead>{tr('runningBalance')}</TableHead></TableRow></TableHeader>
        <TableBody>{!q.data.rows.length ? <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{tr('empty')}</TableCell></TableRow> : q.data.rows.map(r => <TableRow key={r.id}>
          <TableCell><bdi>{appDate(r.occurred_on, i18n.language)}</bdi></TableCell>
          <TableCell>{tr(`m_${r.kind}`)}{r.reversed && <Badge variant="outline" className="ms-2">{tr('reversed')}</Badge>}</TableCell>
          <TableCell className="max-w-xs truncate">{r.note ?? '—'}</TableCell><TableCell>{r.by ?? tr('automatic')}</TableCell>
          <TableCell className={r.amount < 0 ? 'text-destructive' : 'text-primary'}><bdi>{r.amount > 0 ? '+' : ''}{Number(r.amount).toLocaleString(i18n.language, { maximumFractionDigits: 2 })}</bdi></TableCell>
          <TableCell className="font-medium">{money(r.balance)}</TableCell></TableRow>)}</TableBody></Table>
      <div className="flex items-center justify-end gap-2"><Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(p => p - 1)}>{tr('prev')}</Button><span className="text-sm"><bdi>{page + 1} / {Math.max(1, Math.ceil(q.data.count / 50))}</bdi></span><Button size="sm" variant="outline" disabled={(page + 1) * 50 >= q.data.count} onClick={() => setPage(p => p + 1)}>{tr('next')}</Button></div>
    </>}
  </section>;
}
