import { appDateTime } from '@/lib/dates/calendar';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ShiftSalesCard, type SaleAction } from './ShiftSalesCard';
import { ShiftOverage } from './ShiftOverage';
import type { useShiftReview } from '@/lib/pos/useShiftReview';
type ReviewData = NonNullable<ReturnType<typeof useShiftReview>['data']>;
export function ShiftReview({ data, onChanged }: { data: ReviewData; onChanged: () => void }) {
  const {t,i18n} = useTranslation();
  const [action,setAction] = useState<SaleAction | null>(null);
  const {summary,shift} = data;
  const money = (n:number) => <bdi>{n.toLocaleString(i18n.language)} ؋</bdi>;
  return <div className="space-y-5 min-w-0">
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[[t('shifts.payments'),money(summary.received)],[t('shifts.transactions'),<bdi>{summary.completedCount}</bdi>],[t('shifts.expected'),money(shift.status === 'closed' ? shift.expected_cash ?? summary.expectedCash : summary.expectedCash)],[t('shifts.voided'),<bdi>{summary.voidedCount}</bdi>]].map(([label,value],i)=><div key={i} className="rounded-lg border bg-muted/20 p-3 min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="text-xl font-semibold mt-1 break-words">{value}</dd></div>)}
    </dl>
    <div className="grid sm:grid-cols-2 gap-4 border-y py-4">
      <dl className="space-y-2">
        {(['cash','card','other'] as const).map(method=><div key={method} className="flex justify-between gap-3 text-sm"><dt>{t(method === 'other' ? 'pos.otherPay' : `pos.${method}`)}</dt><dd>{money(summary.methods[method])}</dd></div>)}
        <div className="flex justify-between gap-3 text-sm"><dt>{t('shifts.discounts')}</dt><dd>{money(summary.discounts)}</dd></div>
      </dl>
      <dl className="space-y-2">
        <div className="flex justify-between gap-3 text-sm"><dt>{t('pos.openingFloat')}</dt><dd>{money(shift.opening_float)}</dd></div>
        <div className="flex justify-between gap-3 text-sm"><dt>{t('shifts.expenses')}</dt><dd>{money(summary.cashExpenses)}</dd></div>
        {shift.status === 'closed' && <><div className="flex justify-between gap-3 text-sm"><dt>{t('shifts.counted')}</dt><dd>{money(shift.closing_amount ?? 0)}</dd></div><div className="flex justify-between gap-3 text-sm font-semibold"><dt>{t('shifts.mismatch')}</dt><dd className={shift.variance ? 'text-destructive' : 'text-primary'}>{money(shift.variance ?? 0)}</dd></div></>}
      </dl>
    </div>
    <ShiftOverage shift={shift} onChanged={onChanged} />
    <Tabs defaultValue="items">
      <TabsList className="flex flex-wrap h-auto justify-start"><TabsTrigger value="items">{t('shifts.items')}</TabsTrigger><TabsTrigger value="payments">{t('shifts.payments')}</TabsTrigger><TabsTrigger value="expenses">{t('shifts.allExpenses')}</TabsTrigger></TabsList>
      <TabsContent value="items">
        <Table><TableHeader><TableRow><TableHead>{t('shifts.item')}</TableHead><TableHead>{t('shifts.quantity')}</TableHead><TableHead>{t('shifts.gross')}</TableHead></TableRow></TableHeader><TableBody>
          {summary.items.map(item=><TableRow key={item.key}><TableCell className="whitespace-normal">{item.name ?? t(item.kind === 'entry' ? 'pos.entryLine' : 'shifts.item')}</TableCell><TableCell><bdi>{item.qty}</bdi></TableCell><TableCell>{money(item.gross)}</TableCell></TableRow>)}
          {!summary.items.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-muted-foreground">{t('shifts.noItems')}</TableCell></TableRow>}
        </TableBody></Table>
      </TabsContent>
      <TabsContent value="payments">
        <Table><TableHeader><TableRow><TableHead>{t('pos.customer')}</TableHead><TableHead>{t('pos.payment')}</TableHead><TableHead>{t('shifts.payments')}</TableHead><TableHead>{t('common.status')}</TableHead><TableHead /></TableRow></TableHeader><TableBody>
          {data.sales.map(sale=><TableRow key={sale.id}><TableCell className="whitespace-normal">{sale.customers?.full_name ?? t('memberships.walkIn')}<div className="text-xs text-muted-foreground"><bdi>{appDateTime(new Date(sale.created_at), i18n.language)}</bdi></div></TableCell><TableCell>{t(sale.payment_method === 'other' ? 'pos.otherPay' : `pos.${sale.payment_method}`)}</TableCell><TableCell>{money(sale.total)}</TableCell><TableCell><Badge variant={sale.status==='voided'?'outline':'secondary'}>{t(sale.status==='voided'?'pos.voided':'shifts.transactions')}</Badge></TableCell><TableCell><Button variant="ghost" size="icon" aria-label={t('shifts.details')} title={t('shifts.details')} onClick={()=>setAction({sale,mode:'view',key:Date.now()})}><Eye className="h-4 w-4" /></Button></TableCell></TableRow>)}
          {!data.sales.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">{t('shifts.noSales')}</TableCell></TableRow>}
        </TableBody></Table>
      </TabsContent>
      <TabsContent value="expenses"><ul className="divide-y">{data.expenses.map(expense=><li key={expense.id} className="py-3 flex justify-between gap-4 text-sm"><div className="min-w-0 break-words">{expense.vendor ?? expense.note ?? '—'}<p className="text-xs text-muted-foreground">{t(expense.payment_method==='cash'?'pos.cash':expense.payment_method==='card'?'pos.card':'pos.otherPay')}</p></div><span className="shrink-0">{money(expense.amount)}</span></li>)}</ul>{!data.expenses.length && <p className="py-8 text-center text-muted-foreground">{t('shifts.noExpenses')}</p>}</TabsContent>
    </Tabs>
    <ShiftSalesCard sales={data.sales} action={action} hideList canManage={false} onChanged={onChanged} />
  </div>;
}
