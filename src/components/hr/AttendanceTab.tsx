import { useState } from 'react';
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

type Rec = { id: string; user_id: string; work_date: string; clock_in: string; clock_out: string | null; late_minutes: number; early_minutes: number; overtime_minutes: number; correction_reason: string | null };
const toLocalInput = (iso: string | null) => { if (!iso) return ''; const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

export function AttendanceTab({ mine = false }: { mine?: boolean }) {
  const { t, i18n } = useTranslation();
  const { tenantId, userId } = useHRAccess();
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
  });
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
      const { error } = await supabase.rpc('correct_attendance', { _user_id: edit!.user_id, _work_date: date, _clock_in: form.in ? new Date(form.in).toISOString() : null as unknown as string,
        _clock_out: form.out ? new Date(form.out).toISOString() : null as unknown as string, _reason: form.reason, _delete: del });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t('hr.saved')); setEdit(null); qc.invalidateQueries({ queryKey: ['hr'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const tpl = new Map((templates.data ?? []).map((x) => [x.id, x]));
  const status = (r?: Rec, onLeave?: boolean, scheduled?: boolean) => {
    if (r) return r.late_minutes > 0 ? <Badge variant="destructive">{t('hr.late')} · {t('hr.minutes', { n: r.late_minutes })}</Badge> : !r.clock_out ? <Badge>{t('hr.working')}</Badge> : <Badge variant="secondary">{t('hr.onTime')}</Badge>;
    if (onLeave) return <Badge variant="outline">{t('hr.onLeave')}</Badge>;
    if (scheduled) return date < new Date().toLocaleDateString('en-CA') ? <Badge variant="destructive">{t('hr.absent')}</Badge> : <Badge variant="outline">{t('hr.notYet')}</Badge>;
    return <span className="text-xs text-muted-foreground">{t('hr.off')}</span>;
  };
  const open = (user_id: string, name: string, rec?: Rec) => { setEdit({ user_id, name, rec }); setForm({ in: toLocalInput(rec?.clock_in ?? null) || `${date}T08:00`, out: toLocalInput(rec?.clock_out ?? null), reason: '' }); };

  if (mine) return (
    <Card><CardContent className="p-0">
      {recs.isLoading ? <Skeleton className="h-40 m-4" /> : (
      <Table><TableHeader><TableRow><TableHead>{t('hr.date')}</TableHead><TableHead>{t('hr.in')}</TableHead><TableHead>{t('hr.out')}</TableHead><TableHead>{t('hr.late')}</TableHead><TableHead>{t('hr.early')}</TableHead><TableHead>{t('hr.overtime')}</TableHead></TableRow></TableHeader>
        <TableBody>{(recs.data ?? []).map((r) => (<TableRow key={r.id}><TableCell><bdi dir="ltr">{r.work_date}</bdi></TableCell><TableCell>{timeOf(r.clock_in, i18n.language)}</TableCell><TableCell>{timeOf(r.clock_out, i18n.language)}</TableCell>
          <TableCell>{r.late_minutes ? t('hr.minutes', { n: r.late_minutes }) : '—'}</TableCell><TableCell>{r.early_minutes ? t('hr.minutes', { n: r.early_minutes }) : '—'}</TableCell><TableCell>{r.overtime_minutes ? t('hr.minutes', { n: r.overtime_minutes }) : '—'}</TableCell></TableRow>))}</TableBody></Table>)}
    </CardContent></Card>
  );

  const list = staff.data ?? [];
  const counts = { in: (recs.data ?? []).filter((r) => !r.clock_out).length, late: (recs.data ?? []).filter((r) => r.late_minutes > 0).length };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label>{t('hr.date')}</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-44" /></div>
        <Badge variant="secondary" className="h-8">{t('hr.working')}: {counts.in}</Badge>
        <Badge variant="destructive" className="h-8">{t('hr.late')}: {counts.late}</Badge>
      </div>
      <Card><CardContent className="p-0">
        {recs.isLoading || staff.isLoading ? <div className="p-4 space-y-2">{[0,1,2].map((i) => <Skeleton key={i} className="h-10" />)}</div> : (
        <Table><TableHeader><TableRow><TableHead>{t('hr.staff')}</TableHead><TableHead>{t('hr.shift')}</TableHead><TableHead>{t('hr.in')}</TableHead><TableHead>{t('hr.out')}</TableHead><TableHead>{t('hr.status')}</TableHead><TableHead>{t('hr.early')}</TableHead><TableHead>{t('hr.overtime')}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{list.map((s) => {
            const r = (recs.data ?? []).find((x) => x.user_id === s.user_id); const a = (asg.data ?? []).find((x) => x.user_id === s.user_id); const tp = a ? tpl.get(a.template_id) : undefined;
            const onLeave = (leaves.data ?? []).some((l) => l.user_id === s.user_id);
            return (<TableRow key={s.user_id}>
              <TableCell className="font-medium">{s.full_name}{r?.correction_reason && <Badge variant="outline" className="ms-2 text-[10px]">{t('hr.corrected')}</Badge>}</TableCell>
              <TableCell>{tp ? <span>{tp.name} <bdi dir="ltr" className="text-xs text-muted-foreground">{hhmm(tp.start_time)}–{hhmm(tp.end_time)}</bdi></span> : '—'}</TableCell>
              <TableCell>{timeOf(r?.clock_in ?? null, i18n.language)}</TableCell><TableCell>{timeOf(r?.clock_out ?? null, i18n.language)}</TableCell>
              <TableCell>{status(r, onLeave, !!tp)}</TableCell>
              <TableCell>{r?.early_minutes ? t('hr.minutes', { n: r.early_minutes }) : '—'}</TableCell><TableCell>{r?.overtime_minutes ? t('hr.minutes', { n: r.overtime_minutes }) : '—'}</TableCell>
              <TableCell className="text-end"><Button size="sm" variant="ghost" onClick={() => open(s.user_id, s.full_name, r)}>{t('hr.correct')}</Button></TableCell>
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
            {edit?.rec && <Button variant="destructive" disabled={!form.reason.trim() || save.isPending} onClick={() => save.mutate(true)}>{t('hr.deleteRecord')}</Button>}
            <Button disabled={!form.reason.trim() || !form.in || save.isPending} onClick={() => save.mutate(false)}>{t('hr.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
