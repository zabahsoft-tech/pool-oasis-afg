import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useShiftReview } from '@/lib/pos/useShiftReview';
import { validClosingAmount } from '@/lib/pos/shiftReview';
import { ShiftReview } from './ShiftReview';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Skeleton } from '@/components/ui/skeleton';
export function CloseShiftReview({id,onClose}:{id:string;onClose:()=>void}) {
  const {t,i18n}=useTranslation(); const qc=useQueryClient(); const query=useShiftReview(id);
  const [counted,setCounted]=useState(''); const [reviewed,setReviewed]=useState(false);
  const close=useMutation({retry:false,mutationFn:async()=>{
    if(!reviewed||!validClosingAmount(counted)||!query.data) throw new Error(t('shifts.invalid'));
    const previous=JSON.stringify(query.data);
    const fresh=await query.refetch();
    if(fresh.isError||!fresh.data) throw new Error(t('shifts.error'));
    if(JSON.stringify(fresh.data)!==previous){setReviewed(false);throw new Error(t('shifts.changed'));}
    const {data,error}=await supabase.rpc('close_shift',{_session_id:id,_closing_amount:Number(counted)});
    if(error) throw error; return data;
  },onSuccess:data=>{
    toast.success(`${t('pos.shiftClosed')} · ${t('pos.variance')}: ${data?.variance??0} ؋`);
    for(const key of ['my-shift','shift-sales','shift-review','shift-history','payments','cashbox','reports','pnl']) qc.invalidateQueries({queryKey:[key]});
    onClose();
  },onError:(e:Error)=>toast.error(e.message)});
  const valid=validClosingAmount(counted);
  return <Dialog open onOpenChange={open=>{if(!open&&!close.isPending)onClose();}}><DialogContent className="sm:max-w-4xl max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{t('shifts.reviewed')}</DialogTitle></DialogHeader>
    {query.isPending?<Skeleton className="h-64" />:query.isError?<div role="alert" className="space-y-3 text-destructive"><p>{t('shifts.error')}</p><Button variant="outline" onClick={()=>query.refetch()}>{t('shifts.updated')}</Button></div>:query.data?<><ShiftReview data={query.data} onChanged={()=>{setReviewed(false);query.refetch();}} />
      <Button variant="link" asChild><Link to={`/app/shifts/${id}`}>{t('shifts.details')}</Link></Button>
      <div className="border-t pt-4 space-y-4"><div className="grid sm:grid-cols-2 gap-4"><div className="space-y-2"><Label htmlFor="closing-cash">{t('shifts.counted')} (؋)</Label><Input id="closing-cash" type="number" min="0" step="1" value={counted} onChange={e=>setCounted(e.target.value)} aria-invalid={counted!==''&&!valid} />{counted!==''&&!valid&&<p className="text-xs text-destructive">{t('shifts.invalid')}</p>}</div><div className="self-center text-sm"><span className="text-muted-foreground">{t('shifts.mismatch')}: </span><bdi className={valid&&Number(counted)!==query.data.summary.expectedCash?'text-destructive font-semibold':'font-semibold'}>{valid?(Number(counted)-query.data.summary.expectedCash).toLocaleString(i18n.language)+' ؋':'—'}</bdi></div></div>
      {valid&&Number(counted)>query.data.summary.expectedCash&&<p role="status" className="text-sm text-muted-foreground">{t('shifts.overageHint')}</p>}
      <div className="flex items-center gap-2"><Checkbox id="shift-reviewed" checked={reviewed} onCheckedChange={v=>setReviewed(v===true)} /><Label htmlFor="shift-reviewed">{t('shifts.confirm')}</Label></div></div>
    </>:null}
    <DialogFooter><Button variant="outline" onClick={onClose} disabled={close.isPending}>{t('common.cancel')}</Button><Button disabled={!reviewed||!valid||!query.data||query.isError||query.isFetching||close.isPending} onClick={()=>close.mutate()}>{t('shifts.close')}</Button></DialogFooter>
  </DialogContent></Dialog>;
}
