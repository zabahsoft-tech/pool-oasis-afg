CREATE OR REPLACE FUNCTION public.consume_membership_entry()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare m public.memberships%rowtype;
begin
  if new.membership_id is null then return new; end if;
  select * into m from public.memberships where id = new.membership_id for update;
  if not found then return new; end if;
  if m.status <> 'active'
     or (m.expires_at is not null and m.expires_at <= now())
     or (m.entries_total is not null and m.entries_used >= m.entries_total)
     or m.customer_id is distinct from new.customer_id then
    raise exception 'membership_not_active';
  end if;
  update public.memberships
     set entries_used = entries_used + 1,
         status = case when entries_total is not null and entries_used + 1 >= entries_total then 'exhausted'::public.membership_status else status end
   where id = m.id;
  return new;
end; $function$;

UPDATE public.memberships SET status='exhausted' WHERE status='active' AND entries_total IS NOT NULL AND entries_used >= entries_total;
UPDATE public.memberships SET status='expired' WHERE status='active' AND expires_at IS NOT NULL AND expires_at <= now();