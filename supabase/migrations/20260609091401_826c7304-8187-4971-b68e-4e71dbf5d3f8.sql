
-- =========================================
-- 1) PLANS
-- =========================================
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name text not null,
  customer_cap integer,
  staff_cap integer,
  monthly_fee integer not null default 0,
  features jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists uniq_plan_default_per_code
  on public.plans(code) where is_default;
create index if not exists idx_plans_active on public.plans(archived_at) where archived_at is null;

grant select on public.plans to authenticated;
grant select on public.plans to anon;
grant all on public.plans to service_role;

alter table public.plans enable row level security;
create policy "Plans readable by all authenticated"
  on public.plans for select to authenticated using (true);
create policy "Plans readable by anon"
  on public.plans for select to anon using (true);
create policy "Plans manageable by super admin"
  on public.plans for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create trigger trg_plans_updated_at before update on public.plans
  for each row execute function public.set_updated_at();

-- Seed defaults (matching existing enum tiers).
insert into public.plans (code, name, customer_cap, staff_cap, monthly_fee, is_default, features)
values
  ('free','Free',100,3,0,true, jsonb_build_object(
    'pos',true,'lockers',false,'sessions',false,'keys_management',true,
    'insights',false,'attendance_forecast',false,'cohort_retention',false,
    'customer_portal',false,'announcements',false,'notifications',true,
    'accounting',false,'multi_staff',false,'audit_export',false)),
  ('pro','Pro',1000,15,5000,true, jsonb_build_object(
    'pos',true,'lockers',true,'sessions',true,'keys_management',true,
    'insights',true,'attendance_forecast',true,'cohort_retention',false,
    'customer_portal',true,'announcements',true,'notifications',true,
    'accounting',true,'multi_staff',true,'audit_export',false)),
  ('enterprise','Enterprise',null,null,20000,true, jsonb_build_object(
    'pos',true,'lockers',true,'sessions',true,'keys_management',true,
    'insights',true,'attendance_forecast',true,'cohort_retention',true,
    'customer_portal',true,'announcements',true,'notifications',true,
    'accounting',true,'multi_staff',true,'audit_export',true))
on conflict do nothing;

-- Wire tenants to plans
alter table public.tenants add column if not exists plan_id uuid references public.plans(id);

-- Backfill from existing plan_tier
update public.tenants t
   set plan_id = p.id
  from public.plans p
 where t.plan_id is null
   and p.is_default
   and p.code = t.plan_tier::text;

-- Sync plan_tier whenever plan_id changes (keeps legacy column accurate)
create or replace function public.tenants_sync_plan_tier()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare code text;
begin
  if new.plan_id is null then return new; end if;
  select p.code into code from public.plans p where p.id = new.plan_id;
  if code in ('free','pro','enterprise') then
    new.plan_tier := code::public.plan_tier;
  end if;
  return new;
end $fn$;

drop trigger if exists trg_tenants_sync_plan_tier on public.tenants;
create trigger trg_tenants_sync_plan_tier
  before insert or update of plan_id on public.tenants
  for each row execute function public.tenants_sync_plan_tier();

-- =========================================
-- 2) FEATURE FLAGS
-- =========================================
create or replace function public.has_feature(_key text)
returns boolean language plpgsql stable security definer set search_path = public as $fn$
declare tid uuid; val boolean;
begin
  tid := public.current_tenant_id();
  if tid is null then
    -- No tenant context: super admin acts outside tenancy; allow.
    return true;
  end if;
  select coalesce((p.features->>_key)::boolean, true)
    into val
    from public.tenants t
    left join public.plans p on p.id = t.plan_id
   where t.id = tid;
  return coalesce(val, true);
end $fn$;

grant execute on function public.has_feature(text) to authenticated;

-- Generic write-lock trigger function (uses TG_ARGV[0] = feature key)
create or replace function public.enforce_feature_trigger()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare k text := TG_ARGV[0];
begin
  if not public.has_feature(k) then
    raise exception 'feature_locked: %', k;
  end if;
  return new;
end $fn$;

-- Apply to high-impact write paths
drop trigger if exists trg_feature_lock_sales on public.sales;
create trigger trg_feature_lock_sales
  before insert on public.sales
  for each row execute function public.enforce_feature_trigger('pos');

