import { useState } from 'react';
import { appDate } from '@/lib/dates/calendar';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { leaveDays, leaveRemaining, type LeaveType } from '@/lib/hr/model';
import { useHRAccess, useHRSettings, useStaffList } from '@/lib/hr/useHR';

type Leave = { id: string; user_id: string; leave_type: LeaveType; starts_on: string; ends_on: string; reason: string | null; status: string; review_note: string | null };
const TYPES: LeaveType[] = ['annual', 'sick', 'unpaid', 'other'];

export function LeaveTab() {
  const { t } = useTranslation();
  const { isManager, tenantId, userId } = useHRAccess();
  const qc = useQueryClient();
  const settings = useHRSettings(); const staff = useStaffList();
  const today = new Date().toLocaleDateString('en-CA');
  const [form, setForm] = useState({ type: 'annual' as LeaveType, from: today, to: today, reason: '' });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const list = useQuery({
    queryKey: ['hr', 'leave', tenantId], enabled: !!tenantId,
    queryFn: async () => { const { data, error } = await supabase.from('leave_requests').select('*').eq('tenant_id', tenantId!).order('created_at', { ascending: false }).limit(200); if (error) throw error; return (data ?? []) as Leave[]; },
  });
  const submit = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('leave_requests').insert({ tenant_id: tenantId!, user_id: userId!, leave_type: form.type, starts_on: form.from, ends_on: form.to, reason: form.reason || null });
      if (error) throw error;
    },
    onSuccess: () => { toast.success(t('hr.leave.submitted')); setForm({ ...form, reason: '' }); qc.invalidateQueries({ queryKey: ['hr', 'leave'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const review = useMutation({
    mutationFn: async ({ id, approve }: { id: string; approve: boolean }) => { const { error } = await supabase.rpc('review_leave', { _id: id, _approve: approve, _note: notes[id] || undefined }); if (error) throw error; },
    onSuccess: () => { toast.success(t('hr.leave.reviewed')); qc.invalidateQueries({ queryKey: ['hr'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const withdraw = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('leave_requests').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr', 'leave'] }), onError: (e) => toast.error(localizedError(e)),
  });
  const mine = (list.data ?? []).filter((l) => l.user_id === userId);
  const year = new Date().getFullYear();
  const s = settings.data;
  const names = new Map((staff.data ?? []).map((x) => [x.user_id, x.full_name]));
  const days = leaveDays(form.from, form.to);
  const badge = (st: string) => <Badge variant={st === 'approved' ? 'default' : st === 'declined' ? 'destructive' : 'outline'}>{t(`hr.leave.${st}`)}</Badge>;
  const rows = isManager ? list.data ?? [] : mine;

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <Card><CardHeader><CardTitle className="text-base">{t('hr.leave.request')}</CardTitle>
        {s && <p className="text-xs text-muted-foreground">{t('hr.leave.balance', { a: leaveRemaining(s.annual_leave_days, mine, 'annual', year), s: leaveRemaining(s.sick_leave_days, mine, 'sick', year) })}</p>}
      </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1"><Label>{t('hr.leave.type')}</Label>
            <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as LeaveType })}><SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{TYPES.map((x) => <SelectItem key={x} value={x}>{t(`hr.leave.types.${x}`)}</SelectItem>)}</SelectContent></Select></div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1"><Label>{t('hr.leave.from')}</Label><Input type="date" value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value, to: e.target.value > form.to ? e.target.value : form.to })} /></div>
            <div className="space-y-1"><Label>{t('hr.leave.to')}</Label><Input type="date" min={form.from} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div>
          </div>
          <p className="text-xs text-muted-foreground">{t('hr.leave.days', { n: days })}</p>
          <div className="space-y-1"><Label>{t('hr.leave.reason')}</Label><Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
          <Button className="w-full" disabled={days < 1 || submit.isPending} onClick={() => submit.mutate()}>{t('hr.leave.submit')}</Button>
        </CardContent></Card>
      <Card><CardContent className="p-0 overflow-x-auto">
        {!rows.length ? <p className="p-6 text-sm text-muted-foreground">{t('hr.leave.empty')}</p> : (
        <Table><TableHeader><TableRow>{isManager && <TableHead>{t('hr.staff')}</TableHead>}<TableHead>{t('hr.leave.type')}</TableHead><TableHead>{t('hr.leave.from')}</TableHead><TableHead>{t('hr.leave.to')}</TableHead><TableHead>{t('hr.leave.reason')}</TableHead><TableHead>{t('hr.status')}</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{rows.map((l) => (<TableRow key={l.id}>
            {isManager && <TableCell className="font-medium">{names.get(l.user_id) ?? '—'}</TableCell>}
            <TableCell>{t(`hr.leave.types.${l.leave_type}`)} <span className="text-xs text-muted-foreground">({t('hr.leave.days', { n: leaveDays(l.starts_on, l.ends_on) })})</span></TableCell>
            <TableCell><bdi>{appDate(l.starts_on)}</bdi></TableCell><TableCell><bdi>{appDate(l.ends_on)}</bdi></TableCell>
            <TableCell className="max-w-[220px] truncate">{l.reason}{l.review_note && <div className="text-xs text-muted-foreground">{l.review_note}</div>}</TableCell>
            <TableCell>{badge(l.status)}</TableCell>
            <TableCell className="text-end">{l.status === 'pending' && (isManager ? (
              <div className="flex items-center justify-end gap-1">
                <Input className="h-8 w-28" placeholder={t('hr.leave.note')} value={notes[l.id] ?? ''} onChange={(e) => setNotes({ ...notes, [l.id]: e.target.value })} />
                <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: l.id, approve: true })}>{t('hr.leave.approve')}</Button>
                <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => review.mutate({ id: l.id, approve: false })}>{t('hr.leave.decline')}</Button>
              </div>) : l.user_id === userId && <Button size="sm" variant="ghost" onClick={() => withdraw.mutate(l.id)}>{t('hr.leave.withdraw')}</Button>)}</TableCell>
          </TableRow>))}</TableBody></Table>)}
      </CardContent></Card>
    </div>
  );
}
