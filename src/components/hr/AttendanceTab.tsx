import { useState } from 'react';
import { appDate } from '@/lib/dates/calendar';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { hhmm, timeOf, useHRAccess, useShiftTemplates, useStaffList } from '@/lib/hr/useHR';
import { useEffect } from 'react';
import { dayStatus, formatHours, shiftEndAt, workedMinutes, type DayStatus } from '@/lib/hr/attendanceStatus';
import { LogIn, LogOut } from 'lucide-react';

type Rec = { id: string; user_id: string; work_date: string; clock_in: string; clock_out: string | null; late_minutes: number; early_minutes: number; overtime_minutes: number; correction_reason: string | null };
const toLocalInput = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function AttendanceTab({ mine = false }: { mine?: boolean }) {
  const { t, i18n } = useTranslation();
  const { tenantId, userId, canEditRecord } = useHRAccess();
  const qc = useQueryClient();
  const [date, setDate] = useState(() => new Date().toLocaleDateString('en-CA'));
  const [edit, setEdit] = useState<{ user_id: string; name: string; rec?: Rec } | null>(null);
  const [form, setForm] = useState({ in: '', out: '', reason: '' });
  const staff = useStaffList(); const templates = useShiftTemplates();
  const recs = useQuery({
    queryKey: ['hr', 'attendance', tenantId, mine ? 'me' : date], enabled: !!tenantId,
    queryFn: async () => {
      let q = supabase.from('attendance_records').select('*').eq('tenant_id', tenantId!);
      q = mine ? q.eq('user_id', userId!).order('work_date', { ascending: false }).limit(62) : q.eq('work_date', date);
      const { data, error } = await q; if (error) throw error; return (data ?? []) as Rec[];
    },
    refetchInterval: 30000,
  });
  useEffect(() => {
    if (!tenantId) return;
    const ch = supabase.channel(`att-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_records', filter: `tenant_id=eq.${tenantId}` }, () => qc.invalidateQueries({ queryKey: ['hr', 'attendance'] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tenantId, qc]);
  const asg = useQuery({
    queryKey: ['hr', 'assignments-day', tenantId, date], enabled: !!tenantId && !mine,
    queryFn: async () => { const { data } = await supabase.from('shift_assignments').select('user_id,template_id').eq('tenant_id', tenantId!).eq('work_date', date); return data ?? []; },
  });
  const leaves = useQuery({
    queryKey: ['hr', 'leave-day', tenantId, date], enabled: !!tenantId && !mine,
    queryFn: async () => { const { data } = await supabase.from('leave_requests').select('user_id').eq('tenant_id', tenantId!).eq('status', 'approved').lte('starts_on', date).gte('ends_on', date); return data ?? []; },
  });
  const save = useMutation({
    mutationFn: async (del: boolean) => {
      if (!edit || !canEditRecord(edit.user_id)) throw new Error('hr_self_change_forbidden');
      const { error } = await supabase.rpc('correct_attendance', { _user_id: edit.user_id, _work_date: date, _clock_in: form.in ? new Date(form.in).toISOString() : null as unknown as string,
        _clock_out: form.out ? new Date(form.out).toISOString() : null as unknown as string, _reason: form.reason, _delete: del });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t('hr.saved')); setEdit(null); qc.invalidateQueries({ queryKey: ['hr'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const quick = useMutation({
    mutationFn: async ({ user_id, rec, kind }: { user_id: string; rec?: Rec; kind: 'in' | 'out' }) => {
      if (!canEditRecord(user_id)) throw new Error('hr_self_change_forbidden');
      if (kind === 'out' && !rec) return;
      const now = new Date().toISOString();
      const { error } = await supabase.rpc('correct_attendance', { _user_id: user_id, _work_date: date, _clock_in: kind === 'in' ? now : rec?.clock_in ?? '',
        _clock_out: kind === 'out' ? now : null as unknown as string, _reason: t('hr.att.quickReason'), _delete: false });
      if (error) throw error; return kind;
    },
    onSuccess: (k) => { toast.success(t(k === 'in' ? 'hr.clockedIn' : 'hr.clockedOut')); qc.invalidateQueries({ queryKey: ['hr'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const missing = useQuery({
    queryKey: ['hr', 'attendance', 'missing', tenantId], enabled: !!tenantId && !mine,
    queryFn: async () => { const { data, error } = await (supabase.rpc as any)('attendance_missing_clockouts'); if (error) throw error;
      return (data ?? []) as { record_id: string; user_id: string; full_name: string; work_date: string; clock_in: string }[]; },
  });
  const today = new Date().toLocaleDateString('en-CA');
  const badge = (st: DayStatus, r?: Rec) => {
    const map: Record<DayStatus, [string, 'default' | 'secondary' | 'destructive' | 'outline']> = {
      working: [t('hr.working'), 'default'], late: [`${t('hr.late')} · ${t('hr.minutes', { n: r?.late_minutes ?? 0 })}`, 'destructive'], early: [t('hr.early'), 'outline'],
      finished: [t('hr.att.finished'), 'secondary'], missingOut: [t('hr.att.missingOut'), 'destructive'], onLeave: [t('hr.onLeave'), 'outline'],
      absent: [t('hr.absent'), 'destructive'], notYet: [t('hr.notYet'), 'outline'], off: [t('hr.off'), 'outline'] };
    const [label, v] = map[st]; return <Badge variant={v}>{label}</Badge>;
  };
  const tpl = new Map((templates.data ?? []).map((x) => [x.id, x]));
  const open = (user_id: string, name: string, rec?: Rec) => { if (!canEditRecord(user_id)) return; setEdit({ user_id, name, rec }); setForm({ in: toLocalInput(rec?.clock_in ?? null) || `${date}T08:00`, out: toLocalInput(rec?.clock_out ?? null), reason: '' }); };

  if (mine) return (
    <Card><CardContent className="p-0">
      {recs.isLoading ? <Skeleton className="h-40 m-4" /> : (
      <Table><TableHeader><TableRow><TableHead>{t('hr.date')}</TableHead><TableHead>{t('hr.in')}</TableHead><TableHead>{t('hr.out')}</TableHead><TableHead>{t('hr.att.worked')}</TableHead><TableHead>{t('hr.status')}</TableHead><TableHead>{t('hr.late')}</TableHead><TableHead>{t('hr.early')}</TableHead><TableHead>{t('hr.overtime')}</TableHead></TableRow></TableHeader>
        <TableBody>{(recs.data ?? []).map((r) => (<TableRow key={r.id}><TableCell><bdi>{appDate(r.work_date, i18n.language)}</bdi></TableCell><TableCell>{timeOf(r.clock_in, i18n.language)}</TableCell><TableCell>{timeOf(r.clock_out, i18n.language)}</TableCell><TableCell><bdi dir="ltr" className="tabular-nums">{formatHours(workedMinutes(r))}</bdi></TableCell><TableCell>{badge(dayStatus({ rec: r, date: r.work_date, today }), r)}</TableCell>
          <TableCell>{r.late_minutes ? t('hr.minutes', { n: r.late_minutes }) : '—'}</TableCell><TableCell>{r.early_minutes ? t('hr.minutes', { n: r.early_minutes }) : '—'}</TableCell><TableCell>{r.overtime_minutes ? t('hr.minutes', { n: r.overtime_minutes }) : '—'}</TableCell></TableRow>))}</TableBody></Table>)}
    </CardContent></Card>
  );

  const list = staff.data ?? [];
  const rows = list.map((s) => {
    const r = (recs.data ?? []).find((x) => x.user_id === s.user_id); const a = (asg.data ?? []).find((x) => x.user_id === s.user_id); const tp = a ? tpl.get(a.template_id) : undefined;
    const onLeave = (leaves.data ?? []).some((l) => l.user_id === s.user_id);
    const shiftEnd = tp ? shiftEndAt(date, hhmm(tp.start_time), hhmm(tp.end_time)) : undefined;
    return { s, r, tp, st: dayStatus({ rec: r, onLeave, scheduled: !!tp, date, today, shiftEnd }) };
  });
  const c = (f: (x: typeof rows[number]) => boolean) => rows.filter(f).length;
  const stats: [string, number][] = [
    [t('hr.present'), c((x) => !!x.r)], [t('hr.att.stillWorking'), c((x) => !!x.r && !x.r.clock_out)], [t('hr.late'), c((x) => (x.r?.late_minutes ?? 0) > 0)],
    [t('hr.att.left'), c((x) => !!x.r?.clock_out)], [t('hr.absent'), c((x) => x.st === 'absent')], [t('hr.onLeave'), c((x) => x.st === 'onLeave')]];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h3 className="font-semibold">{t('hr.att.dayView')}</h3><p className="text-sm text-muted-foreground">{t('hr.att.dayHint')}</p></div>
        <div className="space-y-1"><Label>{t('hr.date')}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" /></div>
      </div>
      {(missing.data?.length ?? 0) > 0 && (
        <Card className="border-destructive/40"><CardContent className="space-y-2 p-4">
          <div><div className="font-semibold text-destructive">{t('hr.att.missingTitle', { n: missing.data!.length })}</div><p className="text-sm text-muted-foreground">{t('hr.att.missingHint')}</p></div>
          <div className="divide-y">{missing.data!.map((m) => (
            <div key={m.record_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span className="font-medium">{m.full_name}</span>
              <span className="text-muted-foreground"><bdi>{appDate(m.work_date, i18n.language)}</bdi> · {t('hr.in')} {timeOf(m.clock_in, i18n.language)}</span>
              {!canEditRecord(m.user_id) && <span className="text-xs text-muted-foreground">{t('hr.errors.hr_self_change_forbidden')}</span>}
              <Button size="sm" variant="outline" disabled={!canEditRecord(m.user_id)} title={!canEditRecord(m.user_id) ? t('hr.errors.hr_self_change_forbidden') : undefined} onClick={() => { if (!canEditRecord(m.user_id)) return; setDate(m.work_date); setEdit({ user_id: m.user_id, name: m.full_name, rec: { id: m.record_id, user_id: m.user_id, work_date: m.work_date, clock_in: m.clock_in, clock_out: null, late_minutes: 0, early_minutes: 0, overtime_minutes: 0, correction_reason: null } });
                setForm({ in: toLocalInput(m.clock_in), out: '', reason: '' }); }}>{t('hr.att.addClockOut')}</Button>
            </div>))}</div>
        </CardContent></Card>)}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([l, n]) => <Card key={l}><CardContent className="p-3"><div className="text-xs text-muted-foreground">{l}</div><div className="text-2xl font-semibold tabular-nums">{n}</div></CardContent></Card>)}
      </div>
      <Card><CardContent className="p-0">
        {recs.isLoading || staff.isLoading ? <div className="p-4 space-y-2">{[0,1,2].map((i) => <Skeleton key={i} className="h-10" />)}</div> : (
        <Table><TableHeader><TableRow><TableHead>{t('hr.staff')}</TableHead><TableHead>{t('hr.shift')}</TableHead><TableHead>{t('hr.in')}</TableHead><TableHead>{t('hr.out')}</TableHead><TableHead>{t('hr.att.worked')}</TableHead><TableHead>{t('hr.status')}</TableHead><TableHead>{t('hr.overtime')}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{rows.map(({ s, r, tp, st }) => {
            return (<TableRow key={s.user_id}>
              <TableCell className="font-medium">{s.full_name}{r?.correction_reason && <Badge variant="outline" className="ms-2 text-[10px]">{t('hr.corrected')}</Badge>}{!canEditRecord(s.user_id) && <p className="max-w-64 text-xs font-normal text-muted-foreground">{t('hr.errors.hr_self_change_forbidden')}</p>}</TableCell>
              <TableCell>{tp ? <span>{tp.name} <bdi dir="ltr" className="text-xs text-muted-foreground">{hhmm(tp.start_time)}–{hhmm(tp.end_time)}</bdi></span> : '—'}</TableCell>
              <TableCell>{timeOf(r?.clock_in ?? null, i18n.language)}</TableCell><TableCell>{timeOf(r?.clock_out ?? null, i18n.language)}</TableCell>
              <TableCell>{r ? <bdi dir="ltr" className="tabular-nums">{formatHours(workedMinutes(r))}</bdi> : '—'}</TableCell>
              <TableCell>{badge(st, r)}</TableCell>
              <TableCell>{r?.overtime_minutes ? t('hr.minutes', { n: r.overtime_minutes }) : '—'}</TableCell>
              <TableCell className="text-end whitespace-nowrap">
                {date === today && !r && st !== 'onLeave' && <Button size="sm" variant="outline" className="gap-1" disabled={quick.isPending || !canEditRecord(s.user_id)} onClick={() => quick.mutate({ user_id: s.user_id, kind: 'in' })}><LogIn className="h-3.5 w-3.5 rtl:-scale-x-100" />{t('hr.att.nowIn')}</Button>}
                {r && !r.clock_out && <Button size="sm" variant="outline" className="gap-1" disabled={quick.isPending || !canEditRecord(s.user_id)} onClick={() => quick.mutate({ user_id: s.user_id, rec: r, kind: 'out' })}><LogOut className="h-3.5 w-3.5 rtl:-scale-x-100" />{t('hr.att.nowOut')}</Button>}
                <Button size="sm" variant="ghost" disabled={!canEditRecord(s.user_id)} title={!canEditRecord(s.user_id) ? t('hr.errors.hr_self_change_forbidden') : undefined} onClick={() => open(s.user_id, s.full_name, r)}>{t('hr.correct')}</Button>
              </TableCell>
            </TableRow>);
          })}</TableBody></Table>)}
      </CardContent></Card>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent><DialogHeader><DialogTitle>{t('hr.correction')} · {edit?.name}</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><Label>{t('hr.in')}</Label><Input type="datetime-local" value={form.in} onChange={(e) => setForm({ ...form, in: e.target.value })} /></div>
              <div className="space-y-1"><Label>{t('hr.out')}</Label><Input type="datetime-local" value={form.out} onChange={(e) => setForm({ ...form, out: e.target.value })} /></div></div>
            <div className="space-y-1"><Label>{t('hr.reason')}</Label><Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          </div>
          <DialogFooter className="gap-2">
            {edit?.rec && <Button variant="destructive" disabled={!canEditRecord(edit.user_id) || !form.reason.trim() || save.isPending} onClick={() => save.mutate(true)}>{t('hr.deleteRecord')}</Button>}
            <Button disabled={!edit || !canEditRecord(edit.user_id) || !form.reason.trim() || !form.in || save.isPending} onClick={() => save.mutate(false)}>{t('hr.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
