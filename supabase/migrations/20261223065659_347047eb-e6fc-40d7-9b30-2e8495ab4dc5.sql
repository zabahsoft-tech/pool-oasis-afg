DROP INDEX IF EXISTS public.shift_assignments_user_day_uidx;
CREATE UNIQUE INDEX shift_assignments_user_day_uidx ON public.shift_assignments (tenant_id, user_id, work_date);
DROP INDEX IF EXISTS public.shift_assignments_employee_day_uidx;
CREATE UNIQUE INDEX shift_assignments_employee_day_uidx ON public.shift_assignments (tenant_id, employee_id, work_date);