drop trigger if exists trg_feature_lock_reservations on public.reservations;
create trigger trg_feature_lock_reservations
  before insert on public.reservations
  for each row execute function public.enforce_feature_trigger('sessions');

drop trigger if exists trg_feature_lock_lockers on public.lockers;
create trigger trg_feature_lock_lockers
  before insert on public.lockers
  for each row execute function public.enforce_feature_trigger('lockers');

drop trigger if exists trg_feature_lock_announcements on public.announcements;
create trigger trg_feature_lock_announcements
  before insert on public.announcements
  for each row execute function public.enforce_feature_trigger('announcements');

-- =========================================
-- 3) WALLETS + LEDGER
-- =========================================
create table if not exists public.tenant_wallets (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  balance integer not null default 0,
  currency text not null default 'AFN',
  updated_at timestamptz not null default now()
);
grant select on public.tenant_wallets to authenticated;
grant all on public.tenant_wallets to service_role;
alter table public.tenant_wallets enable row level security;
create policy "Wallet readable by tenant staff or super admin"
  on public.tenant_wallets for select to authenticated
  using (
    public.is_super_admin()
    or tenant_id = public.current_tenant_id()
  );

create table if not exists public.wallet_ledger (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  kind text not null check (kind in ('topup','monthly_fee','refund','adjustment','coupon_credit')),
  amount integer not null,
  balance_after integer not null,
  ref uuid,
  note text,
  period_start date,
  created_by uuid,
  created_at timestamptz not null default now()
);
create unique index if not exists uniq_monthly_fee_period
  on public.wallet_ledger(tenant_id, period_start) where kind = 'monthly_fee';
create index if not exists idx_wallet_ledger_tenant on public.wallet_ledger(tenant_id, created_at desc);

grant select on public.wallet_ledger to authenticated;
grant all on public.wallet_ledger to service_role;
alter table public.wallet_ledger enable row level security;
create policy "Ledger readable by tenant staff or super admin"
  on public.wallet_ledger for select to authenticated
  using (
    public.is_super_admin()
    or tenant_id = public.current_tenant_id()
  );

-- Internal helper: write ledger + bump wallet (called from SECURITY DEFINER RPCs only)
create or replace function public._wallet_write(
  _tenant_id uuid, _kind text, _amount integer,
  _ref uuid, _note text, _period date
) returns uuid
language plpgsql security definer set search_path = public as $fn$
declare new_balance integer; lid uuid;
begin
  insert into public.tenant_wallets(tenant_id, balance)
  values (_tenant_id, 0)
  on conflict (tenant_id) do nothing;

  update public.tenant_wallets
     set balance = balance + _amount, updated_at = now()
   where tenant_id = _tenant_id
  returning balance into new_balance;

  insert into public.wallet_ledger(tenant_id, kind, amount, balance_after, ref, note, period_start, created_by)
  values (_tenant_id, _kind, _amount, new_balance, _ref, _note, _period, auth.uid())
  returning id into lid;
  return lid;
end $fn$;

revoke all on function public._wallet_write(uuid,text,integer,uuid,text,date) from public, anon, authenticated;

