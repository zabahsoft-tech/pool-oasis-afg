import { appDate } from '@/lib/dates/calendar';
import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { hhmm, timeOf } from '@/lib/hr/useHR';
import { dayStatus, formatHours, workedMinutes, type DayStatus } from '@/lib/hr/attendanceStatus';
import { canUseAttendanceDesk } from '@/lib/hr/attendanceDesk';
import { LogIn, LogOut, Search, ClipboardCheck } from 'lucide-react';

type Row = { user_id: string; full_name: string; role: string; work_date: string; shift_name: string | null; shift_start: string | null; shift_end: string | null;
  on_leave: boolean; record_id: string | null; clock_in: string | null; clock_out: string | null; late_minutes: number | null; early_minutes: number | null };

export default function AttendanceDesk() {
  const { t, i18n } = useTranslation();
  const { roles, tenant, canManageAccounting } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [, tick] = useState(0);
  const allowed = canUseAttendanceDesk(roles, canManageAccounting);
  const data = useQuery({
    queryKey: ['hr', 'desk', tenant?.id], enabled: !!tenant && allowed, refetchInterval: 30000,
    queryFn: async () => { const { data, error } = await (supabase.rpc as any)('attendance_desk_today'); if (error) throw error; return (data ?? []) as Row[]; },
  });
  useEffect(() => {
    if (!tenant?.id) return;
    const ch = supabase.channel(`desk-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attendance_records', filter: `tenant_id=eq.${tenant.id}` }, () => qc.invalidateQueries({ queryKey: ['hr', 'desk'] }))
      .subscribe();
    const iv = setInterval(() => tick((n) => n + 1), 60000);
    return () => { supabase.removeChannel(ch); clearInterval(iv); };
  }, [tenant?.id, qc]);
  const clock = useMutation({
    mutationFn: async ({ user_id, kind }: { user_id: string; kind: 'in' | 'out' }) => {
      const { error } = await (supabase.rpc as any)('officer_clock', { _user_id: user_id, _kind: kind }); if (error) throw error; return kind;
    },
    onSuccess: (k) => { toast.success(t(k === 'in' ? 'hr.clockedIn' : 'hr.clockedOut')); qc.invalidateQueries({ queryKey: ['hr'] }); },
    onError: (e) => toast.error(localizedError(e)),
  });

  const rows = useMemo(() => (data.data ?? []).map((r) => {
    const rec = r.clock_in ? { clock_in: r.clock_in, clock_out: r.clock_out, late_minutes: r.late_minutes ?? 0, early_minutes: r.early_minutes ?? 0 } : undefined;
    const shiftEnd = r.shift_end ? new Date(`${r.work_date}T${hhmm(r.shift_end)}`) : undefined;
    return { r, rec, st: dayStatus({ rec, onLeave: r.on_leave, scheduled: !!r.shift_start, date: r.work_date, today: r.work_date, shiftEnd }) };
  }), [data.data]);
  if (!allowed) return <Navigate to="/app" replace />;

  const filtered = rows.filter((x) => x.r.full_name?.toLowerCase().includes(q.trim().toLowerCase()));
  const c = (f: (x: typeof rows[number]) => boolean) => rows.filter(f).length;
  const stats: [string, number][] = [
    [t('hr.present'), c((x) => !!x.rec)], [t('hr.att.stillWorking'), c((x) => !!x.rec && !x.rec.clock_out)], [t('hr.late'), c((x) => (x.rec?.late_minutes ?? 0) > 0)],
    [t('hr.att.left'), c((x) => !!x.rec?.clock_out)], [t('hr.absent'), c((x) => x.st === 'absent')], [t('hr.onLeave'), c((x) => x.st === 'onLeave')]];
  const variant: Record<DayStatus, 'default' | 'secondary' | 'destructive' | 'outline'> = { working: 'default', late: 'destructive', early: 'outline', finished: 'secondary', missingOut: 'destructive', onLeave: 'outline', absent: 'destructive', notYet: 'outline', off: 'outline' };
  const label = (st: DayStatus, late = 0) => ({ working: t('hr.working'), late: `${t('hr.late')} · ${t('hr.minutes', { n: late })}`, early: t('hr.early'), finished: t('hr.att.finished'),
    missingOut: t('hr.att.missingOut'), onLeave: t('hr.onLeave'), absent: t('hr.absent'), notYet: t('hr.notYet'), off: t('hr.off') }[st]);
  const today = data.data?.[0]?.work_date ? new Date(`${data.data[0].work_date}T12:00`) : new Date();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold"><ClipboardCheck className="h-6 w-6 text-primary" />{t('desk.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('desk.subtitle')}</p>
          <p className="mt-1 text-sm font-medium">{appDate(today, i18n.language, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} · <span className="text-muted-foreground">{t('desk.todayOnly')}</span></p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('desk.search')} className="ps-9" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {stats.map(([l, n]) => <Card key={l}><CardContent className="p-3"><div className="text-xs text-muted-foreground">{l}</div><div className="text-2xl font-semibold tabular-nums">{n}</div></CardContent></Card>)}
      </div>
      {data.isLoading ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-36" />)}</div>
        : filtered.length === 0 ? <Card><CardContent className="p-8 text-center text-muted-foreground">{t('desk.empty')}</CardContent></Card>
        : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ r, rec, st }) => (
            <Card key={r.user_id} className={st === 'working' || st === 'late' ? 'border-primary/40' : ''}>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{r.full_name}</div>
                    <div className="text-xs text-muted-foreground">{t(`roles.${r.role}`)}{r.shift_start && <> · {r.shift_name} <bdi dir="ltr">{hhmm(r.shift_start)}–{hhmm(r.shift_end!)}</bdi></>}</div>
                  </div>
                  <Badge variant={variant[st]}>{label(st, rec?.late_minutes)}</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/50 p-2 text-center text-sm">
                  <div><div className="text-[11px] text-muted-foreground">{t('hr.in')}</div><div className="font-medium">{timeOf(r.clock_in, i18n.language)}</div></div>
                  <div><div className="text-[11px] text-muted-foreground">{t('hr.out')}</div><div className="font-medium">{timeOf(r.clock_out, i18n.language)}</div></div>
                  <div><div className="text-[11px] text-muted-foreground">{t('hr.att.worked')}</div><div className="font-medium"><bdi dir="ltr" className="tabular-nums">{rec ? formatHours(workedMinutes(rec)) : '—'}</bdi></div></div>
                </div>
                {!rec && !r.on_leave && <Button size="lg" className="w-full gap-2" disabled={clock.isPending} onClick={() => clock.mutate({ user_id: r.user_id, kind: 'in' })}><LogIn className="h-4 w-4 rtl:-scale-x-100" />{t('hr.clockIn')}</Button>}
                {rec && !rec.clock_out && <Button size="lg" variant="outline" className="w-full gap-2" disabled={clock.isPending} onClick={() => clock.mutate({ user_id: r.user_id, kind: 'out' })}><LogOut className="h-4 w-4 rtl:-scale-x-100" />{t('hr.clockOut')}</Button>}
              </CardContent>
            </Card>
          ))}
        </div>}
    </div>
  );
}
