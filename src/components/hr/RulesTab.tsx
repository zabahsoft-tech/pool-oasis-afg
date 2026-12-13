import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Trash2, Sparkles, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { shiftFitsDay, suggestShifts } from '@/lib/hr/model';
import { hhmm, useHRAccess, useHRSettings, useShiftTemplates, useStaffList, type HRSettings } from '@/lib/hr/useHR';

const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));

export function RulesTab() {
  const { t } = useTranslation();
  const { tenantId, userId, canEditSalary: canEditRecord } = useHRAccess();
  const qc = useQueryClient();
  const settings = useHRSettings(); const templates = useShiftTemplates(); const staff = useStaffList();
  const [s, setS] = useState<HRSettings | null>(null);
  const [nt, setNt] = useState({ name: '', start: '08:00', end: '14:00', brk: '0' });
  const [sal, setSal] = useState<Record<string, { base: string; allow: string }>>({});
  useEffect(() => { if (settings.data) setS(settings.data); }, [settings.data]);
  const salaries = useQuery({
    queryKey: ['hr', 'salaries', tenantId], enabled: !!tenantId,
    queryFn: async () => { const { data, error } = await supabase.from('staff_salaries').select('user_id,base_salary,allowances').eq('tenant_id', tenantId!); if (error) throw error; return data ?? []; },
  });
  const saveSettings = useMutation({
    mutationFn: async () => {
      const { tenant_id: _x, ...rest } = s!;
      const { error } = await supabase.from('hr_settings').upsert({ ...rest, tenant_id: tenantId!, opening_hours: rest.opening_hours as never }, { onConflict: 'tenant_id' }); if (error) throw error;
    },
    onSuccess: () => { toast.success(t('hr.saved')); qc.invalidateQueries({ queryKey: ['hr', 'settings'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const addTpl = useMutation({
    mutationFn: async (x: { name: string; start: string; end: string; brk: number }) => {
      const { error } = await supabase.from('shift_templates').insert({ tenant_id: tenantId!, name: x.name, start_time: x.start, end_time: x.end, break_minutes: x.brk }); if (error) throw error;
    },
    onSuccess: () => { setNt({ ...nt, name: '' }); qc.invalidateQueries({ queryKey: ['hr', 'templates'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const delTpl = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('shift_templates').update({ active: false }).eq('id', id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr', 'templates'] }), onError: (e) => toast.error(localizedError(e)),
  });
  const saveSal = useMutation({
    mutationFn: async (user_id: string) => {
      if (!canEditRecord(user_id)) throw new Error('hr_self_change_forbidden');
      const v = sal[user_id]; const { error } = await supabase.from('staff_salaries').upsert({ tenant_id: tenantId!, user_id, base_salary: num(v.base), allowances: num(v.allow) }, { onConflict: 'tenant_id,user_id' }); if (error) throw error;
    },
    onSuccess: () => { toast.success(t('hr.saved')); qc.invalidateQueries({ queryKey: ['hr'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  if (!s) return null;
  const days = t('hr.days', { returnObjects: true }) as string[];
  const order = [6, 0, 1, 2, 3, 4, 5];
  const outside = (start: string, end: string) => s.opening_hours.filter((h) => h.open).some((h) => !shiftFitsDay(s.opening_hours, h.day, start, end));
  const field = (key: keyof HRSettings, label: string) => (
    <div className="space-y-1"><Label>{label}</Label><Input dir="ltr" type="number" min={0} value={String(s[key])} onChange={(e) => setS({ ...s, [key]: num(e.target.value) })} /></div>);

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="text-base">{t('hr.hours')}</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {order.map((d) => { const h = s.opening_hours.find((x) => x.day === d)!; const upd = (p: Partial<typeof h>) => setS({ ...s, opening_hours: s.opening_hours.map((x) => x.day === d ? { ...x, ...p } : x) });
            return (<div key={d} className="flex items-center gap-3">
              <span className="w-24 text-sm">{days[d]}</span>
              <Switch checked={h.open} onCheckedChange={(v) => upd({ open: v })} aria-label={days[d]} />
              {h.open ? <><Input dir="ltr" type="time" className="w-28" value={h.from} onChange={(e) => upd({ from: e.target.value })} /><span>–</span><Input dir="ltr" type="time" className="w-28" value={h.to} onChange={(e) => upd({ to: e.target.value })} /></>
                : <span className="text-sm text-muted-foreground">{t('hr.closed')}</span>}
            </div>); })}
          <div className="space-y-1 pt-2"><Label>{t('hr.timezone')}</Label><Input dir="ltr" value={s.timezone} onChange={(e) => setS({ ...s, timezone: e.target.value })} className="w-56" /></div>
        </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">{t('hr.rules')}</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {field('grace_minutes', t('hr.grace'))}{field('late_per_minute', t('hr.latePerMin'))}{field('early_per_minute', t('hr.earlyPerMin'))}{field('overtime_per_hour', t('hr.overtimeHour'))}
          <div className="space-y-1"><Label>{t('hr.absenceMode')}</Label>
            <Select value={s.absence_mode} onValueChange={(v) => setS({ ...s, absence_mode: v as 'day' | 'fixed' })}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="day">{t('hr.absenceDay')}</SelectItem><SelectItem value="fixed">{t('hr.absenceFixed')}</SelectItem></SelectContent></Select></div>
          {s.absence_mode === 'fixed' ? field('absence_fixed', t('hr.absenceFixedAmt')) : field('working_days_per_month', t('hr.workingDays'))}
          {field('annual_leave_days', t('hr.annualDays'))}{field('sick_leave_days', t('hr.sickDays'))}
          <div className="sm:col-span-2"><Button disabled={saveSettings.isPending} onClick={() => saveSettings.mutate()}>{t('hr.save')}</Button></div>
        </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">{t('hr.shifts')}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><p className="mb-2 text-xs text-muted-foreground flex items-center gap-1"><Sparkles className="h-3.5 w-3.5" />{t('hr.suggestions')}</p>
            <div className="flex flex-wrap gap-2">{suggestShifts(s.opening_hours).map((x) => (
              <Button key={x.key} size="sm" variant="outline" onClick={() => addTpl.mutate({ name: t(`hr.suggest.${x.key}`), start: x.start, end: x.end, brk: 0 })}>
                + {t(`hr.suggest.${x.key}`)} <bdi dir="ltr" className="text-xs text-muted-foreground">{x.start}–{x.end}</bdi></Button>))}</div></div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1"><Label>{t('hr.name')}</Label><Input value={nt.name} onChange={(e) => setNt({ ...nt, name: e.target.value })} className="w-36" /></div>
            <div className="space-y-1"><Label>{t('hr.start')}</Label><Input dir="ltr" type="time" value={nt.start} onChange={(e) => setNt({ ...nt, start: e.target.value })} className="w-28" /></div>
            <div className="space-y-1"><Label>{t('hr.end')}</Label><Input dir="ltr" type="time" value={nt.end} onChange={(e) => setNt({ ...nt, end: e.target.value })} className="w-28" /></div>
            <div className="space-y-1"><Label>{t('hr.breakMin')}</Label><Input dir="ltr" type="number" value={nt.brk} onChange={(e) => setNt({ ...nt, brk: e.target.value })} className="w-24" /></div>
            <Button disabled={!nt.name.trim() || nt.end <= nt.start || addTpl.isPending} onClick={() => addTpl.mutate({ name: nt.name.trim(), start: nt.start, end: nt.end, brk: num(nt.brk) })}>{t('hr.add')}</Button>
          </div>
          {nt.name && outside(nt.start, nt.end) && <p className="text-xs text-destructive flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5" />{t('hr.outsideHours')}</p>}
          <Table><TableBody>{(templates.data ?? []).map((x) => (<TableRow key={x.id}>
            <TableCell className="font-medium">{x.name}</TableCell><TableCell><bdi dir="ltr">{hhmm(x.start_time)}–{hhmm(x.end_time)}</bdi></TableCell>
            <TableCell>{outside(hhmm(x.start_time), hhmm(x.end_time)) && <AlertTriangle className="h-4 w-4 text-destructive" aria-label={t('hr.outsideHours')} />}</TableCell>
            <TableCell className="text-end"><Button size="icon" variant="ghost" aria-label={t('hr.remove')} onClick={() => delTpl.mutate(x.id)}><Trash2 className="h-4 w-4" /></Button></TableCell>
          </TableRow>))}</TableBody></Table>
        </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-base">{t('hr.salaries')}</CardTitle></CardHeader>
        <CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>{t('hr.staff')}</TableHead><TableHead>{t('hr.base')}</TableHead><TableHead>{t('hr.allowances')}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{(staff.data ?? []).map((m) => { const cur = (salaries.data ?? []).find((x) => x.user_id === m.user_id); const v = sal[m.user_id] ?? { base: String(cur?.base_salary ?? 0), allow: String(cur?.allowances ?? 0) };
            return (<TableRow key={m.user_id}><TableCell className="font-medium">{m.full_name}{m.user_id === userId && canEditRecord(m.user_id) && <p className="max-w-64 text-xs font-normal text-muted-foreground">{t('hr.ownSalaryNote')}</p>}{!canEditRecord(m.user_id) && <p className="max-w-64 text-xs font-normal text-muted-foreground">{t('hr.errors.hr_self_change_forbidden')}</p>}</TableCell>
              <TableCell><Input disabled={!canEditRecord(m.user_id)} dir="ltr" type="number" min={0} className="h-8 w-28" value={v.base} onChange={(e) => setSal({ ...sal, [m.user_id]: { ...v, base: e.target.value } })} /></TableCell>
              <TableCell><Input disabled={!canEditRecord(m.user_id)} dir="ltr" type="number" min={0} className="h-8 w-24" value={v.allow} onChange={(e) => setSal({ ...sal, [m.user_id]: { ...v, allow: e.target.value } })} /></TableCell>
              <TableCell className="text-end"><Button size="sm" variant="outline" disabled={!canEditRecord(m.user_id) || !sal[m.user_id] || saveSal.isPending} onClick={() => saveSal.mutate(m.user_id)}>{t('hr.save')}</Button></TableCell></TableRow>); })}</TableBody></Table></CardContent></Card>
    </div>
  );
}
