
create type public.super_broadcast_audience as enum ('all_tenants','active_only','specific_plan');

create table public.super_broadcasts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  audience public.super_broadcast_audience not null default 'all_tenants',
  audience_filter jsonb not null default '{}'::jsonb,
  channels text[] not null default array['in_app','telegram']::text[],
  pin_as_announcement boolean not null default false,
  sent_by uuid references auth.users(id) on delete set null,
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

grant select, insert on public.super_broadcasts to authenticated;
grant all on public.super_broadcasts to service_role;

alter table public.super_broadcasts enable row level security;

create policy "super admins read broadcasts"
  on public.super_broadcasts for select to authenticated
  using (public.has_role(auth.uid(), 'super_admin'));

create policy "super admins insert broadcasts"
  on public.super_broadcasts for insert to authenticated
  with check (public.has_role(auth.uid(), 'super_admin') and sent_by = auth.uid());

create index idx_super_broadcasts_created_at on public.super_broadcasts (created_at desc);
