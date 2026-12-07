alter table public.tenants add column if not exists username text;
create unique index if not exists tenants_username_key on public.tenants (lower(username));

create or replace function public.normalize_tenant_username() returns trigger language plpgsql set search_path=public as $$
begin
  if new.username is not null then
    new.username := lower(trim(both '@' from trim(new.username)));
    if new.username !~ '^[a-z0-9][a-z0-9._]{2,29}$' then raise exception 'invalid_username'; end if;
    if new.username = any(array['app','admin','api','auth','docs','me','welcome','super','www','help','support','login','signup','pool','settings']) then raise exception 'reserved_username'; end if;
  end if;
  return new;
end $$;
drop trigger if exists normalize_tenant_username on public.tenants;
create trigger normalize_tenant_username before insert or update of username on public.tenants for each row execute function public.normalize_tenant_username();

create or replace function public.assign_default_username() returns trigger language plpgsql security definer set search_path=public as $$
declare base text; cand text; n int := 0;
begin
  if new.username is null then
    base := lower(regexp_replace(coalesce(nullif(new.slug,''), new.name, 'pool'), '[^a-zA-Z0-9]+', '', 'g'));
    if length(base) < 3 then base := base || 'pool'; end if;
    base := left(base, 24); cand := base;
    while exists(select 1 from tenants where lower(username)=cand and id<>new.id) loop n:=n+1; cand := base || n; end loop;
    new.username := cand;
  end if;
  return new;
end $$;
drop trigger if exists assign_default_username on public.tenants;
create trigger assign_default_username before insert on public.tenants for each row execute function public.assign_default_username();

do $$ declare r record; base text; cand text; n int; begin
  for r in select id, slug, name from tenants where username is null loop
    base := lower(regexp_replace(coalesce(nullif(r.slug,''), r.name, 'pool'), '[^a-zA-Z0-9]+', '', 'g'));
    if length(base) < 3 then base := base || 'pool'; end if;
    base := left(base,24); cand := base; n := 0;
    while exists(select 1 from tenants where lower(username)=cand) loop n:=n+1; cand := base||n; end loop;
    update tenants set username=cand where id=r.id;
  end loop; end $$;

create or replace function public.username_available(_username text) returns boolean language sql stable security definer set search_path=public as $$
  select not exists(select 1 from tenants where lower(username)=lower(trim(both '@' from _username)) and id is distinct from public.current_tenant_id());
$$;
grant execute on function public.username_available(text) to authenticated;

create table public.tenant_sites (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  published boolean not null default false,
  theme jsonb not null default '{}'::jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.tenant_sites to authenticated;
grant all on public.tenant_sites to service_role;
alter table public.tenant_sites enable row level security;
create policy "site admins manage" on public.tenant_sites for all to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin())
  with check ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());

create table public.tenant_site_pages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  slug text not null,
  title text not null,
  sort integer not null default 0,
  show_in_nav boolean not null default true,
  draft jsonb not null default '[]'::jsonb,
  published jsonb,
  seo_title text, seo_description text, seo_image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, slug)
);
create index on public.tenant_site_pages(tenant_id);
grant select, insert, update, delete on public.tenant_site_pages to authenticated;
grant all on public.tenant_site_pages to service_role;
alter table public.tenant_site_pages enable row level security;
create policy "pages admins manage" on public.tenant_site_pages for all to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin())
  with check ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());

create table public.tenant_site_messages (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  name text not null, phone text, email text, message text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.tenant_site_messages(tenant_id, created_at desc);
grant select, update, delete on public.tenant_site_messages to authenticated;
grant all on public.tenant_site_messages to service_role;
alter table public.tenant_site_messages enable row level security;
create policy "messages admins read" on public.tenant_site_messages for select to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());
create policy "messages admins update" on public.tenant_site_messages for update to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());
create policy "messages admins delete" on public.tenant_site_messages for delete to authenticated
  using ((tenant_id = public.current_tenant_id() and public.has_tenant_role('tenant_admin')) or public.is_super_admin());

create or replace function public.site_touch_updated_at() returns trigger language plpgsql set search_path=public as $$ begin new.updated_at := now(); return new; end $$;
create trigger tenant_sites_updated before update on public.tenant_sites for each row execute function public.site_touch_updated_at();
create trigger tenant_site_pages_updated before update on public.tenant_site_pages for each row execute function public.site_touch_updated_at();

create or replace function public.enforce_site_page_limit() returns trigger language plpgsql security definer set search_path=public as $$
declare p public.plans; c int;
begin
  if public.is_super_admin() then return new; end if;
  p := public.effective_plan(new.tenant_id);
  if coalesce(p.code,'free') = 'free' then
    select count(*) into c from tenant_site_pages where tenant_id=new.tenant_id;
    if c >= 1 then raise exception 'site_page_limit_reached'; end if;
  end if;
  return new;
end $$;
create trigger enforce_site_page_limit before insert on public.tenant_site_pages for each row execute function public.enforce_site_page_limit();

create or replace function public.get_public_site(_username text, _page text default null) returns jsonb
language plpgsql stable security definer set search_path=public as $$
declare t record; s record; pg record; nav jsonb; pk jsonb; sl jsonb;
begin
  select id,name,username,logo_url,brand_color,city,phone,email,address,website into t
    from tenants where lower(username)=lower(trim(both '@' from _username)) and status='active';
  if t.id is null then return null; end if;
  select * into s from tenant_sites where tenant_id=t.id and published;
  if s.tenant_id is null then return jsonb_build_object('tenant', jsonb_build_object('name',t.name,'username',t.username,'logo_url',t.logo_url,'brand_color',t.brand_color), 'unpublished', true); end if;
  select coalesce(jsonb_agg(jsonb_build_object('slug',slug,'title',title) order by sort),'[]') into nav
    from tenant_site_pages where tenant_id=t.id and published is not null and show_in_nav;
  select * into pg from tenant_site_pages where tenant_id=t.id and published is not null
    and (case when _page is null or _page='' then true else slug=_page end) order by (slug=coalesce(_page,'')) desc, sort limit 1;
  if pg.id is null then return jsonb_build_object('notfound',true); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'type',type,'price',price,'entries_included',entries_included,'duration_days',duration_days,'color',color) order by price),'[]') into pk
    from packages where tenant_id=t.id and active;
  select coalesce(jsonb_agg(jsonb_build_object('name',name,'starts_at',starts_at,'ends_at',ends_at,'gender',gender_restriction) order by starts_at),'[]') into sl
    from (select * from session_slots where tenant_id=t.id and starts_at > now() and status::text <> 'cancelled' order by starts_at limit 20) x;
  return jsonb_build_object(
    'tenant', jsonb_build_object('name',t.name,'username',t.username,'logo_url',t.logo_url,'brand_color',t.brand_color,'city',t.city,'phone',t.phone,'email',t.email,'address',t.address),
    'theme', s.theme, 'nav', nav,
    'page', jsonb_build_object('slug',pg.slug,'title',pg.title,'blocks',pg.published,'seo_title',pg.seo_title,'seo_description',pg.seo_description,'seo_image',pg.seo_image),
    'packages', pk, 'sessions', sl);
end $$;
grant execute on function public.get_public_site(text,text) to anon, authenticated;