-- =========================================
-- 4) WALLET TOP-UPS (manual payment requests)
-- =========================================
create table if not exists public.wallet_topups (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  amount integer not null check (amount > 0),
  method text not null check (method in ('bank_transfer','cash_deposit','mobile_money','other')),
  reference text,
  note text,
  paid_at date,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  reject_reason text,
  requested_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists idx_topups_status on public.wallet_topups(status, created_at desc);
create index if not exists idx_topups_tenant on public.wallet_topups(tenant_id, created_at desc);

grant select on public.wallet_topups to authenticated;
grant all on public.wallet_topups to service_role;
alter table public.wallet_topups enable row level security;
create policy "Top-ups visible to own tenant or super admin"
  on public.wallet_topups for select to authenticated
  using (
    public.is_super_admin()
    or tenant_id = public.current_tenant_id()
  );

-- RPCs
create or replace function public.submit_topup(
  _amount integer, _method text, _reference text, _note text, _paid_at date
) returns uuid
language plpgsql security definer set search_path = public as $fn$
declare t uuid := public.current_tenant_id(); new_id uuid;
begin
  if t is null then raise exception 'no_tenant'; end if;
  if not public.has_tenant_role('tenant_admin') then raise exception 'not_authorized'; end if;
  if coalesce(_amount,0) <= 0 then raise exception 'invalid_amount'; end if;
  if _method not in ('bank_transfer','cash_deposit','mobile_money','other') then
    raise exception 'invalid_method';
  end if;
  insert into public.wallet_topups(tenant_id, amount, method, reference, note, paid_at, requested_by)
  values (t, _amount, _method, nullif(_reference,''), nullif(_note,''), _paid_at, auth.uid())
  returning id into new_id;
  return new_id;
end $fn$;

create or replace function public.approve_topup(_id uuid)
returns void language plpgsql security definer set search_path = public as $fn$
declare r public.wallet_topups%rowtype;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  select * into r from public.wallet_topups where id = _id for update;
  if not found then raise exception 'topup_not_found'; end if;
  if r.status <> 'pending' then raise exception 'topup_not_pending'; end if;
  perform public._wallet_write(r.tenant_id, 'topup', r.amount, r.id,
    'Approved top-up via ' || r.method || coalesce(' #' || r.reference, ''), null);
  update public.wallet_topups
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where id = _id;
end $fn$;

create or replace function public.reject_topup(_id uuid, _reason text)
returns void language plpgsql security definer set search_path = public as $fn$
declare r public.wallet_topups%rowtype;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  select * into r from public.wallet_topups where id = _id for update;
  if not found then raise exception 'topup_not_found'; end if;
  if r.status <> 'pending' then raise exception 'topup_not_pending'; end if;
  update public.wallet_topups
     set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(),
         reject_reason = nullif(_reason,'')
   where id = _id;
end $fn$;

create or replace function public.wallet_adjust(_tenant_id uuid, _amount integer, _note text)
returns void language plpgsql security definer set search_path = public as $fn$
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  if _amount = 0 then raise exception 'invalid_amount'; end if;
  perform public._wallet_write(_tenant_id, 'adjustment', _amount, null, nullif(_note,''), null);
end $fn$;

revoke all on function public.submit_topup(integer,text,text,text,date) from public, anon;
revoke all on function public.approve_topup(uuid) from public, anon;
revoke all on function public.reject_topup(uuid,text) from public, anon;
revoke all on function public.wallet_adjust(uuid,integer,text) from public, anon;
grant execute on function public.submit_topup(integer,text,text,text,date) to authenticated;
grant execute on function public.approve_topup(uuid) to authenticated;
grant execute on function public.reject_topup(uuid,text) to authenticated;
grant execute on function public.wallet_adjust(uuid,integer,text) to authenticated;

-- =========================================
-- 5) PLAN COUPONS
-- =========================================
create table if not exists public.plan_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  percent_off integer check (percent_off between 0 and 100),
  amount_off integer check (amount_off >= 0),
  max_redemptions integer,
  redeemed_count integer not null default 0,
  applies_to_plans uuid[] not null default '{}',
  starts_at timestamptz,
  expires_at timestamptz,
  active boolean not null default true,
  note text,
  created_by uuid,
  created_at timestamptz not null default now()
);
grant select on public.plan_coupons to authenticated;
grant all on public.plan_coupons to service_role;
alter table public.plan_coupons enable row level security;
create policy "Coupons readable by authenticated"
  on public.plan_coupons for select to authenticated using (true);
create policy "Coupons managed by super admin"
  on public.plan_coupons for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.plan_coupons(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  applied_amount integer not null,
  ledger_id uuid references public.wallet_ledger(id),
  created_at timestamptz not null default now(),
  unique (coupon_id, tenant_id)
);
grant select on public.coupon_redemptions to authenticated;
grant all on public.coupon_redemptions to service_role;
alter table public.coupon_redemptions enable row level security;
create policy "Redemptions visible to own tenant or super admin"
  on public.coupon_redemptions for select to authenticated
  using (
    public.is_super_admin()
    or tenant_id = public.current_tenant_id()
  );

