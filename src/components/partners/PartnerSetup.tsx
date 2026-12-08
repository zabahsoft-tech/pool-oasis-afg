import { PhoneInput } from "@/components/ui/phone-input";
import { normalizePhone, normalizePhoneFields, isValidPhone, phoneSchema } from "@/lib/phone";
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { partnerError, validatePartners, type Partner, type PartnerDraft } from '@/lib/partners/model';
export function PartnerSetup({partners,onSaved}:{partners:Partner[];onSaved:()=>void}) {
  const {t,i18n}=useTranslation(); const tr=(key:string)=>t(`partners.${key}`);
  const [rows,setRows]=useState<PartnerDraft[]>(()=>partners.some(p=>p.active) ? partners.filter(p=>p.active).map(p=>({id:p.id,full_name:p.full_name,phone:p.phone??'',share_percentage:p.share_percentage,initial_capital:p.initial_capital})) : [0,1].map(()=>({full_name:'',phone:'',share_percentage:50,initial_capital:0})));
  const [error,setError]=useState('');
  const update=(index:number,key:keyof PartnerDraft,value:string|number)=>setRows(old=>old.map((p,i)=>i===index?{...p,[key]:value}:p));
  const mutation=useMutation({retry:false,mutationFn:async()=>{const invalid=validatePartners(rows);if(invalid) throw new Error(invalid);const {error}=await supabase.rpc('save_tenant_partners',{_partners:rows.map(p=>normalizePhoneFields(p))});if(error) throw error;},onSuccess:()=>{toast.success(tr('saved'));onSaved();},onError:e=>{if(String(e).includes("invalid_phone")) toast.error(t("phoneValidation.invalid"));else setError(partnerError(e));}});
  return <DialogContent className="max-w-3xl max-h-[90dvh] overflow-y-auto" dir={i18n.dir()}><DialogHeader><DialogTitle>{tr('setup')}</DialogTitle><DialogDescription>{tr('futureShares')}</DialogDescription></DialogHeader>
    <form onSubmit={e=>{e.preventDefault();setError('');mutation.mutate();}} className="space-y-5">
      <div className="space-y-4">{rows.map((p,index)=><fieldset key={p.id??index} className="grid grid-cols-2 sm:grid-cols-12 gap-3 border-b pb-4" disabled={mutation.isPending}>
        <div className="col-span-2 sm:col-span-4 space-y-2"><Label htmlFor={`partner-name-${index}`}>{tr('name')}</Label><Input id={`partner-name-${index}`} required maxLength={200} value={p.full_name} onChange={e=>update(index,'full_name',e.target.value)} /></div>
        <div className="sm:col-span-3 space-y-2"><Label htmlFor={`partner-phone-${index}`}>{tr('phone')}</Label><PhoneInput id={`partner-phone-${index}`} type="tel" value={p.phone} onChange={e=>update(index,'phone',e.target.value)} /></div>
        <div className="sm:col-span-2 space-y-2"><Label htmlFor={`partner-share-${index}`}>{tr('share')} %</Label><Input id={`partner-share-${index}`} type="number" min="0.0001" max="100" step="0.0001" required value={p.share_percentage} onChange={e=>update(index,'share_percentage',Number(e.target.value))} /></div>
        <div className="sm:col-span-2 space-y-2"><Label htmlFor={`partner-capital-${index}`}>{tr('capital')}</Label><Input id={`partner-capital-${index}`} type="number" min="0" step="0.01" required value={p.initial_capital} onChange={e=>update(index,'initial_capital',Number(e.target.value))} /></div>
        <Button type="button" variant="ghost" size="icon" className="self-end text-destructive" title={tr('remove')} aria-label={tr('remove')} onClick={()=>setRows(old=>old.filter((_,i)=>i!==index))}><Trash2 className="h-4 w-4" /></Button>
      </fieldset>)}</div>
      <div className="flex flex-wrap justify-between gap-3 items-center"><Button type="button" variant="outline" disabled={mutation.isPending||rows.length>=100} onClick={()=>setRows(old=>[...old,{full_name:'',phone:'',share_percentage:old.length?0:100,initial_capital:0}])}><Plus className="h-4 w-4" />{tr('add')}</Button><div className="text-sm">{tr('totalShares')}: <bdi className={validatePartners(rows)==='partner_shares_total'?'text-destructive':'font-semibold'}>{rows.reduce((sum,p)=>sum+p.share_percentage,0).toLocaleString(i18n.language,{maximumFractionDigits:4})}%</bdi></div></div>
      <p className="text-sm text-muted-foreground">{tr('capitalHint')}</p>{error&&<p role="alert" className="text-sm text-destructive">{tr(error)}</p>}
      <DialogFooter><Button type="submit" disabled={mutation.isPending||!!validatePartners(rows)}>{tr('save')}</Button></DialogFooter>
    </form></DialogContent>;
}
