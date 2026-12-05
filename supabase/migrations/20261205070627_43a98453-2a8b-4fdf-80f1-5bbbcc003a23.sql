CREATE OR REPLACE FUNCTION public.active_membership_for(_customer_id uuid)
RETURNS public.memberships
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result public.memberships;
BEGIN
 IF NOT public.can_view_accounting() AND NOT public.is_my_customer(_customer_id) THEN RAISE EXCEPTION 'not_authorized'; END IF;
 SELECT * INTO result FROM public.memberships
 WHERE customer_id=_customer_id
 AND (tenant_id=public.current_tenant_id() OR public.is_my_customer(_customer_id))
 AND status='active' AND (expires_at IS NULL OR expires_at>now())
 AND (entries_total IS NULL OR entries_used<entries_total)
 ORDER BY CASE WHEN expires_at IS NULL THEN 1 ELSE 0 END, expires_at ASC NULLS LAST, (coalesce(entries_total,0)-entries_used) ASC LIMIT 1;
 RETURN result;
END $$;