import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { isCalendarMonth, partnerPeriodLabel } from '@/lib/partners/monthLabel';

export function PartnerMonths({ tenantId }: { tenantId: string }) {
  const { t, i18n } = useTranslation();
  const tr = (key: string) => t(`financeClarity.${key}`);
  const [page, setPage] = useState(0);
  const money = (value: number) => <bdi>{Number(value).toLocaleString(i18n.language, { maximumFractionDigits: 2 })} AFN</bdi>;
  const query = useQuery({
    queryKey: ['partners', 'months', tenantId, page], refetchInterval: 30000,
    queryFn: async () => {
      const { data, error, count } = await supabase.from('partner_distributions')
        .select('id, period_start, period_end, revenue, expenses, provision, net_profit, opening_retained, distributed, closing_retained, partner_distribution_shares(id, partner_name, share_percentage, amount)', { count: 'exact' })
        .eq('tenant_id', tenantId).order('period_end', { ascending: false }).order('id').range(page * 12, page * 12 + 11);
      if (error) throw error;
      return { rows: data ?? [], count: count ?? 0 };
    },
  });
  return <section className="space-y-4" aria-label={tr('monthsTitle')}>
    <header><h2 className="text-lg font-semibold">{tr('monthsTitle')}</h2><p className="text-sm text-muted-foreground mt-1">{tr('monthsHint')}</p></header>
    {query.isPending ? <Skeleton className="h-48" /> : query.isError ? <div role="alert" className="space-y-3"><p>{tr('failed')}</p><Button variant="outline" onClick={() => query.refetch()}>{tr('retry')}</Button></div> : !query.data.rows.length ? <p className="py-8 text-muted-foreground">{tr('noMonths')}</p> : <div className="divide-y border-y">
      {query.data.rows.map(month => <article key={month.id} className="py-5 space-y-4">
        <header className="flex flex-wrap justify-between items-start gap-2"><h3 className="font-semibold text-lg"><bdi>{partnerPeriodLabel(month.period_start, month.period_end, i18n.language)}</bdi></h3><Badge variant="outline">{tr(isCalendarMonth(month.period_start, month.period_end) ? 'declaredMonth' : 'historicalPeriod')}</Badge></header>
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3">{([
          ['revenue', month.revenue], ['costs', month.expenses], ['provision', month.provision], [month.net_profit < 0 ? 'loss' : 'profit', month.net_profit],
          ['retained', month.opening_retained], ['distributable', month.distributed], ['kept', month.closing_retained],
        ] as [string, number][]).map(([key, value]) => <div key={key}><dt className="text-sm text-muted-foreground">{tr(key)}</dt><dd className={`font-medium mt-1 ${value < 0 ? 'text-destructive' : ''}`}>{money(value)}</dd></div>)}</dl>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{month.partner_distribution_shares.map(share => <div key={share.id} className="border-s-2 border-primary ps-3 py-1 space-y-1"><div className="flex flex-wrap justify-between gap-2"><h4 className="font-medium break-words">{share.partner_name}</h4><bdi className="text-sm text-muted-foreground">{Number(share.share_percentage).toLocaleString(i18n.language)}%</bdi></div><p className="font-semibold">{money(share.amount)}</p><p className="text-xs text-muted-foreground">{tr('monthAllocated')}</p></div>)}</div>
        {month.distributed === 0 && <p className="text-sm text-muted-foreground">{tr('zeroMonth')}</p>}
      </article>)}
    </div>}
    {(query.data?.count ?? 0) > 12 && <footer className="flex flex-wrap justify-end items-center gap-3"><Button variant="outline" disabled={page === 0 || query.isFetching} onClick={() => setPage(p => p - 1)}>{tr('prev')}</Button><bdi>{page + 1}</bdi><Button variant="outline" disabled={query.isFetching || (page + 1) * 12 >= (query.data?.count ?? 0)} onClick={() => setPage(p => p + 1)}>{tr('next')}</Button></footer>}
  </section>;
}