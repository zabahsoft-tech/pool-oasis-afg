import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth/AuthContext';
import { DEFAULT_HOURS, type DayHours } from './model';
import { HR_STAFF_ROLES } from '@/lib/staff/login';
import { canEditHRRecord, canEditHRSalary } from './recordAccess';

export type HRSettings = {
  tenant_id: string; timezone: string; opening_hours: DayHours[]; grace_minutes: number; late_per_minute: number; early_per_minute: number;
  absence_mode: 'day' | 'fixed'; absence_fixed: number; overtime_per_hour: number; working_days_per_month: number; annual_leave_days: number; sick_leave_days: number;
};
export type StaffMember = { user_id: string; full_name: string; role: string };
export type ShiftTemplate = { id: string; name: string; start_time: string; end_time: string; break_minutes: number; color: string; active: boolean };

export const money = (n: number) => `${Math.round(n || 0).toLocaleString()} ؋`;

export function useHRAccess() {
  const { roles, canManageAccounting, tenant, user } = useAuth();
  const isManager = canManageAccounting || roles.includes('tenant_admin');
  const canEditRecord = (targetId: string) => canEditHRRecord(user?.id, targetId, isManager, roles.includes('super_admin'));
  const sole = useQuery({
    queryKey: ['hr', 'own-salary-allowed', tenant?.id, user?.id], enabled: !!tenant?.id && !!user?.id && isManager, staleTime: 60000,
    queryFn: async () => { const { data, error } = await (supabase.rpc as any)('hr_can_set_own_salary'); if (error) throw error; return !!data; },
  });
  const canEditSalary = (targetId: string) => canEditHRSalary(user?.id, targetId, isManager, roles.includes('super_admin'), sole.data === true);
  return { isManager, tenantId: tenant?.id, userId: user?.id, canEditRecord, canEditSalary };
}

export function useHRSettings() {
  const { tenantId } = useHRAccess();
  return useQuery({
    queryKey: ['hr', 'settings', tenantId], enabled: !!tenantId,
    queryFn: async (): Promise<HRSettings> => {
      const { data, error } = await supabase.from('hr_settings').select('*').eq('tenant_id', tenantId!).maybeSingle();
      if (error) throw error;
      const base: HRSettings = { tenant_id: tenantId!, timezone: 'Asia/Kabul', opening_hours: DEFAULT_HOURS, grace_minutes: 10, late_per_minute: 0, early_per_minute: 0,
        absence_mode: 'day', absence_fixed: 0, overtime_per_hour: 0, working_days_per_month: 26, annual_leave_days: 20, sick_leave_days: 10 };
      if (!data) return base;
      const hours = Array.isArray(data.opening_hours) && data.opening_hours.length ? (data.opening_hours as unknown as DayHours[]) : DEFAULT_HOURS;
      return { ...base, ...(data as unknown as HRSettings), opening_hours: hours };
    },
  });
}

export function useStaffList() {
  const { tenantId } = useHRAccess();
  return useQuery({
    queryKey: ['hr', 'staff', tenantId], enabled: !!tenantId,
    queryFn: async (): Promise<StaffMember[]> => {
      const { data: roles, error } = await supabase.from('user_roles').select('user_id, role').eq('tenant_id', tenantId!).in('role', [...HR_STAFF_ROLES]);
      if (error) throw error;
      const ids = [...new Set((roles ?? []).map((r) => r.user_id))];
      if (!ids.length) return [];
      const { data: profs } = await supabase.from('profiles').select('id, full_name, active').in('id', ids);
      const byId = new Map((profs ?? []).map((p) => [p.id, p]));
      return ids.filter((id) => byId.get(id)?.active !== false).map((id) => ({
        user_id: id, full_name: byId.get(id)?.full_name || '—', role: roles!.find((r) => r.user_id === id)!.role,
      })).sort((a, b) => a.full_name.localeCompare(b.full_name));
    },
  });
}

export function useShiftTemplates() {
  const { tenantId } = useHRAccess();
  return useQuery({
    queryKey: ['hr', 'templates', tenantId], enabled: !!tenantId,
    queryFn: async (): Promise<ShiftTemplate[]> => {
      const { data, error } = await supabase.from('shift_templates').select('*').eq('tenant_id', tenantId!).eq('active', true).order('start_time');
      if (error) throw error; return (data ?? []) as ShiftTemplate[];
    },
  });
}

export const hhmm = (t: string) => t.slice(0, 5);
export const timeOf = (iso: string | null, lang: string) => iso ? new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }) : '—';
