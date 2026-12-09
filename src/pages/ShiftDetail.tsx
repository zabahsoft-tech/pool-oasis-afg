import { appDateTime } from '@/lib/dates/calendar';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useShiftReview } from '@/lib/pos/useShiftReview';
import { ShiftReview } from '@/components/pos/ShiftReview';
export default function ShiftDetail() {
  const {id} = useParams(); const {t,i18n} = useTranslation();
  const query = useShiftReview(id ?? null);
  return <div className="space-y-6">
    <Button asChild variant="ghost"><Link to="/app/shifts"><ArrowLeft className="h-4 w-4 rtl:rotate-180" />{t('shifts.back')}</Link></Button>
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">{t('shifts.details')}</h1>{query.data && <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground mt-1"><bdi>{appDateTime(new Date(query.data.shift.opened_at), i18n.language)}</bdi><span>·</span><Badge variant="outline">{t(`shifts.${query.data.shift.status}`)}</Badge><bdi>{query.data.shift.id.slice(0,8)}</bdi></div>}</div><Button variant="outline" disabled={query.isFetching} onClick={()=>query.refetch()}><RefreshCw className="h-4 w-4" />{t('shifts.updated')}</Button></header>
    {query.isError ? <div role="alert" className="border border-destructive/40 rounded-lg p-4 text-destructive">{t('shifts.error')}</div> : query.isPending ? <Skeleton className="h-64 w-full" /> : query.data ? <ShiftReview data={query.data} onChanged={()=>query.refetch()} /> : null}
  </div>;
}
