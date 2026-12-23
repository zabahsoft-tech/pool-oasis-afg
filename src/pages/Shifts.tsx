import { appDateTime } from '@/lib/dates/calendar';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Eye, RefreshCw, ShoppingCart } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { overagePending } from '@/lib/pos/shiftOverage';
export default function Shifts() {
  const {t,i18n} = useTranslation(); const {tenant,canManageAccounting} = useAuth();
  const [status,setStatus]=useState('all'); const [from,setFrom]=useState(''); const [to,setTo]=useState(''); const [page,setPage]=useState(0);
  const query=useQuery({queryKey:['shift-history',tenant?.id,status,from,to,page],enabled:!!tenant,queryFn:async()=>{
    if (!tenant) throw new Error('tenant_required');
    let request=supabase.from('cashbox_sessions').select('*',{count:'exact'}).eq('tenant_id',tenant.id).order('opened_at',{ascending:false}).order('id').range(page*25,page*25+24);
    if(status!=='all') request=request.eq('status',status as 'open'|'closed');
    if(from) request=request.gte('opened_at',new Date(`${from}T00:00:00`).toISOString());
    if(to) {const end=new Date(`${to}T00:00:00`); end.setDate(end.getDate()+1); request=request.lt('opened_at',end.toISOString());}
    const {data,error,count}=await request; if(error) throw error;
    const ids=[...new Set((data??[]).map(s=>s.operator_id))];
    const profiles=ids.length ? await supabase.from('profiles').select('id,full_name').in('id',ids) : {data:[]};
    const names=new Map((profiles.data??[]).map(p=>[p.id,p.full_name]));
    return {rows:(data??[]).map(s=>({...s,operatorName:names.get(s.operator_id)})),count:count??0};
  }});
  const money=(n:number|null)=><bdi>{n===null?'—':`${n.toLocaleString(i18n.language)} ؋`}</bdi>;
  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">{t('shifts.title')}</h1><div className="flex gap-2"><Button variant="outline" disabled={query.isFetching} onClick={()=>query.refetch()} aria-label={t('shifts.updated')}><RefreshCw className="h-4 w-4" /></Button>{canManageAccounting && <Button asChild><Link to="/app/pos"><ShoppingCart className="h-4 w-4" />{t('nav.pos')}</Link></Button>}</div></header>
    <div className="grid sm:grid-cols-3 gap-3 border-y py-4"><div className="space-y-2"><Label>{t('common.status')}</Label><Select value={status} onValueChange={v=>{setStatus(v);setPage(0);}}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['all','open','closed'].map(s=><SelectItem key={s} value={s}>{t(`shifts.${s}`)}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="shift-from">{t('shifts.from')}</Label><Input id="shift-from" type="date" value={from} onChange={e=>{setFrom(e.target.value);setPage(0);}} /></div><div className="space-y-2"><Label htmlFor="shift-to">{t('shifts.to')}</Label><Input id="shift-to" type="date" value={to} min={from} onChange={e=>{setTo(e.target.value);setPage(0);}} /></div></div>
    {query.isError ? <div role="alert" className="text-destructive">{t('shifts.error')}</div> : query.isPending ? <Skeleton className="h-64 w-full" /> : <Table><TableHeader><TableRow><TableHead>{t('shifts.operator')}</TableHead><TableHead>{t('shifts.period')}</TableHead><TableHead>{t('common.status')}</TableHead><TableHead>{t('shifts.expected')}</TableHead><TableHead>{t('shifts.counted')}</TableHead><TableHead>{t('shifts.mismatch')}</TableHead><TableHead>{t('shifts.review')}</TableHead></TableRow></TableHeader><TableBody>{query.data?.rows.map(shift=><TableRow key={shift.id}><TableCell className="whitespace-normal">{shift.operatorName??t('shifts.unknown')}<p className="text-xs text-muted-foreground"><bdi>{shift.id.slice(0,8)}</bdi></p></TableCell><TableCell><bdi>{appDateTime(new Date(shift.opened_at), i18n.language)}</bdi><p className="text-xs text-muted-foreground"><bdi>{shift.closed_at?appDateTime(new Date(shift.closed_at), i18n.language):'—'}</bdi></p></TableCell><TableCell><Badge variant={shift.status==='open'?'secondary':'outline'}>{t(`shifts.${shift.status}`)}</Badge></TableCell><TableCell>{money(shift.expected_cash)}</TableCell><TableCell>{money(shift.closing_amount)}</TableCell><TableCell className={shift.variance?'text-destructive':''}>{money(shift.variance)}{overagePending(shift)&&<p className="text-xs whitespace-normal">{t('shifts.overageHeld')}</p>}</TableCell><TableCell><Button asChild variant="outline" size="sm"><Link to={`/app/shifts/${shift.id}`}><Eye className="h-4 w-4" />{t('shifts.review')}</Link></Button></TableCell></TableRow>)}{!query.data?.rows.length && <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">{t('shifts.empty')}</TableCell></TableRow>}</TableBody></Table>}
    <footer className="flex flex-wrap justify-between items-center gap-3"><bdi className="text-sm text-muted-foreground">{query.data?.count??0}</bdi><div className="flex items-center gap-3"><Button variant="outline" disabled={page===0||query.isFetching} onClick={()=>setPage(p=>p-1)}>{t('shifts.previous')}</Button><bdi>{page+1}</bdi><Button variant="outline" disabled={query.isFetching||(page+1)*25>=(query.data?.count??0)} onClick={()=>setPage(p=>p+1)}>{t('shifts.next')}</Button></div></footer>
  </div>;
}
