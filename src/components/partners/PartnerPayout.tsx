import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Banknote } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { useMoneyAccounts } from '@/lib/partners/accounts';
import { canPayDividend, partnerError, type Partner } from '@/lib/partners/model';
export function PartnerPayout({partner,onSaved}:{partner:Partner;onSaved:()=>void}) {
  const {t,i18n}=useTranslation();const tr=(key:string)=>t(`partners.${key}`);
  const [amount,setAmount]=useState('');const {overview:acc}=useMoneyAccounts();const accounts=(acc.data?.accounts??[]).filter(a=>!a.archived);const [account,setAccount]=useState('');const chosen=accounts.find(a=>a.id===(account||accounts[0]?.id));const [reference,setReference]=useState('');const [notes,setNotes]=useState('');const [accepted,setAccepted]=useState(false);const [error,setError]=useState('');const [requestId]=useState(()=>crypto.randomUUID());
  const valid=canPayDividend(Number(amount),partner.earned,partner.paid)&&!!chosen&&Number(amount)<=Number(chosen.balance)&&accepted;
  const mutation=useMutation({retry:false,mutationFn:async()=>{if(!valid)throw new Error('partner_invalid_payout');const {error}=await supabase.rpc('record_account_payout',{_partner_id:partner.id,_amount:Number(amount),_account:chosen!.id,_reference:reference,_notes:notes,_request_id:requestId});if(error)throw error;},onSuccess:()=>{toast.success(tr('payoutSaved'));onSaved();},onError:e=>setError(partnerError(e))});
  return <DialogContent dir={i18n.dir()}><DialogHeader><DialogTitle>{tr('pay')} · {partner.full_name}</DialogTitle><DialogDescription>{tr('cashWarning')}</DialogDescription></DialogHeader>
    <div className="flex justify-between gap-3 border-y py-4"><span>{tr('balance')}</span><bdi className="font-semibold text-primary">{(partner.earned-partner.paid).toLocaleString(i18n.language,{maximumFractionDigits:2})} AFN</bdi></div>
    <form className="space-y-4" onSubmit={e=>{e.preventDefault();setError('');mutation.mutate();}}><fieldset disabled={mutation.isPending} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="payout-amount">{tr('amount')} (AFN)</Label><Input id="payout-amount" autoFocus type="number" min="0.01" max={partner.earned-partner.paid} step="0.01" required value={amount} onChange={e=>setAmount(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="payout-method">{tr('payFrom')}</Label><Select value={chosen?.id??''} onValueChange={setAccount}><SelectTrigger id="payout-method"><SelectValue /></SelectTrigger><SelectContent>{accounts.map(x=><SelectItem key={x.id} value={x.id}>{x.name} · {Number(x.balance).toLocaleString(i18n.language)} AFN</SelectItem>)}</SelectContent></Select>{chosen&&Number(amount)>Number(chosen.balance)&&<p className="text-sm text-destructive">{tr('money_insufficient')}</p>}</div>
      <div className="space-y-2"><Label htmlFor="payout-ref">{tr('reference')}</Label><Input id="payout-ref" value={reference} maxLength={200} onChange={e=>setReference(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="payout-notes">{tr('notes')}</Label><Textarea id="payout-notes" value={notes} maxLength={2000} onChange={e=>setNotes(e.target.value)} /></div>
      <div className="flex items-start gap-3"><Checkbox id="payout-approved" checked={accepted} onCheckedChange={v=>setAccepted(v===true)} /><Label htmlFor="payout-approved" className="leading-5">{tr('fundsConfirmed')}</Label></div>
    </fieldset>{error&&<p role="alert" className="text-sm text-destructive">{tr(error)}</p>}<DialogFooter><Button type="submit" disabled={!valid||mutation.isPending}><Banknote className="h-4 w-4" />{tr('pay')}</Button></DialogFooter></form>
  </DialogContent>;
}
