ALTER FUNCTION public.pos_line_price_ok(uuid,uuid,text,jsonb,integer,uuid[]) SECURITY INVOKER;
REVOKE EXECUTE ON FUNCTION public.guard_own_salary_change() FROM public, anon, authenticated;