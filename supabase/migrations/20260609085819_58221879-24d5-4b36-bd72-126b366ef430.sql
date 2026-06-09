
create table if not exists public.super_admin_impersonations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_at timestamptz not null default now()
);

grant select, insert, update, delete on public.super_admin_impersonations to authenticated;
grant all on public.super_admin_impersonations to service_role;

alter table public.super_admin_impersonations enable row level security;

create policy "Only owner super admin can see own row"
  on public.super_admin_impersonations for select
  to authenticated
  using (user_id = auth.uid() and public.is_super_admin());

-- No client write policy: only RPCs (security definer) modify it.

create or replace function public.set_impersonation(_tenant_id uuid)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  if not exists (select 1 from public.tenants where id = _tenant_id) then
    raise exception 'tenant_not_found';
  end if;
  insert into public.super_admin_impersonations(user_id, tenant_id)
  values (auth.uid(), _tenant_id)
  on conflict (user_id) do update set tenant_id = excluded.tenant_id, created_at = now();
end $fn$;

create or replace function public.clear_impersonation()
returns void language plpgsql security definer set search_path = public as $fn$
begin
  delete from public.super_admin_impersonations where user_id = auth.uid();
end $fn$;

revoke all on function public.set_impersonation(uuid) from public, anon;
revoke all on function public.clear_impersonation() from public, anon;
grant execute on function public.set_impersonation(uuid) to authenticated;
grant execute on function public.clear_impersonation() to authenticated;

create or replace function public.current_tenant_id()
returns uuid language plpgsql stable security definer set search_path = public as $fn$
declare imp uuid; tid uuid;
begin
  if public.is_super_admin() then
    select tenant_id into imp from public.super_admin_impersonations where user_id = auth.uid();
    if imp is not null then return imp; end if;
  end if;
  select tenant_id into tid from public.user_roles
   where user_id = auth.uid() and tenant_id is not null
   order by created_at asc limit 1;
  return tid;
end $fn$;
