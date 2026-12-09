import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileText, Banknote, CircleDollarSign, RefreshCw, Settings2, Users, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog } from '@/components/ui/dialog';
import { PartnerSetup } from '@/components/partners/PartnerSetup';
import { DividendReview } from '@/components/partners/DividendReview';
import { PartnerPayout } from '@/components/partners/PartnerPayout';
import { PartnerHistory } from '@/components/partners/PartnerHistory';
import { PartnerStatement } from '@/components/partners/PartnerStatement';
import { PartnerMonths } from '@/components/partners/PartnerMonths';
import { CashOnHandCard } from '@/components/accounts/CashOnHandCard';
import { HowItWorks } from '@/components/accounts/HowItWorks';
import { usePartners } from '@/lib/partners/usePartners';
export default function Partners() {
  const {t,i18n}=useTranslation();const tr=(key:string)=>t(`partners.${key}`);
  const {overview,refresh,readOnly,tenant}=usePartners();const [modal,setModal]=useState<'setup'|'dividend'|string|null>(null);const [tab,setTab]=useState('overview');
  const [statementPartner, setStatementPartner] = useState<string|null>(null);
  const partners=overview.data?.partners??[];const money=(n:number)=><bdi>{Number(n).toLocaleString(i18n.language,{maximumFractionDigits:2})} AFN</bdi>;
  const done=()=>{setModal(null);refresh();};const payoutPartner=partners.find(p=>p.id===modal);const selectedStatement=partners.find(p=>p.id===statementPartner);
  return <div className="space-y-6" dir={i18n.dir()}><header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-2xl font-semibold">{tr('title')}</h1><p className="text-sm text-muted-foreground mt-1">{tenant?.name}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="icon" title={tr('refreshed')} aria-label={tr('refreshed')} disabled={overview.isFetching} onClick={()=>refresh()}><RefreshCw className="h-4 w-4" /></Button><Button variant="outline" disabled={readOnly||overview.isPending||overview.isError} onClick={()=>setModal('setup')}><Settings2 className="h-4 w-4" />{tr('setup')}</Button><Button disabled={readOnly||overview.isPending||overview.isError||!partners.some(p=>p.active)} onClick={()=>setModal('dividend')}><CircleDollarSign className="h-4 w-4" />{tr('distribute')}</Button></div></header>
    <CashOnHandCard />
    <HowItWorks />
    <p className="text-sm text-muted-foreground leading-relaxed">{t("financeClarity.partnerHint")}</p>
    {readOnly&&overview.data&&<p role="alert" className="border-s-4 border-destructive bg-destructive/5 p-4 text-sm text-destructive">{tr('plan_expired_read_only')}</p>}
    {overview.isError?<div role="alert" className="flex items-center gap-3 text-destructive">{tr('failed')}<Button variant="outline" onClick={()=>overview.refetch()}>{tr('refreshed')}</Button></div>:overview.isPending?<div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">{[0,1,2,3].map(n=><Skeleton key={n} className="h-36" />)}</div>:<>
      <dl className="grid grid-cols-2 xl:grid-cols-4 gap-6 border-y py-6">{[{key:'capital',value:partners.reduce((s,p)=>s+p.initial_capital,0),icon:Users},{key:'earned',value:partners.reduce((s,p)=>s+p.earned,0),icon:CircleDollarSign},{key:'balance',value:partners.reduce((s,p)=>s+p.earned-p.paid,0),icon:Wallet},{key:'retained',value:overview.data.retained,icon:Banknote}].map(item=><div key={item.key} className="space-y-2 min-w-0"><dt className="flex items-center gap-2 text-sm text-muted-foreground"><item.icon className="h-4 w-4 shrink-0" />{tr(item.key)}</dt><dd className="text-xl font-semibold break-words">{money(item.value)}</dd></div>)}</dl>
      <Tabs value={tab} onValueChange={setTab}><TabsList className="flex w-fit max-w-full h-auto flex-wrap gap-1">{['overview','distributions','payouts'].map(key=><TabsTrigger key={key} value={key}>{tr(key)}</TabsTrigger>)}</TabsList><TabsContent value="overview" className="pt-4 space-y-5">
        {!partners.length?<div className="py-16 text-center space-y-4"><Users className="h-10 w-10 mx-auto text-muted-foreground" /><h2 className="text-xl font-semibold">{tr('empty')}</h2><p className="text-sm text-muted-foreground">{tr('emptyHint')}</p><Button disabled={readOnly} onClick={()=>setModal('setup')}>{tr('add')}</Button></div>:<div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{partners.map(p=><Card key={p.id} className="rounded-lg"><CardContent className="p-5 space-y-5"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="font-semibold text-lg break-words">{p.full_name}</h2>{p.phone&&<p className="text-sm text-muted-foreground"><bdi>{p.phone}</bdi></p>}</div><Badge variant={p.active?'secondary':'outline'}>{tr(p.active?'active':'inactive')}</Badge></div><div className="flex items-center justify-between gap-2 border-b pb-3"><span className="text-sm text-muted-foreground">{tr('share')}</span><bdi className="text-xl font-semibold text-primary">{p.share_percentage.toLocaleString(i18n.language)}%</bdi></div><h3 className="text-sm font-semibold">{t("financeClarity.partnerTitle")}</h3><dl className="space-y-3">{[{key:'capital',value:p.initial_capital},{key:'earned',value:p.earned},{key:'paid',value:p.paid},{key:'remaining',value:p.earned-p.paid}].map(item=><div key={item.key} className="flex flex-wrap justify-between gap-2 text-sm"><dt className="text-muted-foreground">{t(`financeClarity.${item.key}`)}</dt><dd className={item.key==='remaining'?'font-semibold text-primary':'font-medium'}>{money(item.value)}</dd></div>)}</dl><p className="text-xs text-muted-foreground">{t("financeClarity.capitalHint")}</p><Button variant="outline" className="w-full" onClick={() => setStatementPartner(p.id)}><FileText className="h-4 w-4" />{t("financeClarity.statement")}</Button><Button variant="outline" className="w-full" disabled={readOnly||p.earned-p.paid<=0} onClick={()=>setModal(p.id)}><Banknote className="h-4 w-4" />{tr('pay')}</Button></CardContent></Card>)}</div>}
        {tenant && <PartnerMonths tenantId={tenant.id} />}
        <p className="text-sm text-muted-foreground">{tr('capitalHint')}</p>{overview.data.next_start&&<p className="text-sm">{tr('nextPeriod')}: <bdi>{overview.data.next_start}</bdi></p>}
      </TabsContent>{tenant&&(['distributions','payouts'] as const).map(kind=><TabsContent key={kind} value={kind} className="pt-4"><PartnerHistory kind={kind} partners={partners} tenantId={tenant.id} tenantName={tenant.name} readOnly={readOnly} onChanged={refresh} /></TabsContent>)}</Tabs>
    </>}
    <Dialog open={!!selectedStatement} onOpenChange={open => { if (!open) setStatementPartner(null); }}>{selectedStatement && tenant && <PartnerStatement key={selectedStatement.id} partner={selectedStatement} tenantId={tenant.id} />}</Dialog>
    <Dialog open={modal==='setup'} onOpenChange={open=>{if(!open)setModal(null);}}>{modal==='setup'&&<PartnerSetup partners={partners} onSaved={done} />}</Dialog>
    <Dialog open={modal==='dividend'} onOpenChange={open=>{if(!open)setModal(null);}}>{modal==='dividend'&&<DividendReview nextStart={overview.data?.next_start??null} onSaved={done} />}</Dialog>
    <Dialog open={!!payoutPartner} onOpenChange={open=>{if(!open)setModal(null);}}>{payoutPartner&&<PartnerPayout partner={payoutPartner} onSaved={done} />}</Dialog>
  </div>;
}
