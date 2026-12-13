import { useState } from 'react';
import { accountingPeriodLabel } from '@/lib/dates/calendar';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { netPay } from '@/lib/hr/model';
import { money, useHRAccess } from '@/lib/hr/useHR';
import { useAuth } from '@/lib/auth/AuthContext';

type Payslip = { id: string; user_id: string; year: number; month: number; base_salary: number; allowances: number; overtime_pay: number; absence_deduction: number; late_deduction: number; early_deduction: number; unpaid_leave_deduction: number; adjustment: number; adjustment_note: string | null; net_pay: number; status: string; details: Record<string, number> };
type Row = { user_id: string; full_name: string; base_salary: number; allowances: number; scheduled_days: number; present_days: number; unscheduled_days?: number; absent_days: number; paid_leave_days: number; unpaid_leave_days: number; late_minutes: number; early_minutes: number; overtime_minutes: number; absence_deduction: number; unpaid_leave_deduction: number; late_deduction: number; early_deduction: number; overtime_pay: number; net_before_adjustment: number; payslip: Payslip | null };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
export function printPayslip(p: Payslip, name: string, tenantName: string, t: (k: string) => string, dir: string) {
  const w = window.open('', '_blank', 'width=640,height=800'); if (!w) return;
  const line = (k: string, v: number, neg = false) => `<tr><td>${esc(k)}</td><td style="text-align:end" dir="ltr">${neg && v ? '−' : ''}${money(v)}</td></tr>`;
  w.document.write(`<html dir="${dir}"><head><title>${esc(t('hr.payroll.print'))}</title><style>body{font-family:system-ui,sans-serif;padding:32px;color:#111}table{width:100%;border-collapse:collapse}td{padding:8px;border-bottom:1px solid #ddd}.net td{font-weight:700;font-size:18px;border-top:2px solid #111}</style></head><body>
  <h2>${esc(tenantName)}</h2><h3>${esc(t('hr.payroll.print'))} · ${esc(accountingPeriodLabel(p.year, p.month))}</h3><p><b>${esc(name)}</b></p><table>
  ${line(t('hr.base'), p.base_salary)}${line(t('hr.allowances'), p.allowances)}${line(t('hr.payroll.overtimePay'), p.overtime_pay)}
  ${line(t('hr.absent'), p.absence_deduction, true)}${line(t('hr.payroll.unpaidLeave'), p.unpaid_leave_deduction, true)}${line(t('hr.late'), p.late_deduction, true)}${line(t('hr.early'), p.early_deduction, true)}
  ${line(t('hr.payroll.adjustment') + (p.adjustment_note ? ` (${p.adjustment_note})` : ''), p.adjustment)}
  <tr class="net"><td>${esc(t('hr.payroll.net'))}</td><td style="text-align:end" dir="ltr">${money(p.net_pay)}</td></tr></table>
  <script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

export function PayrollTab() {
  const { t, i18n } = useTranslation();
  const { tenantId, canEditRecord } = useHRAccess();
  const { tenant } = useAuth();
  const qc = useQueryClient();
  const [period, setPeriod] = useState(() => new Date().toISOString().slice(0, 7));
  const [adj, setAdj] = useState<Record<string, { amount: string; note: string }>>({});
  const [method, setMethod] = useState<'cash' | 'bank' | 'card' | 'other'>('cash');
  const [y, m] = period.split('-').map(Number);
  const q = useQuery({
    queryKey: ['hr', 'payroll', tenantId, period], enabled: !!tenantId && !!y && !!m,
    queryFn: async () => { const { data, error } = await supabase.rpc('compute_payroll', { _year: y, _month: m }); if (error) throw error; return (data ?? []) as unknown as Row[]; },
  });
  const finalize = useMutation({
    mutationFn: async () => {
      const payload = Object.fromEntries(Object.entries(adj).filter(([, v]) => v.amount || v.note).map(([k, v]) => [k, { amount: Math.round(Number(v.amount) || 0), note: v.note || null }]));
      if (Object.entries(payload).some(([id, value]) => !canEditRecord(id) && value.amount !== 0)) throw new Error('hr_self_change_forbidden');
      const { error } = await supabase.rpc('finalize_payroll', { _year: y, _month: m, _adjustments: payload }); if (error) throw error;
    },
    onSuccess: () => { toast.success(t('hr.payroll.finalized')); qc.invalidateQueries({ queryKey: ['hr', 'payroll'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const pay = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.rpc('mark_payslip_paid', { _id: id, _method: method }); if (error) throw error; },
    onSuccess: () => { toast.success(t('hr.payroll.paidDone')); qc.invalidateQueries({ queryKey: ['hr', 'payroll'] }); qc.invalidateQueries({ queryKey: ['expenses'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const rows = q.data ?? [];
  const adjOf = (r: Row) => adj[r.user_id] ?? { amount: r.payslip ? String(r.payslip.adjustment || '') : '', note: r.payslip?.adjustment_note ?? '' };
  const total = rows.reduce((s, r) => s + (r.payslip?.status === 'paid' ? r.payslip.net_pay : netPay(r.net_before_adjustment, Number(adjOf(r).amount) || 0)), 0);
  const dir = i18n.dir();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label>{t('hr.payroll.period')}</Label><Input type="month" value={period} onChange={(e) => { setPeriod(e.target.value); setAdj({}); }} className="w-44" /></div>
        <div className="space-y-1"><Label>{t('hr.payroll.method')}</Label>
          <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}><SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{(['cash', 'bank', 'card', 'other'] as const).map((x) => <SelectItem key={x} value={x}>{t(`expenses.method_${x}`)}</SelectItem>)}</SelectContent></Select></div>
        <div className="ms-auto flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{t('hr.payroll.total')}: <bdi dir="ltr" className="font-semibold text-foreground">{money(total)}</bdi></span>
          <AlertDialog><AlertDialogTrigger asChild><Button disabled={!rows.length || finalize.isPending}>{t('hr.payroll.finalize')}</Button></AlertDialogTrigger>
            <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{t('hr.payroll.finalize')}</AlertDialogTitle><AlertDialogDescription>{t('hr.payroll.confirm')}</AlertDialogDescription></AlertDialogHeader>
              <AlertDialogFooter><AlertDialogCancel>{t('hr.cancel')}</AlertDialogCancel><AlertDialogAction onClick={() => finalize.mutate()}>{t('hr.payroll.finalize')}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
        </div>
      </div>
      <Card><CardContent className="p-0 overflow-x-auto">
        {q.isLoading ? <div className="p-4 space-y-2">{[0,1,2].map((i) => <Skeleton key={i} className="h-12" />)}</div> : !rows.length ? <p className="p-6 text-sm text-muted-foreground">{t('hr.payroll.empty')}</p> : (
        <Table className="min-w-[1000px]"><TableHeader><TableRow>
          <TableHead>{t('hr.staff')}</TableHead><TableHead>{t('hr.base')}</TableHead><TableHead>{t('hr.payroll.scheduled')}</TableHead><TableHead>{t('hr.payroll.absentDays')}</TableHead>
          <TableHead>{t('hr.late')}</TableHead><TableHead>{t('hr.payroll.deductions')}</TableHead><TableHead>{t('hr.payroll.overtimePay')}</TableHead><TableHead>{t('hr.payroll.adjustment')}</TableHead><TableHead>{t('hr.payroll.net')}</TableHead><TableHead>{t('hr.status')}</TableHead><TableHead />
        </TableRow></TableHeader>
          <TableBody>{rows.map((r) => {
            const a = adjOf(r); const paid = r.payslip?.status === 'paid';
            const ded = r.absence_deduction + r.unpaid_leave_deduction + r.late_deduction + r.early_deduction;
            return (<TableRow key={r.user_id}>
              <TableCell className="font-medium">{r.full_name}{!canEditRecord(r.user_id) && <p className="max-w-64 text-xs font-normal text-muted-foreground">{t('hr.errors.hr_self_change_forbidden')}</p>}</TableCell>
              <TableCell><bdi dir="ltr">{money(r.base_salary + r.allowances)}</bdi></TableCell>
              <TableCell>{r.present_days - (r.unscheduled_days ?? 0)}/{r.scheduled_days}{(r.unscheduled_days ?? 0) > 0 && <span className="text-xs text-muted-foreground"> · {t('hr.payroll.extraDays', { n: r.unscheduled_days })}</span>}{r.paid_leave_days + r.unpaid_leave_days > 0 && <span className="text-xs text-muted-foreground"> · {t('hr.payroll.leaveDays')} {r.paid_leave_days + r.unpaid_leave_days}</span>}</TableCell>
              <TableCell>{r.absent_days ? <Badge variant="destructive">{r.absent_days}</Badge> : 0}</TableCell>
              <TableCell>{r.late_minutes ? t('hr.minutes', { n: r.late_minutes }) : '—'}</TableCell>
              <TableCell className="text-destructive"><bdi dir="ltr">{ded ? `−${money(ded)}` : '—'}</bdi></TableCell>
              <TableCell><bdi dir="ltr">{r.overtime_pay ? `+${money(r.overtime_pay)}` : '—'}</bdi></TableCell>
              <TableCell>{paid ? <bdi dir="ltr">{money(r.payslip!.adjustment)}</bdi> : (
                <div className="flex gap-1"><Input disabled={!canEditRecord(r.user_id)} dir="ltr" type="number" className="h-8 w-24" value={a.amount} onChange={(e) => setAdj({ ...adj, [r.user_id]: { ...a, amount: e.target.value } })} />
                  <Input disabled={!canEditRecord(r.user_id)} className="h-8 w-28" placeholder={t('hr.payroll.adjNote')} value={a.note} onChange={(e) => setAdj({ ...adj, [r.user_id]: { ...a, note: e.target.value } })} /></div>)}</TableCell>
              <TableCell className="font-semibold"><bdi dir="ltr">{money(paid ? r.payslip!.net_pay : netPay(r.net_before_adjustment, Number(a.amount) || 0))}</bdi></TableCell>
              <TableCell><Badge variant={paid ? 'default' : r.payslip ? 'secondary' : 'outline'}>{t(paid ? 'hr.payroll.paid' : r.payslip ? 'hr.payroll.final' : 'hr.payroll.draft')}</Badge></TableCell>
              <TableCell className="text-end whitespace-nowrap">
                {r.payslip && <Button size="icon" variant="ghost" aria-label={t('hr.payroll.print')} onClick={() => printPayslip(r.payslip!, r.full_name, tenant?.name ?? '', t, dir)}><Printer className="h-4 w-4" /></Button>}
                {r.payslip && !paid && <Button size="sm" disabled={pay.isPending} onClick={() => pay.mutate(r.payslip!.id)}>{t('hr.payroll.pay')}</Button>}
              </TableCell>
            </TableRow>);
          })}</TableBody></Table>)}
      </CardContent></Card>
    </div>
  );
}

export function MyPayslips() {
  const { t, i18n } = useTranslation();
  const { tenantId, userId } = useHRAccess();
  const { tenant, user } = useAuth();
  const myName = (user?.user_metadata?.full_name as string | undefined) ?? user?.email ?? '';
  const q = useQuery({
    queryKey: ['hr', 'my-payslips', userId], enabled: !!tenantId && !!userId,
    queryFn: async () => { const { data, error } = await supabase.from('payslips').select('*').eq('user_id', userId!).order('year', { ascending: false }).order('month', { ascending: false }); if (error) throw error; return (data ?? []) as unknown as Payslip[]; },
  });
  const sal = useQuery({
    queryKey: ['hr', 'my-salary', userId], enabled: !!tenantId && !!userId,
    queryFn: async () => { const { data } = await supabase.from('staff_salaries').select('base_salary,allowances').eq('user_id', userId!).eq('tenant_id', tenantId!).maybeSingle(); return data; },
  });
  return (
    <Card><CardContent className="p-4 space-y-3">
      <div className="text-sm">{t('hr.mine.salary')}: <bdi dir="ltr" className="font-semibold">{money((sal.data?.base_salary ?? 0) + (sal.data?.allowances ?? 0))}</bdi></div>
      {!(q.data ?? []).length ? <p className="text-sm text-muted-foreground">{t('hr.mine.noPayslips')}</p> : (
        <Table><TableHeader><TableRow><TableHead>{t('hr.payroll.period')}</TableHead><TableHead>{t('hr.payroll.net')}</TableHead><TableHead>{t('hr.status')}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{(q.data ?? []).map((p) => (<TableRow key={p.id}><TableCell><bdi>{accountingPeriodLabel(p.year, p.month, i18n.language)}</bdi></TableCell><TableCell><bdi dir="ltr">{money(p.net_pay)}</bdi></TableCell>
            <TableCell><Badge variant={p.status === 'paid' ? 'default' : 'secondary'}>{t(p.status === 'paid' ? 'hr.payroll.paid' : 'hr.payroll.final')}</Badge></TableCell>
            <TableCell className="text-end"><Button size="icon" variant="ghost" aria-label={t('hr.payroll.print')} onClick={() => printPayslip(p, myName, tenant?.name ?? '', t, i18n.dir())}><Printer className="h-4 w-4" /></Button></TableCell></TableRow>))}</TableBody></Table>)}
    </CardContent></Card>
  );
}
