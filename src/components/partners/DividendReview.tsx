import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Calculator } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { partnerError, splitDividend, type DistributionPreview } from '@/lib/partners/model';
export function DividendReview({nextStart,onSaved}:{nextStart:string|null;onSaved:()=>void}) {
  const {t,i18n}=useTranslation();const tr=(key:string)=>t(`partners.${key}`);
  const today=new Date().toISOString().slice(0,10);const yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
  const first=new Date();first.setUTCMonth(first.getUTCMonth()-1,1);
  const [start,setStart]=useState(nextStart??first.toISOString().slice(0,10));const [end,setEnd]=useState(yesterday);
  const [provision,setProvision]=useState('0');const [reserve,setReserve]=useState('0');const [notes,setNotes]=useState('');const [accepted,setAccepted]=useState(false);const [requestId]=useState(()=>crypto.randomUUID());
  const [preview,setPreview]=useState<DistributionPreview|null>(null);const [error,setError]=useState('');
  const clear=()=>{setPreview(null);setAccepted(false);setError('');};
  const review=useMutation({retry:false,mutationFn:async()=>{const {data,error}=await supabase.rpc('preview_partner_distribution',{_start:start,_end:end,_provision:Number(provision),_reserve:Number(reserve)});if(error)throw error;return data as unknown as DistributionPreview;},onSuccess:data=>{setPreview(data);setAccepted(false);},onError:e=>{setPreview(null);setError(partnerError(e));}});
  const declare=useMutation({retry:false,mutationFn:async()=>{if(!preview||!accepted)throw new Error('partner_review_changed');const {error}=await supabase.rpc('declare_partner_distribution',{_start:preview.start,_end:preview.end,_provision:preview.provision,_reserve:preview.reserve,_expected:preview as unknown as Json,_request_id:requestId,_notes:notes});if(error)throw error;},onSuccess:()=>{toast.success(tr('declared'));onSaved();},onError:e=>{const key=partnerError(e);setError(key);if(key==='partner_review_changed'){setPreview(null);setAccepted(false);}}});
  const money=(n:number)=><bdi>{n.toLocaleString(i18n.language,{maximumFractionDigits:2})} AFN</bdi>;
  const amounts=preview?new Map(splitDividend(preview.distributed,preview.partners).map(p=>[p.id,p.amount])):new Map<string,number>();
  const busy=review.isPending||declare.isPending;
  return <DialogContent dir={i18n.dir()} className="max-w-3xl max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{tr('distribute')}</DialogTitle><DialogDescription>{tr('reviewHint')}</DialogDescription></DialogHeader>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();setError('');review.mutate();}}><fieldset disabled={busy} className="grid sm:grid-cols-2 gap-4">
      <div className="space-y-2"><Label htmlFor="dividend-from">{tr('from')}</Label><Input id="dividend-from" type="date" required value={start} min={nextStart??undefined} max={end} onChange={e=>{setStart(e.target.value);clear();}} /></div>
      <div className="space-y-2"><Label htmlFor="dividend-to">{tr('to')}</Label><Input id="dividend-to" type="date" required value={end} min={start} max={yesterday} onChange={e=>{setEnd(e.target.value);clear();}} /></div>
      <div className="space-y-2"><Label htmlFor="dividend-provision">{tr('provision')} (AFN)</Label><Input id="dividend-provision" type="number" min="0" step="0.01" required value={provision} onChange={e=>{setProvision(e.target.value);clear();}} /></div>
      <div className="space-y-2"><Label htmlFor="dividend-reserve">{tr('reserve')}</Label><Input id="dividend-reserve" type="number" min="0" max="100" step="0.01" required value={reserve} onChange={e=>{setReserve(e.target.value);clear();}} /></div>
    </fieldset><p className="text-xs text-muted-foreground">{tr('periodHint')}</p><Button type="submit" variant="outline" disabled={busy||!start||!end||end>=today}><Calculator className="h-4 w-4" />{tr('review')}</Button></form>
    {preview&&<section className="space-y-4 border-t pt-4"><dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3">{(['revenue','expenses','provision','profit','opening_retained','distributed','closing_retained'] as const).map(key=><div key={key} className="flex flex-wrap justify-between gap-2 text-sm"><dt className="text-muted-foreground">{tr(({opening_retained:'opening',distributed:'distributable',closing_retained:'closing'} as Record<string,string>)[key]??key)}</dt><dd className={key==='distributed'?'font-semibold text-primary':'font-medium'}>{money(preview[key])}</dd></div>)}</dl>
      {preview.profit<0&&<p className="text-sm text-destructive">{tr('lossHint')}</p>}
      <Table><TableHeader><TableRow><TableHead>{tr('partner')}</TableHead><TableHead>{tr('share')}</TableHead><TableHead>{tr('allocation')}</TableHead></TableRow></TableHeader><TableBody>{preview.partners.map(p=><TableRow key={p.id}><TableCell className="whitespace-normal">{p.name}</TableCell><TableCell><bdi>{p.share}%</bdi></TableCell><TableCell>{money(amounts.get(p.id)??0)}</TableCell></TableRow>)}</TableBody></Table>
      <div className="space-y-2"><Label htmlFor="dividend-notes">{tr('notes')}</Label><Textarea id="dividend-notes" value={notes} maxLength={2000} disabled={busy} onChange={e=>setNotes(e.target.value)} /></div>
      <p className="text-sm text-muted-foreground">{tr('irreversible')}</p><div className="flex items-start gap-3"><Checkbox id="dividend-approved" checked={accepted} disabled={busy} onCheckedChange={v=>setAccepted(v===true)} /><Label htmlFor="dividend-approved" className="leading-5">{tr('declarationConfirmed')}</Label></div>
      <Button disabled={!accepted||busy} onClick={()=>{setError('');declare.mutate();}}><CheckCircle2 className="h-4 w-4" />{tr('confirm')}</Button>
    </section>}{error&&<p role="alert" className="text-destructive text-sm">{tr(error)}</p>}
  </DialogContent>;
}
