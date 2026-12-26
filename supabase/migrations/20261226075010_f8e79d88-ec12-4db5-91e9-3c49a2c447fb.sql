create table public.contact_submissions (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 1 and 100),
 email text not null check (char_length(email) <= 255 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 phone text not null default '' check (char_length(phone)<=40),
 message text not null check (char_length(message) between 1 and 3000),
 read_at timestamptz,
 created_at timestamptz not null default now()
);
grant select,update on public.contact_submissions to authenticated;
grant all on public.contact_submissions to service_role;
alter table public.contact_submissions enable row level security;
create policy contact_admin_read on public.contact_submissions for select to authenticated using (public.is_super_admin());
create policy contact_admin_update on public.contact_submissions for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create index contact_submissions_created_idx on public.contact_submissions(created_at desc);
create or replace function public.validate_website_contact_links() returns trigger language plpgsql set search_path=public as $$
declare content jsonb; item jsonb; url text;
begin
 foreach content in array array[new.draft,new.published] loop
  if content is null then continue; end if;
  if jsonb_typeof(content->'footer'->'social') is not null and jsonb_typeof(content->'footer'->'social') <> 'array' then raise exception 'invalid_contact_settings'; end if;
  if jsonb_array_length(coalesce(content->'footer'->'social','[]'))>20 then raise exception 'invalid_contact_settings'; end if;
  for item in select value from jsonb_array_elements(coalesce(content->'footer'->'social','[]')) loop
   url:=coalesce(item->>'href','');
   if char_length(url)>2048 or url !~* '^https?://[^[:space:]/?#]+[^[:space:]]*$' or char_length(coalesce(item->>'platform','')) not between 1 and 40 then raise exception 'invalid_contact_settings'; end if;
  end loop;
  url:=coalesce(content->'footer'->>'mapUrl','');
  if url<>'' and (char_length(url)>2048 or url !~* '^https?://[^[:space:]/?#]+[^[:space:]]*$') then raise exception 'invalid_contact_settings'; end if;
  url:=coalesce(content->'footer'->>'email','');
  if url<>'' and (char_length(url)>255 or url !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'invalid_contact_settings'; end if;
 end loop;
 return new;
end $$;
create trigger validate_website_contact_links before insert or update of draft,published on public.landing_content for each row execute function public.validate_website_contact_links();