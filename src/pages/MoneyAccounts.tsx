import { useState } from 'react';
import { appDate } from '@/lib/dates/calendar';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ArrowLeftRight, Banknote, Building2, Landmark, Plus, RefreshCw, Scale, Undo2, Wallet } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { HowItWorks } from '@/components/accounts/HowItWorks';
import { CashLedger } from '@/components/accounts/CashLedger';
import { canMove, moneyError, useMoneyAccounts, type AccountKind, type MoneyAccount, type Movement } from '@/lib/partners/accounts';

const icons = { cash: Wallet, bank: Landmark, sarrafi: Building2, other: Banknote };
type Modal = null | 'add' | 'transfer' | { adjust: MoneyAccount } | { reverse: Movement } | { edit: MoneyAccount };

export default function MoneyAccounts() {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const { overview, refresh, tenant } = useMoneyAccounts();
  const [modal, setModal] = useState<Modal>(null); const [filter, setFilter] = useState('all');
  const accounts = overview.data?.accounts ?? []; const active = accounts.filter(a => !a.archived);
  const canEdit = !!overview.data?.can_manage && !overview.data?.read_only;
  const money = (n: number) => <bdi>{Number(n).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  const movements = useQuery({ queryKey: ['money-movements', tenant?.id, filter], enabled: !!tenant, queryFn: async () => {
    let q = supabase.from('money_movements').select('*').eq('tenant_id', tenant!.id).order('created_at', { ascending: false }).limit(200);
    if (filter !== 'all') q = q.eq('account_id', filter);
    const { data, error } = await q; if (error) throw error; return data as unknown as Movement[];
  } });
  const done = () => { setModal(null); refresh(); toast.success(tr('saved')); };
  const name = (id: string) => accounts.find(a => a.id === id)?.name ?? '—';

  return <div className="space-y-6" dir={i18n.dir()}>
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">{tr('title')}</h1><p className="text-sm text-muted-foreground mt-1">{tr('subtitle')}</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="outline" size="icon" aria-label="refresh" disabled={overview.isFetching} onClick={refresh}><RefreshCw className="h-4 w-4" /></Button>
        <Button variant="outline" disabled={!canEdit || active.length < 2} onClick={() => setModal('transfer')}><ArrowLeftRight className="h-4 w-4" />{tr('transfer')}</Button>
        <Button disabled={!canEdit} onClick={() => setModal('add')}><Plus className="h-4 w-4" />{tr('addAccount')}</Button></div></header>
    <HowItWorks />
    {overview.data && !overview.data.can_manage && <p className="text-sm text-muted-foreground">{tr('viewOnly')}</p>}
    {overview.data?.read_only && <p role="alert" className="text-sm text-destructive">{tr('plan_expired_read_only')}</p>}
    {overview.isError ? <p role="alert" className="text-destructive">{tr(moneyError(overview.error))}</p> : overview.isPending ? <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[0,1,2,3].map(n => <Skeleton key={n} className="h-32" />)}</div> : <>
      <div className="flex items-baseline gap-3 border-y py-4"><span className="text-muted-foreground">{tr('total')}</span><span className="text-2xl font-semibold text-primary">{money(active.reduce((s, a) => s + Number(a.balance), 0))}</span></div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{accounts.map(a => { const Icon = icons[a.kind]; return <Card key={a.id} className={a.archived ? 'opacity-60' : ''}><CardContent className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-2"><div className="flex items-center gap-3 min-w-0"><span className="rounded-md bg-primary/10 p-2 text-primary"><Icon className="h-5 w-5" /></span><div className="min-w-0"><h2 className="font-semibold break-words">{a.name}</h2><p className="text-xs text-muted-foreground">{tr(`k_${a.kind}`)}{a.account_number && <> · <bdi>{a.account_number}</bdi></>}</p></div></div>{a.archived && <Badge variant="outline">{tr('archived')}</Badge>}</div>
        <p className="text-xl font-semibold">{money(a.balance)}</p>
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!canEdit || a.archived} onClick={() => setModal({ adjust: a })}><Scale className="h-4 w-4" />{tr('adjust')}</Button><Button size="sm" variant="ghost" disabled={!canEdit} onClick={() => setModal({ edit: a })}>{a.archived ? tr('unarchive') : tr('archive')}</Button><Button size="sm" variant="ghost" onClick={() => setFilter(a.id)}>{tr('history')}</Button></div>
      </CardContent></Card>; })}</div>
      <CashLedger accounts={accounts} canEdit={canEdit} onChanged={refresh} />
      <section className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">{tr('history')}</h2><Select value={filter} onValueChange={setFilter}><SelectTrigger className="w-56"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">{tr('allAccounts')}</SelectItem>{accounts.map(a => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}</SelectContent></Select></div>
        <Table><TableHeader><TableRow><TableHead>{tr('date')}</TableHead><TableHead>{tr('name')}</TableHead><TableHead>{tr('kind')}</TableHead><TableHead>{tr('amount')}</TableHead><TableHead>{tr('note')}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{movements.isPending ? <TableRow><TableCell colSpan={6}><Skeleton className="h-8" /></TableCell></TableRow> : !movements.data?.length ? <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{tr('empty')}</TableCell></TableRow> : movements.data.map(m => <TableRow key={m.id}>
            <TableCell><bdi>{appDate(m.occurred_on, i18n.language)}</bdi></TableCell><TableCell>{name(m.account_id)}</TableCell><TableCell>{tr(`m_${m.kind}`)}{m.reversed_at && <Badge variant="outline" className="ms-2">{tr('reversed')}</Badge>}</TableCell>
            <TableCell className={Number(m.amount) < 0 ? 'text-destructive' : 'text-primary'}><bdi>{Number(m.amount) > 0 ? '+' : ''}{Number(m.amount).toLocaleString(i18n.language)}</bdi></TableCell><TableCell className="whitespace-normal max-w-xs">{m.note}</TableCell>
            <TableCell>{canEdit && !m.reversed_at && !['reversal', 'payout', 'payout_reversal'].includes(m.kind) && <Button size="sm" variant="ghost" onClick={() => setModal({ reverse: m })}><Undo2 className="h-4 w-4" />{tr('reverse')}</Button>}</TableCell></TableRow>)}</TableBody></Table></section>
    </>}
    <Dialog open={!!modal} onOpenChange={o => { if (!o) setModal(null); }}>
      {modal === 'add' && <AddAccount onDone={done} />}
      {modal === 'transfer' && <Transfer accounts={active} onDone={done} />}
      {modal && typeof modal === 'object' && 'adjust' in modal && <Adjust account={modal.adjust} onDone={done} />}
      {modal && typeof modal === 'object' && 'reverse' in modal && <Reverse movement={modal.reverse} onDone={done} />}
      {modal && typeof modal === 'object' && 'edit' in modal && <Archive account={modal.edit} onDone={done} />}
    </Dialog>
  </div>;
}

