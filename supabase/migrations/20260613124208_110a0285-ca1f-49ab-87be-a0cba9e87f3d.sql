
-- Fix 1: Make current_tenant_id() resolve via explicit context (request header) when user has multiple tenants
CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  imp uuid;
  tid uuid;
  hdr_tid uuid;
  role_count int;
  headers_json text;
begin
  -- Super admin impersonation takes priority
  if public.is_super_admin() then
    select tenant_id into imp from public.super_admin_impersonations where user_id = auth.uid();
    if imp is not null then return imp; end if;
  end if;

  -- Try explicit tenant context from request header `x-tenant-id`
  begin
    headers_json := current_setting('request.headers', true);
    if headers_json is not null then
      hdr_tid := nullif(headers_json::json->>'x-tenant-id','')::uuid;
    end if;
  exception when others then
    hdr_tid := null;
  end;

  if hdr_tid is not null then
    -- Validate caller has a role in that tenant
    perform 1 from public.user_roles
      where user_id = auth.uid() and tenant_id = hdr_tid;
    if found then
      return hdr_tid;
    end if;
    -- super admins can target any tenant via header
    if public.is_super_admin() then
      return hdr_tid;
    end if;
  end if;

  -- Fallback: only resolve when user has exactly ONE tenant role.
  -- Returning NULL on ambiguity is safe because tenant_id comparisons become NULL and RLS denies.
  select count(distinct tenant_id) into role_count from public.user_roles
    where user_id = auth.uid() and tenant_id is not null;

  if role_count = 1 then
    select tenant_id into tid from public.user_roles
      where user_id = auth.uid() and tenant_id is not null
      limit 1;
    return tid;
  end if;

  return null;
end
$function$;

-- Fix 4: Restrict support_messages UPDATE to tenant_admin (or super_admin / sender of the message)
DROP POLICY IF EXISTS "update own thread messages" ON public.support_messages;
CREATE POLICY "update own thread messages"
  ON public.support_messages
  FOR UPDATE
  USING (
    public.is_super_admin()
    OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'::app_role))
    OR (sender_user_id = auth.uid())
  )
  WITH CHECK (
    public.is_super_admin()
    OR (tenant_id = public.current_tenant_id() AND public.has_tenant_role('tenant_admin'::app_role))
    OR (sender_user_id = auth.uid())
  );
