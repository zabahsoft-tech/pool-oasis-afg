ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS member_code_prefix text NOT NULL DEFAULT 'C-',
  ADD COLUMN IF NOT EXISTS member_code_digits smallint NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS member_code_seq integer NOT NULL DEFAULT 0;

ALTER TABLE public.customers ALTER COLUMN member_code SET DEFAULT '';

CREATE OR REPLACE FUNCTION public.assign_member_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  _prefix text; _digits int; _seq int; _code text;
begin
  if coalesce(trim(NEW.member_code), '') <> '' then return NEW; end if;
  select coalesce(member_code_prefix,''), greatest(1, least(coalesce(member_code_digits,5),10))
    into _prefix, _digits
    from public.tenants where id = NEW.tenant_id for update;
  loop
    update public.tenants set member_code_seq = member_code_seq + 1
      where id = NEW.tenant_id returning member_code_seq into _seq;
    _code := _prefix || lpad(_seq::text, _digits, '0');
    exit when not exists (select 1 from public.customers where tenant_id = NEW.tenant_id and member_code = _code);
  end loop;
  NEW.member_code := _code;
  return NEW;
end; $$;

REVOKE EXECUTE ON FUNCTION public.assign_member_code() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS customers_assign_member_code ON public.customers;
CREATE TRIGGER customers_assign_member_code BEFORE INSERT ON public.customers
FOR EACH ROW EXECUTE FUNCTION public.assign_member_code();

CREATE OR REPLACE FUNCTION public.customer_signup(_tenant_slug text, _full_name text, _phone text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare
  t_id uuid;
  c_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into t_id from public.tenants where slug = _tenant_slug and status = 'active';
  if t_id is null then raise exception 'tenant_not_found_or_inactive'; end if;

  select id into c_id from public.customers where user_id = auth.uid() and tenant_id = t_id;
  if c_id is not null then
    insert into public.user_roles(user_id, tenant_id, role)
    values (auth.uid(), t_id, 'customer') on conflict do nothing;
    return c_id;
  end if;

  insert into public.customers(tenant_id, user_id, full_name, phone, member_code, status)
  values (t_id, auth.uid(), coalesce(nullif(_full_name,''),'Customer'), nullif(_phone,''), '', 'active')
  returning id into c_id;

  insert into public.user_roles(user_id, tenant_id, role)
  values (auth.uid(), t_id, 'customer') on conflict do nothing;

  return c_id;
end; $function$;