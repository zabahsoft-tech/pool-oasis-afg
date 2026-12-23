ALTER FUNCTION public.approve_shift_overage(uuid) SET SCHEMA private;
REVOKE ALL ON FUNCTION private.approve_shift_overage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.approve_shift_overage(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_shift_overage(_session_id uuid)
RETURNS public.cashbox_sessions LANGUAGE sql SECURITY INVOKER SET search_path TO 'public' AS $$
  SELECT private.approve_shift_overage(_session_id);
$$;
REVOKE ALL ON FUNCTION public.approve_shift_overage(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_shift_overage(uuid) TO authenticated;