import { appDate , calendarFor } from '@/lib/dates/calendar';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { statementBalances, type StatementEvent } from '@/lib/partners/explain';
import type { Partner } from '@/lib/partners/model';
import { Button } from '@/components/ui/button';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { partnerPeriodLabel } from '@/lib/partners/monthLabel';

export function PartnerStatement({ partner, tenantId }: { partner: Partner; tenantId: string }) {
  const { t, i18n } = useTranslation();
  const tr = (key: string) => t(`financeClarity.${key}`);
  const [page, setPage] = useState(0);
  const money = (n: number) => <bdi>{Number(n).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  const q = useQuery({ queryKey: ['partners', 'statement', tenantId, partner.id, i18n.language, calendarFor(i18n.language)], refetchInterval: 30000, queryFn: async () => {
    // Page each source independently; no headline or running balance uses a capped list.
    const [credits, payments] = await Promise.all([
      (async () => {
        const events: StatementEvent[] = [];
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await supabase.from('partner_distribution_shares').select('id, amount, share_percentage, created_at, partner_distributions!inner(period_start, period_end, distributed)').eq('tenant_id', tenantId).eq('partner_id', partner.id).order('created_at').order('id').range(offset, offset + 499);
          if (error) throw error;
          for (const row of data ?? []) {
            const month = row.partner_distributions;
            events.push({ id: row.id, at: row.created_at, kind: 'dividend', amount: Number(row.amount), share: Number(row.share_percentage), distributed: Number(month.distributed), period: partnerPeriodLabel(month.period_start, month.period_end, i18n.language) });
          }
          if (!data || data.length < 500) break;
        }
        return events;
      })(),
      (async () => {
        const events: StatementEvent[] = [];
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await supabase.from('partner_payouts').select('id, amount, paid_at, reference, reversed_at, reversal_reason').eq('tenant_id', tenantId).eq('partner_id', partner.id).order('paid_at').order('id').range(offset, offset + 499);
          if (error) throw error;
          for (const row of data ?? []) {
            events.push({ id: row.id, at: row.paid_at, kind: 'payment', amount: -Number(row.amount), reference: row.reference });
            if (row.reversed_at) events.push({ id: `${row.id}-reversal`, at: row.reversed_at, kind: 'reversal', amount: Number(row.amount), reference: row.reversal_reason });
          }
          if (!data || data.length < 500) break;
        }
        return events;
      })(),
    ]);
    return statementBalances([...credits, ...payments]);
  } });
  const rows = [...(q.data ?? [])].reverse();
  const earned = rows.filter(r => r.kind === 'dividend').reduce((n, r) => n + r.amount, 0);
  const paid = 0 - rows.filter(r => r.kind !== 'dividend').reduce((n, r) => n + r.amount, 0);
  const pages = Math.max(1, Math.ceil(rows.length / 25));
  const currentPage = Math.min(page, pages - 1);
  return <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto" dir={i18n.dir()}>
    <DialogHeader><DialogTitle>{tr('statement')} · {partner.full_name}</DialogTitle><DialogDescription>{tr('partnerHint')}</DialogDescription></DialogHeader>
    {q.isPending ? <Skeleton className="h-48" /> : q.isError ? <div role="alert" className="space-y-3"><p>{tr('failed')}</p><Button variant="outline" onClick={() => q.refetch()}>{tr('retry')}</Button></div> : <>
      <dl className="grid gap-4 sm:grid-cols-3 border-y py-4">{[['earned', earned], ['paid', paid], ['remaining', rows[0]?.balance ?? 0]].map(([key, value]) => <div key={String(key)}><dt className="text-sm text-muted-foreground">{tr(String(key))}</dt><dd className="font-semibold text-lg mt-1">{money(Number(value))}</dd></div>)}</dl>
      <div className="sm:hidden divide-y">
        {!rows.length && <p className="py-8 text-center text-muted-foreground">{tr('noRecords')}</p>}
        {rows.slice(currentPage * 25, (currentPage + 1) * 25).map(row => <article key={row.id} className="py-4 space-y-2">
          <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{tr(row.kind)}</h3><bdi className="text-xs text-muted-foreground">{appDate(new Date(row.at), i18n.language, { timeZone: 'UTC' })}</bdi></div>
          {row.period && <p className="text-xs text-muted-foreground"><bdi>{row.period}</bdi></p>}
          {row.kind === 'dividend' && <p className="text-xs text-muted-foreground leading-relaxed">{t('financeClarity.allocation', { total: Number(row.distributed).toLocaleString(i18n.language), share: Number(row.share).toLocaleString(i18n.language), amount: row.amount.toLocaleString(i18n.language) })}</p>}
          {row.reference && <p className="text-xs text-muted-foreground break-words">{row.reference}</p>}
          <dl className="space-y-2 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>{tr('amount')}</dt><dd className={row.amount < 0 ? 'text-destructive' : 'text-primary'}>{money(row.amount)}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>{tr('balance')}</dt><dd className="font-semibold">{money(row.balance)}</dd></div></dl>
        </article>)}
      </div>
      <div className="hidden sm:block"><Table><TableHeader><TableRow><TableHead>{tr('date')}</TableHead><TableHead>{tr('event')}</TableHead><TableHead>{tr('amount')}</TableHead><TableHead>{tr('balance')}</TableHead></TableRow></TableHeader><TableBody>
        {!rows.length ? <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">{tr('noRecords')}</TableCell></TableRow> : rows.slice(currentPage * 25, (currentPage + 1) * 25).map(row => <TableRow key={row.id}>
          <TableCell><bdi>{appDate(new Date(row.at), i18n.language, { timeZone: 'UTC' })}</bdi></TableCell>
          <TableCell className="min-w-48 whitespace-normal"><p className="font-medium">{tr(row.kind)}</p>{row.period && <p className="text-xs text-muted-foreground"><bdi>{row.period}</bdi></p>}{row.kind === 'dividend' && <p className="text-xs text-muted-foreground mt-1">{t('financeClarity.allocation', { total: Number(row.distributed).toLocaleString(i18n.language), share: Number(row.share).toLocaleString(i18n.language), amount: row.amount.toLocaleString(i18n.language) })}</p>}{row.reference && <p className="text-xs text-muted-foreground break-words">{row.reference}</p>}</TableCell>
          <TableCell className={row.amount < 0 ? 'text-destructive' : 'text-primary'}>{money(row.amount)}</TableCell><TableCell className="font-semibold">{money(row.balance)}</TableCell>
        </TableRow>)}
      </TableBody></Table></div>
      <div className="flex flex-wrap justify-end items-center gap-3"><Button variant="outline" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{tr('prev')}</Button><bdi>{currentPage + 1} / {pages}</bdi><Button variant="outline" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>{tr('next')}</Button></div>
    </>}
  </DialogContent>;
}