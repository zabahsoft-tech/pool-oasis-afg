import { appDate } from '@/lib/dates/calendar';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ChevronLeft, ChevronRight, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { addDays, isoDate, weekStart } from '@/lib/hr/model';
import { hhmm, useHRAccess, useHRSettings, useShiftTemplates, useStaffList } from '@/lib/hr/useHR';

type Asg = { id: string; user_id: string; template_id: string; work_date: string };

export function ScheduleTab() {
  const { t, i18n } = useTranslation();
  const { isManager, tenantId, userId } = useHRAccess();
  const qc = useQueryClient();
  const [start, setStart] = useState(() => weekStart(new Date()));
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const from = isoDate(days[0]), to = isoDate(days[6]);
  const settings = useHRSettings(); const staff = useStaffList(); const templates = useShiftTemplates();
  const asg = useQuery({
    queryKey: ['hr', 'assignments', tenantId, from], enabled: !!tenantId,
    queryFn: async () => {
      const { data, error } = await supabase.from('shift_assignments').select('id,user_id,template_id,work_date').eq('tenant_id', tenantId!).gte('work_date', from).lte('work_date', to);
      if (error) throw error; return (data ?? []) as Asg[];
    },
  });
  const set = useMutation({
    mutationFn: async ({ user_id, date, template }: { user_id: string; date: string; template: string }) => {
      if (template === 'off') {
        const { error } = await supabase.from('shift_assignments').delete().eq('tenant_id', tenantId!).eq('user_id', user_id).eq('work_date', date); if (error) throw error;
      } else {
        const { error } = await supabase.from('shift_assignments').upsert({ tenant_id: tenantId!, user_id, work_date: date, template_id: template }, { onConflict: 'tenant_id,user_id,work_date' }); if (error) throw error;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hr', 'assignments'] }), onError: (e) => toast.error(localizedError(e)),
  });
  const copy = useMutation({
    mutationFn: async () => {
      const pf = isoDate(addDays(start, -7)), pt = isoDate(addDays(start, -1));
      const { data, error } = await supabase.from('shift_assignments').select('user_id,template_id,work_date').eq('tenant_id', tenantId!).gte('work_date', pf).lte('work_date', pt);
      if (error) throw error;
      const rows = (data ?? []).map((r) => ({ tenant_id: tenantId!, user_id: r.user_id, template_id: r.template_id, work_date: isoDate(addDays(new Date(`${r.work_date}T00:00:00Z`), 7)) }));
      if (rows.length) { const { error: e2 } = await supabase.from('shift_assignments').upsert(rows, { onConflict: 'tenant_id,user_id,work_date' }); if (e2) throw e2; }
    },
    onSuccess: () => { toast.success(t('hr.copied')); qc.invalidateQueries({ queryKey: ['hr', 'assignments'] }); }, onError: (e) => toast.error(localizedError(e)),
  });
  const tplById = new Map((templates.data ?? []).map((x) => [x.id, x]));
  const hours = settings.data?.opening_hours ?? [];
  const rows = (staff.data ?? []).filter((s) => isManager || s.user_id === userId || (asg.data ?? []).some((a) => a.user_id === s.user_id));
  const dayLabel = (d: Date) => appDate(d, i18n.language, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => setStart(addDays(start, -7))} aria-label={t('hr.prevWeek')}><ChevronLeft className="h-4 w-4 rtl:-scale-x-100" /></Button>
        <span className="font-medium">{t('hr.week', { date: dayLabel(days[0]) })}</span>
        <Button variant="outline" size="icon" onClick={() => setStart(addDays(start, 7))} aria-label={t('hr.nextWeek')}><ChevronRight className="h-4 w-4 rtl:-scale-x-100" /></Button>
        {isManager && <Button variant="secondary" className="ms-auto gap-2" disabled={copy.isPending} onClick={() => copy.mutate()}><Copy className="h-4 w-4" />{t('hr.copyLastWeek')}</Button>}
      </div>
      <Card><CardContent className="p-0 overflow-x-auto">
        {staff.isLoading || asg.isLoading ? <div className="p-4 space-y-2">{[0,1,2].map((i) => <Skeleton key={i} className="h-10" />)}</div> : (
        <table className="w-full text-sm min-w-[860px]">
          <thead><tr className="border-b bg-muted/40">
            <th className="p-3 text-start font-medium">{t('hr.staff')}</th>
            {days.map((d) => { const h = hours.find((x) => x.day === d.getUTCDay()); return (
              <th key={d.toISOString()} className="p-3 text-start font-medium">
                <div>{dayLabel(d)}</div>
                <div className="text-[11px] font-normal text-muted-foreground"><bdi dir="ltr">{h?.open ? `${h.from}–${h.to}` : t('hr.closedDay')}</bdi></div>
              </th>); })}
          </tr></thead>
          <tbody>{rows.map((s) => (
            <tr key={s.user_id} className="border-b last:border-0">
              <td className="p-3 font-medium whitespace-nowrap">{s.full_name}<div className="text-xs text-muted-foreground">{t(`roles.${s.role}`, { defaultValue: s.role })}</div></td>
              {days.map((d) => {
                const date = isoDate(d); const a = (asg.data ?? []).find((x) => x.user_id === s.user_id && x.work_date === date); const tp = a ? tplById.get(a.template_id) : undefined;
                const closed = !hours.find((x) => x.day === d.getUTCDay())?.open;
                return (
                  <td key={date} className="p-2 align-top">
                    {isManager ? (
                      <Select value={a?.template_id ?? 'off'} onValueChange={(v) => set.mutate({ user_id: s.user_id, date, template: v })}>
                        <SelectTrigger className={`h-9 text-xs ${tp ? 'border-primary/40 bg-primary/10' : closed ? 'opacity-60' : ''}`}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="off">{t('hr.off')}</SelectItem>
                          {(templates.data ?? []).map((x) => <SelectItem key={x.id} value={x.id}>{x.name} · {hhmm(x.start_time)}–{hhmm(x.end_time)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    ) : tp ? (
                      <div className="rounded-md border border-primary/40 bg-primary/10 px-2 py-1.5 text-xs"><div className="font-medium">{tp.name}</div><bdi dir="ltr">{hhmm(tp.start_time)}–{hhmm(tp.end_time)}</bdi></div>
                    ) : <span className="text-xs text-muted-foreground">{t('hr.off')}</span>}
                  </td>);
              })}
            </tr>))}
          </tbody>
        </table>)}
      </CardContent></Card>
    </div>
  );
}
