
-- Fix mutable search_path on set_updated_at
create or replace function public.set_updated_at()
returns trigger language plpgsql security invoker set search_path = public as $$
begin new.updated_at = now(); return new; end; $$;

-- Restrict EXECUTE on SECURITY DEFINER helpers to authenticated only
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
revoke execute on function public.current_tenant_id() from public, anon;
revoke execute on function public.has_tenant_role(public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.current_tenant_id() to authenticated;
grant execute on function public.has_tenant_role(public.app_role) to authenticated;

-- handle_new_user and visit triggers are AFTER triggers on auth.users / public.visits;
-- they cannot be invoked directly by API users. Still revoke EXECUTE for cleanliness.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_visit_entry() from public, anon, authenticated;
revoke execute on function public.handle_visit_exit() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Tighten Super Admin tenant update policy (was WITH CHECK (true))
drop policy if exists "tenants_update_super_admin" on public.tenants;
create policy "tenants_update_super_admin" on public.tenants
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());
