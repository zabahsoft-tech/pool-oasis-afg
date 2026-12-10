create table public.super_admin_actions (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  tenant_id uuid,
  tenant_name text not null,
  action text not null check (action in ('reset_data','delete_pool','delete_account')),
  reason text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
grant select on public.super_admin_actions to authenticated;
grant all on public.super_admin_actions to service_role;
alter table public.super_admin_actions enable row level security;
create policy "Super admins can read platform actions"
on public.super_admin_actions for select to authenticated
using (public.is_super_admin());

create or replace function public.super_admin_maintenance_allowed(_tenant_id uuid)
returns boolean
language plpgsql stable security definer set search_path = public as $fn$
declare actor text;
begin
  if current_setting('app.super_admin_tenant', true) is distinct from _tenant_id::text then return false; end if;
  actor := nullif(current_setting('app.super_admin_actor', true), '');
  if actor is null or actor !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return public.has_role(actor::uuid, 'super_admin');
end $fn$;
revoke all on function public.super_admin_maintenance_allowed(uuid) from public, anon, authenticated;

create or replace function public.enforce_subscription_read_only()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare tid uuid;
begin
  tid := case when tg_op = 'DELETE' then old.tenant_id else new.tenant_id end;
  if public.super_admin_maintenance_allowed(tid) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if not public.subscription_allows_writes(tid) then raise exception 'plan_expired_read_only'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $fn$;

create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare tid uuid; rid uuid; body jsonb; act text;
begin
  tid := (to_jsonb(case when tg_op = 'DELETE' then old else new end) ->> 'tenant_id')::uuid;
  if public.super_admin_maintenance_allowed(tid) then return coalesce(new, old); end if;
  if tg_op = 'INSERT' then
    act := 'insert'; rid := (to_jsonb(new) ->> 'id')::uuid; body := jsonb_build_object('row_id', rid, 'new', to_jsonb(new));
  elsif tg_op = 'UPDATE' then
    act := 'update'; rid := (to_jsonb(new) ->> 'id')::uuid; body := jsonb_build_object('row_id', rid, 'old', to_jsonb(old), 'new', to_jsonb(new));
  else
    act := 'delete'; rid := (to_jsonb(old) ->> 'id')::uuid; body := jsonb_build_object('row_id', rid, 'old', to_jsonb(old));
  end if;
  insert into public.audit_logs(tenant_id, user_id, action, module, details) values (tid, auth.uid(), act, tg_table_name, body);
  return coalesce(new, old);
end $fn$;

create or replace function public.partner_month_lock()
returns trigger language plpgsql security definer set search_path = public as $fn$
begin
  if public.super_admin_maintenance_allowed(old.tenant_id) then return old; end if;
  raise exception 'partner_month_locked';
end $fn$;

create or replace function public.protect_rental_charge()
returns trigger language plpgsql security definer set search_path = public as $fn$
begin
  if public.super_admin_maintenance_allowed(old.tenant_id) then return old; end if;
  if exists(select 1 from public.equipment_rentals where charge_id = old.id) then
    if tg_op = 'DELETE' then raise exception 'rental_charge_locked'; end if;
    if (new.qty,new.unit_price,new.line_total,new.visit_id,new.product_id,new.name,new.kind,new.tenant_id)
      is distinct from (old.qty,old.unit_price,old.line_total,old.visit_id,old.product_id,old.name,old.kind,old.tenant_id) then raise exception 'rental_charge_locked'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $fn$;

create or replace function public.protect_staff_assignment()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare tid uuid; was_owner boolean; losing_owner boolean; target uuid;
begin
  if tg_op = 'DELETE' then tid := old.tenant_id; target := old.user_id; else tid := new.tenant_id; target := new.user_id; end if;
  if public.super_admin_maintenance_allowed(tid) then
    if tg_op = 'DELETE' then return old; else return new; end if;
  end if;
  if tid is not null then perform 1 from public.tenants where id = tid for update; end if;
  if tg_op <> 'DELETE' and new.role in ('tenant_admin','super_admin') then new.accounting_access := 'manage'; end if;
  if tg_op = 'UPDATE' and old.user_id = (select auth.uid()) and not public.is_super_admin() then
    if new.accounting_access is distinct from old.accounting_access or new.role is distinct from old.role or new.tenant_id is distinct from old.tenant_id or new.user_id is distinct from old.user_id then raise exception 'cannot_change_own_role'; end if;
  end if;
  if tg_op = 'DELETE' and old.user_id = (select auth.uid()) then raise exception 'cannot_remove_self'; end if;
  if tg_op in ('UPDATE','DELETE') then
    was_owner := old.role = 'tenant_admin' and exists(select 1 from public.profiles where id = old.user_id and active);
    if tg_op = 'DELETE' then losing_owner := true;
    else losing_owner := new.role <> 'tenant_admin' or new.tenant_id is distinct from old.tenant_id or new.user_id is distinct from old.user_id; end if;
    if was_owner and losing_owner and not exists(
      select 1 from public.user_roles ur join public.profiles p on p.id = ur.user_id
      where ur.tenant_id = old.tenant_id and ur.role = 'tenant_admin' and ur.user_id <> old.user_id and p.active
    ) then raise exception 'last_active_tenant_admin'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $fn$;

create or replace function partner_private.clear_tenant_operational(_tenant_id uuid)
returns void language plpgsql security definer set search_path = public, partner_private as $fn$
begin
  delete from public.desktop_command_receipts where tenant_id = _tenant_id;
  delete from public.desktop_upload_receipts where tenant_id = _tenant_id;
  delete from public.equipment_rentals where tenant_id = _tenant_id;
  delete from public.visit_charges where tenant_id = _tenant_id;
  delete from public.locker_rentals where tenant_id = _tenant_id;
  delete from public.sale_items where tenant_id = _tenant_id;
  delete from public.sales where tenant_id = _tenant_id;
  delete from public.stock_movements where tenant_id = _tenant_id;
  delete from public.expenses where tenant_id = _tenant_id;
  delete from public.partner_distribution_shares where tenant_id = _tenant_id;
  delete from public.partner_distributions where tenant_id = _tenant_id;
  delete from public.partner_payouts where tenant_id = _tenant_id;
  delete from public.supplier_payments where tenant_id = _tenant_id;
  delete from public.supplier_purchase_items where tenant_id = _tenant_id;
  delete from public.supplier_purchases where tenant_id = _tenant_id;
  delete from public.money_movements where tenant_id = _tenant_id;
  delete from public.cashbox_sessions where tenant_id = _tenant_id;
  delete from public.attendance_records where tenant_id = _tenant_id;
  delete from public.leave_requests where tenant_id = _tenant_id;
  delete from public.payslips where tenant_id = _tenant_id;
  delete from public.shift_assignments where tenant_id = _tenant_id;
  delete from public.reservations where tenant_id = _tenant_id;
  delete from public.key_assignments where tenant_id = _tenant_id;
  delete from public.visits where tenant_id = _tenant_id;
  delete from public.memberships where tenant_id = _tenant_id;
  delete from public.customers where tenant_id = _tenant_id;
  delete from public.document_renders where tenant_id = _tenant_id;
  delete from public.system_notifications where tenant_id = _tenant_id;
  delete from public.announcements where tenant_id = _tenant_id;
  delete from public.tenant_site_messages where tenant_id = _tenant_id;
  delete from public.audit_logs where tenant_id = _tenant_id;
  update public.products set stock_qty = 0, avg_cost = 0 where tenant_id = _tenant_id;
  update public.rental_items set used_qty = 0 where tenant_id = _tenant_id;
  update public.pool_keys set status = 'available' where tenant_id = _tenant_id and status = 'assigned';
  update public.lockers set status = 'available' where tenant_id = _tenant_id and status = 'assigned';
end $fn$;
revoke all on function partner_private.clear_tenant_operational(uuid) from public, anon, authenticated;

create or replace function public.super_admin_tenant_preview(_actor_id uuid, _tenant_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $fn$
begin
  if not public.has_role(_actor_id, 'super_admin') then raise exception 'not_authorized'; end if;
  if not exists(select 1 from public.tenants where id = _tenant_id) then raise exception 'tenant_not_found'; end if;
  return jsonb_build_object(
    'customers', (select count(*)::int from public.customers where tenant_id = _tenant_id),
    'sales', (select count(*)::int from public.sales where tenant_id = _tenant_id),
    'visits', (select count(*)::int from public.visits where tenant_id = _tenant_id),
    'memberships', (select count(*)::int from public.memberships where tenant_id = _tenant_id),
    'expenses', (select count(*)::int from public.expenses where tenant_id = _tenant_id),
    'money_movements', (select count(*)::int from public.money_movements where tenant_id = _tenant_id),
    'stock_movements', (select count(*)::int from public.stock_movements where tenant_id = _tenant_id),
    'documents', (select count(*)::int from public.document_renders where tenant_id = _tenant_id),
    'users', (select count(distinct user_id)::int from public.user_roles where tenant_id = _tenant_id),
    'open_visits', (select count(*)::int from public.visits where tenant_id = _tenant_id and exit_time is null),
    'open_shifts', (select count(*)::int from public.cashbox_sessions where tenant_id = _tenant_id and status = 'open'),
    'active_locker_rentals', (select count(*)::int from public.locker_rentals where tenant_id = _tenant_id and status = 'active'),
    'active_equipment_rentals', (select count(*)::int from public.equipment_rentals where tenant_id = _tenant_id and returned_at is null)
  );
end $fn$;
revoke all on function public.super_admin_tenant_preview(uuid,uuid) from public, anon, authenticated;
grant execute on function public.super_admin_tenant_preview(uuid,uuid) to service_role;

create or replace function public.super_admin_reset_tenant(_actor_id uuid, _tenant_id uuid, _confirmation text, _reason text)
returns jsonb language plpgsql security definer set search_path = public, partner_private as $fn$
declare pool record; before jsonb;
begin
  if not public.has_role(_actor_id, 'super_admin') then raise exception 'not_authorized'; end if;
  if length(trim(coalesce(_reason,''))) < 3 then raise exception 'reason_required'; end if;
  select id, name into pool from public.tenants where id = _tenant_id for update;
  if not found then raise exception 'tenant_not_found'; end if;
  if _confirmation is distinct from pool.name then raise exception 'confirmation_mismatch'; end if;
  before := public.super_admin_tenant_preview(_actor_id, _tenant_id);
  perform set_config('app.super_admin_actor', _actor_id::text, true);
  perform set_config('app.super_admin_tenant', _tenant_id::text, true);
  perform partner_private.clear_tenant_operational(_tenant_id);
  insert into public.super_admin_actions(actor_id,tenant_id,tenant_name,action,reason,details) values (_actor_id,_tenant_id,pool.name,'reset_data',trim(_reason),before);
  return jsonb_build_object('ok',true,'action','reset_data','before',before);
end $fn$;
revoke all on function public.super_admin_reset_tenant(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.super_admin_reset_tenant(uuid,uuid,text,text) to service_role;

create or replace function public.super_admin_delete_tenant(_actor_id uuid, _tenant_id uuid, _confirmation text, _reason text)
returns jsonb language plpgsql security definer set search_path = public, partner_private as $fn$
declare pool record; before jsonb; users jsonb;
begin
  if not public.has_role(_actor_id, 'super_admin') then raise exception 'not_authorized'; end if;
  if length(trim(coalesce(_reason,''))) < 3 then raise exception 'reason_required'; end if;
  select id, name into pool from public.tenants where id = _tenant_id for update;
  if not found then raise exception 'tenant_not_found'; end if;
  if _confirmation is distinct from pool.name then raise exception 'confirmation_mismatch'; end if;
  before := public.super_admin_tenant_preview(_actor_id, _tenant_id);
  with candidates as (
    select ur.user_id from public.user_roles ur where ur.tenant_id = _tenant_id
    union select p.id from public.profiles p where p.tenant_id = _tenant_id
    union select c.auth_user_id from public.customers c where c.tenant_id = _tenant_id and c.auth_user_id is not null
    union select t.created_by from public.tenants t where t.id = _tenant_id and t.created_by is not null
  ), exclusive as (
    select c.user_id from candidates c where not exists(
      select 1 from public.user_roles ur where ur.user_id = c.user_id and (ur.tenant_id is distinct from _tenant_id or ur.role = 'super_admin')
    )
  )
  select coalesce(jsonb_agg(user_id), '[]'::jsonb) into users from exclusive;
  perform set_config('app.super_admin_actor', _actor_id::text, true);
  perform set_config('app.super_admin_tenant', _tenant_id::text, true);
  perform partner_private.clear_tenant_operational(_tenant_id);
  delete from public.money_accounts where tenant_id = _tenant_id;
  delete from public.rental_items where tenant_id = _tenant_id;
  delete from public.tenant_partners where tenant_id = _tenant_id;
  delete from public.super_admin_impersonations where tenant_id = _tenant_id;
  delete from public.tenants where id = _tenant_id;
  insert into public.super_admin_actions(actor_id,tenant_id,tenant_name,action,reason,details) values (_actor_id,_tenant_id,pool.name,'delete_pool',trim(_reason),jsonb_build_object('before',before,'candidate_users',users));
  return jsonb_build_object('ok',true,'action','delete_pool','before',before,'user_ids',users);
end $fn$;
revoke all on function public.super_admin_delete_tenant(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.super_admin_delete_tenant(uuid,uuid,text,text) to service_role;

do $$
declare actor uuid; tid uuid; marker text; n integer;
begin
  select user_id into actor from public.user_roles where role = 'super_admin' limit 1;
  if actor is null then raise notice 'Super-admin maintenance self-test skipped: no super admin exists'; return; end if;
  marker := '__maintenance_test_' || gen_random_uuid()::text;
  insert into public.tenants(name,status,created_by) values(marker,'active',actor) returning id into tid;
  insert into public.customers(tenant_id,member_code,full_name) values(tid,'TEST-1','Temporary test customer');
  insert into public.products(tenant_id,name,category,price,stock_qty) values(tid,'Temporary test product','other',10,5);
  insert into public.money_accounts(tenant_id,name,kind) values(tid,'Temporary cash','cash');
  perform public.super_admin_reset_tenant(actor,tid,marker,'Temporary migration self-test');
  select count(*) into n from public.customers where tenant_id = tid;
  if n <> 0 then raise exception 'reset self-test failed: customer remains'; end if;
  if not exists(select 1 from public.tenants where id = tid) then raise exception 'reset self-test failed: pool removed'; end if;
  if not exists(select 1 from public.products where tenant_id = tid and stock_qty = 0) then raise exception 'reset self-test failed: stock not reset'; end if;
  perform public.super_admin_delete_tenant(actor,tid,marker,'Temporary migration self-test');
  if exists(select 1 from public.tenants where id = tid) then raise exception 'delete self-test failed: pool remains'; end if;
  if exists(select 1 from public.money_accounts where tenant_id = tid) then raise exception 'delete self-test failed: cash account remains'; end if;
  delete from public.super_admin_actions where tenant_id = tid;
end $$;