function useAction(fn: () => PromiseLike<{ error: unknown }>, onDone: () => void) {
  const [error, setError] = useState('');
  const m = useMutation({ retry: false, mutationFn: async () => { const { error } = await fn(); if (error) throw error; }, onSuccess: onDone, onError: e => setError(moneyError(e)) });
  return { run: () => { setError(''); m.mutate(); }, busy: m.isPending, error };
}
const today = () => new Date().toISOString().slice(0, 10);

function AddAccount({ onDone }: { onDone: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const [name, setName] = useState(''); const [kind, setKind] = useState<AccountKind>('bank'); const [num, setNum] = useState(''); const [opening, setOpening] = useState('0'); const [rid] = useState(() => crypto.randomUUID());
  const a = useAction(() => supabase.rpc('create_money_account', { _name: name, _kind: kind, _number: num, _opening: Number(opening), _request_id: rid }), onDone);
  return <DialogContent dir={i18n.dir()}><DialogHeader><DialogTitle>{tr('addAccount')}</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); a.run(); }}><fieldset disabled={a.busy} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="acc-kind">{tr('kind')}</Label><Select value={kind} onValueChange={v => setKind(v as AccountKind)}><SelectTrigger id="acc-kind"><SelectValue /></SelectTrigger><SelectContent>{(['cash', 'bank', 'sarrafi', 'other'] as const).map(k => <SelectItem key={k} value={k}>{tr(`k_${k}`)}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="acc-name">{tr('name')}</Label><Input id="acc-name" required maxLength={120} value={name} onChange={e => setName(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="acc-num">{tr('number')}</Label><Input id="acc-num" dir="ltr" maxLength={80} value={num} onChange={e => setNum(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="acc-open">{tr('opening')} (AFN)</Label><Input id="acc-open" type="number" min="0" step="0.01" value={opening} onChange={e => setOpening(e.target.value)} /></div>
    </fieldset>{a.error && <p role="alert" className="text-sm text-destructive">{tr(a.error)}</p>}<DialogFooter><Button type="submit" disabled={a.busy || !name.trim()}>{tr('save')}</Button></DialogFooter></form></DialogContent>;
}

function Transfer({ accounts, onDone }: { accounts: MoneyAccount[]; onDone: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const [from, setFrom] = useState(accounts[0]?.id ?? ''); const [to, setTo] = useState(accounts[1]?.id ?? ''); const [amount, setAmount] = useState(''); const [fee, setFee] = useState(''); const [on, setOn] = useState(today()); const [note, setNote] = useState(''); const [rid] = useState(() => crypto.randomUUID());
  const src = accounts.find(a => a.id === from); const ok = from !== to && !!src && canMove(Number(src.balance), Number(amount), Number(fee || 0));
  const a = useAction(() => supabase.rpc('transfer_funds', { _from: from, _to: to, _amount: Number(amount), _fee: Number(fee || 0), _on: on, _note: note, _request_id: rid }), onDone);
  return <DialogContent dir={i18n.dir()}><DialogHeader><DialogTitle>{tr('transfer')}</DialogTitle></DialogHeader>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); a.run(); }}><fieldset disabled={a.busy} className="grid sm:grid-cols-2 gap-4">
      {([['from', from, setFrom], ['to', to, setTo]] as const).map(([k, v, set]) => <div key={k} className="space-y-2"><Label>{tr(k)}</Label><Select value={v} onValueChange={set}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{accounts.map(x => <SelectItem key={x.id} value={x.id}>{x.name} ({Number(x.balance).toLocaleString(i18n.language)})</SelectItem>)}</SelectContent></Select></div>)}
      <div className="space-y-2"><Label htmlFor="tr-amount">{tr('amount')} (AFN)</Label><Input id="tr-amount" type="number" min="0.01" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="tr-fee">{tr('fee')}</Label><Input id="tr-fee" type="number" min="0" step="0.01" value={fee} onChange={e => setFee(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="tr-date">{tr('date')}</Label><Input id="tr-date" type="date" max={today()} required value={on} onChange={e => setOn(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="tr-note">{tr('note')}</Label><Input id="tr-note" maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></div>
    </fieldset>{amount && !ok && from !== to && <p className="text-sm text-destructive">{tr('money_insufficient')}</p>}{a.error && <p role="alert" className="text-sm text-destructive">{tr(a.error)}</p>}<DialogFooter><Button type="submit" disabled={a.busy || !ok}><ArrowLeftRight className="h-4 w-4" />{tr('transfer')}</Button></DialogFooter></form></DialogContent>;
}

function Adjust({ account, onDone }: { account: MoneyAccount; onDone: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const [dir, setDir] = useState<'in' | 'out'>('in'); const [amount, setAmount] = useState(''); const [on, setOn] = useState(today()); const [reason, setReason] = useState(''); const [rid] = useState(() => crypto.randomUUID());
  const signed = dir === 'in' ? Number(amount) : -Number(amount); const ok = Number(amount) > 0 && reason.trim().length >= 3 && (dir === 'in' || canMove(Number(account.balance), Number(amount)));
  const a = useAction(() => supabase.rpc('adjust_account', { _account: account.id, _amount: signed, _on: on, _reason: reason, _request_id: rid }), onDone);
  return <DialogContent dir={i18n.dir()}><DialogHeader><DialogTitle>{tr('adjust')} · {account.name}</DialogTitle><DialogDescription>{tr('balance')}: <bdi>{Number(account.balance).toLocaleString(i18n.language)} AFN</bdi></DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); a.run(); }}><fieldset disabled={a.busy} className="space-y-4">
      <div className="flex gap-2">{(['in', 'out'] as const).map(d => <Button key={d} type="button" variant={dir === d ? 'default' : 'outline'} onClick={() => setDir(d)}>{tr(d === 'in' ? 'deposit' : 'withdraw')}</Button>)}</div>
      <div className="space-y-2"><Label htmlFor="adj-amount">{tr('amount')} (AFN)</Label><Input id="adj-amount" type="number" min="0.01" step="0.01" required value={amount} onChange={e => setAmount(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="adj-date">{tr('date')}</Label><Input id="adj-date" type="date" max={today()} value={on} onChange={e => setOn(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="adj-reason">{tr('reason')}</Label><Input id="adj-reason" required minLength={3} maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div>
    </fieldset>{a.error && <p role="alert" className="text-sm text-destructive">{tr(a.error)}</p>}<DialogFooter><Button type="submit" disabled={a.busy || !ok}>{tr('save')}</Button></DialogFooter></form></DialogContent>;
}

function Reverse({ movement, onDone }: { movement: Movement; onDone: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const [reason, setReason] = useState('');
  const a = useAction(() => supabase.rpc('reverse_movement', { _id: movement.id, _reason: reason }), onDone);
  return <DialogContent dir={i18n.dir()}><DialogHeader><DialogTitle>{tr('reverse')}</DialogTitle><DialogDescription>{tr('reverseConfirm')}</DialogDescription></DialogHeader>
    <div className="space-y-2"><Label htmlFor="rev-reason">{tr('reason')}</Label><Input id="rev-reason" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div>
    {a.error && <p role="alert" className="text-sm text-destructive">{tr(a.error)}</p>}<DialogFooter><Button variant="destructive" disabled={a.busy || reason.trim().length < 3} onClick={a.run}><Undo2 className="h-4 w-4" />{tr('reverse')}</Button></DialogFooter></DialogContent>;
}

function Archive({ account, onDone }: { account: MoneyAccount; onDone: () => void }) {
  const { t, i18n } = useTranslation(); const tr = (k: string) => t(`moneyAccounts.${k}`);
  const [name, setName] = useState(account.name); const [num, setNum] = useState(account.account_number ?? '');
  const a = useAction(() => supabase.rpc('update_money_account', { _id: account.id, _name: name, _number: num, _archived: !account.archived }), onDone);
  const save = useAction(() => supabase.rpc('update_money_account', { _id: account.id, _name: name, _number: num, _archived: account.archived }), onDone);
  return <DialogContent dir={i18n.dir()}><DialogHeader><DialogTitle>{account.name}</DialogTitle></DialogHeader>
    <div className="space-y-4"><div className="space-y-2"><Label htmlFor="ed-name">{tr('name')}</Label><Input id="ed-name" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="ed-num">{tr('number')}</Label><Input id="ed-num" dir="ltr" value={num} onChange={e => setNum(e.target.value)} /></div></div>
    {(a.error || save.error) && <p role="alert" className="text-sm text-destructive">{tr(a.error || save.error)}</p>}
    <DialogFooter className="gap-2"><Button variant="outline" disabled={a.busy} onClick={a.run}>{account.archived ? tr('unarchive') : tr('archive')}</Button><Button disabled={save.busy || !name.trim()} onClick={save.run}>{tr('save')}</Button></DialogFooter></DialogContent>;
}
