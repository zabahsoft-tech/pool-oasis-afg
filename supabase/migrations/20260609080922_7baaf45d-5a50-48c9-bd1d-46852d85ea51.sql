create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  tid uuid;
  rid uuid;
  body jsonb;
  act text;
begin
  if (TG_OP = 'INSERT') then
    act := 'insert';
    tid := (to_jsonb(new) ->> 'tenant_id')::uuid;
    rid := (to_jsonb(new) ->> 'id')::uuid;
    body := jsonb_build_object('row_id', rid, 'new', to_jsonb(new));
  elsif (TG_OP = 'UPDATE') then
    act := 'update';
    tid := (to_jsonb(new) ->> 'tenant_id')::uuid;
    rid := (to_jsonb(new) ->> 'id')::uuid;
    body := jsonb_build_object('row_id', rid, 'old', to_jsonb(old), 'new', to_jsonb(new));
  else
    act := 'delete';
    tid := (to_jsonb(old) ->> 'tenant_id')::uuid;
    rid := (to_jsonb(old) ->> 'id')::uuid;
    body := jsonb_build_object('row_id', rid, 'old', to_jsonb(old));
  end if;

  insert into public.audit_logs(tenant_id, user_id, action, module, details)
  values (tid, auth.uid(), act, TG_TABLE_NAME, body);

  return coalesce(new, old);
end; $$;