create or replace function public.redeem_coupon(_code text)
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare
  t uuid := public.current_tenant_id();
  c public.plan_coupons%rowtype;
  current_plan uuid;
  monthly_fee int;
  amount int;
  lid uuid;
begin
  if t is null then raise exception 'no_tenant'; end if;
  if not public.has_tenant_role('tenant_admin') then raise exception 'not_authorized'; end if;

  select * into c from public.plan_coupons where lower(code) = lower(_code) and active for update;
  if not found then raise exception 'coupon_invalid'; end if;
  if c.starts_at is not null and c.starts_at > now() then raise exception 'coupon_not_started'; end if;
  if c.expires_at is not null and c.expires_at <= now() then raise exception 'coupon_expired'; end if;
  if c.max_redemptions is not null and c.redeemed_count >= c.max_redemptions then
    raise exception 'coupon_exhausted';
  end if;
  if exists (select 1 from public.coupon_redemptions where coupon_id = c.id and tenant_id = t) then
    raise exception 'coupon_already_redeemed';
  end if;

  select plan_id into current_plan from public.tenants where id = t;
  if cardinality(c.applies_to_plans) > 0 and (current_plan is null or not (current_plan = any(c.applies_to_plans))) then
    raise exception 'coupon_not_applicable';
  end if;

  select coalesce(p.monthly_fee,0) into monthly_fee from public.plans p where p.id = current_plan;

  if c.amount_off is not null and c.amount_off > 0 then
    amount := c.amount_off;
  elsif c.percent_off is not null and c.percent_off > 0 then
    amount := greatest(0, (monthly_fee * c.percent_off) / 100);
  else
    amount := 0;
  end if;
  if amount <= 0 then raise exception 'coupon_zero_value'; end if;

  lid := public._wallet_write(t, 'coupon_credit', amount, c.id, 'Coupon ' || c.code, null);
  insert into public.coupon_redemptions(coupon_id, tenant_id, applied_amount, ledger_id)
  values (c.id, t, amount, lid);
  update public.plan_coupons set redeemed_count = redeemed_count + 1 where id = c.id;

  return jsonb_build_object('amount', amount, 'ledger_id', lid);
end $fn$;

revoke all on function public.redeem_coupon(text) from public, anon;
grant execute on function public.redeem_coupon(text) to authenticated;

-- =========================================
-- 6) MONTHLY FEE CHARGE
-- =========================================
create or replace function public.charge_monthly_fee(_tenant_id uuid)
returns boolean language plpgsql security definer set search_path = public as $fn$
declare
  t public.tenants%rowtype; fee int; period date := date_trunc('month', now())::date; bal int;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  select * into t from public.tenants where id = _tenant_id;
  if not found then raise exception 'tenant_not_found'; end if;

  select coalesce(p.monthly_fee,0) into fee from public.plans p where p.id = t.plan_id;
  if fee <= 0 then return false; end if;

  if exists (select 1 from public.wallet_ledger
              where tenant_id = _tenant_id and kind = 'monthly_fee' and period_start = period) then
    return false;
  end if;

  perform public._wallet_write(_tenant_id, 'monthly_fee', -fee, null,
    'Monthly fee ' || to_char(period,'YYYY-MM'), period);

  select balance into bal from public.tenant_wallets where tenant_id = _tenant_id;
  if bal is not null and bal < -fee then
    update public.tenants set status = 'suspended' where id = _tenant_id and status = 'active';
  end if;
  return true;
end $fn$;

create or replace function public.charge_all_monthly_fees()
returns integer language plpgsql security definer set search_path = public as $fn$
declare r record; count int := 0;
begin
  if not public.is_super_admin() then raise exception 'not_authorized'; end if;
  for r in select id from public.tenants where status <> 'pending' loop
    if public.charge_monthly_fee(r.id) then count := count + 1; end if;
  end loop;
  return count;
end $fn$;

revoke all on function public.charge_monthly_fee(uuid) from public, anon;
revoke all on function public.charge_all_monthly_fees() from public, anon;
grant execute on function public.charge_monthly_fee(uuid) to authenticated;
grant execute on function public.charge_all_monthly_fees() to authenticated;
