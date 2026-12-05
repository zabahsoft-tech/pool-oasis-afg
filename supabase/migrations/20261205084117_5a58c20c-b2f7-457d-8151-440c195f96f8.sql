CREATE OR REPLACE FUNCTION public.prevent_duplicate_active_package()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
begin
  if exists (
    select 1 from public.memberships m
    where m.customer_id = new.customer_id and m.package_id = new.package_id
      and m.status = 'active' and m.id <> new.id
      and (m.expires_at is null or m.expires_at > now())
      and (m.entries_total is null or m.entries_used < m.entries_total)
  ) then
    raise exception 'package_already_active';
  end if;
  return new;
end $$;
REVOKE EXECUTE ON FUNCTION public.prevent_duplicate_active_package() FROM public, anon, authenticated;
CREATE TRIGGER memberships_no_duplicate_active BEFORE INSERT ON public.memberships
FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_active_package();