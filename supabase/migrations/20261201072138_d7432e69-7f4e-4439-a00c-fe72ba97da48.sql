CREATE OR REPLACE FUNCTION public.handle_visit_exit()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if new.exit_time is not null and (old.exit_time is null or old.exit_time <> new.exit_time) then
    if not exists (select 1 from public.visits v where v.key_id = new.key_id and v.exit_time is null and v.id <> new.id) then
      update public.pool_keys set status = 'available' where id = new.key_id;
    end if;
    update public.key_assignments set returned_at = new.exit_time
      where key_id = new.key_id and customer_id = new.customer_id and returned_at is null;
  end if;
  return new;
end; $function$;

CREATE OR REPLACE FUNCTION public.handle_visit_locker_exit()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if old.locker_id is not null and new.exit_time is not null
     and (old.exit_time is null or old.exit_time <> new.exit_time)
     and not exists (select 1 from public.visits v where v.locker_id = old.locker_id and v.exit_time is null and v.id <> new.id) then
    update public.lockers set status = 'available' where id = old.locker_id;
  end if;
  return new;
end; $function$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['visits','pool_keys','lockers','visit_charges'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename=t) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;