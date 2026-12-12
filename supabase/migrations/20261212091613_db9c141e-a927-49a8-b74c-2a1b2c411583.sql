ALTER FUNCTION public.attendance_missing_clockouts() SET SCHEMA private;
REVOKE ALL ON FUNCTION private.attendance_missing_clockouts() FROM public, anon;
GRANT EXECUTE ON FUNCTION private.attendance_missing_clockouts() TO authenticated, service_role;
CREATE FUNCTION public.attendance_missing_clockouts()
 RETURNS TABLE(record_id uuid, user_id uuid, full_name text, work_date date, clock_in timestamptz)
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO 'public' AS $$ SELECT * FROM private.attendance_missing_clockouts() $$;
REVOKE ALL ON FUNCTION public.attendance_missing_clockouts() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.attendance_missing_clockouts() TO authenticated, service_role;