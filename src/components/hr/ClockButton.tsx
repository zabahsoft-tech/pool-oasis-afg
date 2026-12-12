import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { LogIn, LogOut, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { localizedError } from '@/lib/feedback';
import { useAuth } from '@/lib/auth/AuthContext';
import { timeOf } from '@/lib/hr/useHR';
import { formatHours, isStaleOpen, workedMinutes } from '@/lib/hr/attendanceStatus';

/** Header clock in/out. Server time and the clock_in/clock_out RPCs are authoritative. */
export function ClockButton() {
  const { t, i18n } = useTranslation();
  const { user, roles, tenant } = useAuth();
  const qc = useQueryClient();
  const isStaff = roles.some((r) => r === 'tenant_admin' || r === 'receptionist' || r === 'shopkeeper' || r === 'attendance_officer');
  const today = new Date().toLocaleDateString('en-CA');
  const q = useQuery({
    queryKey: ['hr', 'my-latest', user?.id], refetchInterval: 60000, enabled: !!user && !!tenant && isStaff,
    queryFn: async () => {
      const { data, error } = await supabase.from('attendance_records').select('id, work_date, clock_in, clock_out')
        .eq('user_id', user!.id).order('clock_in', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error; return data;
    },
  });
  const m = useMutation({
    mutationFn: async (kind: 'in' | 'out') => {
      const { error } = await supabase.rpc(kind === 'in' ? 'clock_in' : 'clock_out'); if (error) throw error; return kind;
    },
    onSuccess: (k) => { toast.success(t(k === 'in' ? 'hr.clockedIn' : 'hr.clockedOut')); qc.invalidateQueries({ queryKey: ['hr'] }); },
    onError: (e) => toast.error(localizedError(e)),
  });
  if (!isStaff || !tenant) return null;
  const rec = q.data;
  const open = rec && !rec.clock_out && !isStaleOpen(rec);
  const done = rec && rec.clock_out && rec.work_date === today;
  if (done) return <span className="hidden sm:inline-flex items-center gap-1 text-xs text-muted-foreground"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />{t('hr.doneToday')}</span>;
  return (
    <Button size="sm" variant={open ? 'outline' : 'default'} className="h-8 rounded-full gap-1.5" disabled={m.isPending || q.isLoading}
      onClick={() => m.mutate(open ? 'out' : 'in')} title={open ? t('hr.clockedInAt', { time: timeOf(rec!.clock_in, i18n.language) }) : undefined}>
      {open ? <LogOut className="h-3.5 w-3.5 rtl:-scale-x-100" /> : <LogIn className="h-3.5 w-3.5 rtl:-scale-x-100" />}
      <span className="hidden sm:inline">{open ? t('hr.att.endDay') : t('hr.att.startDay')}</span>
      {open && <span className="hidden md:inline text-xs text-muted-foreground">· <bdi dir="ltr">{timeOf(rec!.clock_in, i18n.language)} · {formatHours(workedMinutes(rec!))}</bdi></span>}
    </Button>
  );
}
