
-- =============== TABLES ===============

create table if not exists public.telegram_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  chat_id bigint not null,
  username text,
  linked_at timestamptz not null default now()
);
create unique index if not exists telegram_links_chat_idx on public.telegram_links(chat_id);
grant select, insert, update, delete on public.telegram_links to authenticated;
grant all on public.telegram_links to service_role;
alter table public.telegram_links enable row level security;
create policy "user reads own telegram link" on public.telegram_links
  for select to authenticated using (user_id = auth.uid());
create policy "user deletes own telegram link" on public.telegram_links
  for delete to authenticated using (user_id = auth.uid());

create table if not exists public.telegram_link_codes (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  created_at timestamptz not null default now()
);
create index if not exists telegram_link_codes_user_idx on public.telegram_link_codes(user_id);
grant select, insert, delete on public.telegram_link_codes to authenticated;
grant all on public.telegram_link_codes to service_role;
alter table public.telegram_link_codes enable row level security;
create policy "user manages own link codes" on public.telegram_link_codes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.notification_preferences (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind public.system_notification_kind not null,
  channel text not null check (channel in ('inapp','telegram')),
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, channel)
);
grant select, insert, update, delete on public.notification_preferences to authenticated;
grant all on public.notification_preferences to service_role;
alter table public.notification_preferences enable row level security;
create policy "user manages own prefs" on public.notification_preferences
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =============== EVENT TRIGGERS ===============

-- Sale completed
create or replace function public.notify_sale_completed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'completed' and (old is null or old.status is distinct from 'completed') then
    insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
    values (
      new.tenant_id, 'tenant_admin', 'sale_completed',
      'New sale completed',
      'Sale total: ' || coalesce(new.total::text,'0'),
      '/app/reports'
    );
  end if;
  return new;
end; $$;
drop trigger if exists sales_completed_notify on public.sales;
create trigger sales_completed_notify
  after insert or update of status on public.sales
  for each row execute function public.notify_sale_completed();

-- Cashbox closed
create or replace function public.notify_cashbox_closed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'closed' and (old.status is distinct from 'closed') then
    insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
    values (
      new.tenant_id, 'tenant_admin', 'cashbox_closed',
      'Shift closed',
      'Expected: ' || coalesce(new.expected_cash::text,'0') ||
      ' / Counted: ' || coalesce(new.closing_amount::text,'0') ||
      ' / Variance: ' || coalesce(new.variance::text,'0'),
      '/app/reports'
    );
  end if;
  return new;
end; $$;
drop trigger if exists cashbox_closed_notify on public.cashbox_sessions;
create trigger cashbox_closed_notify
  after update on public.cashbox_sessions
  for each row execute function public.notify_cashbox_closed();

-- Support message from super admin
create or replace function public.notify_support_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare th public.support_threads%rowtype;
begin
  if new.sender_role = 'super_admin' then
    select * into th from public.support_threads where id = new.thread_id;
    if found then
      insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
      values (
        th.tenant_id, 'tenant_admin', 'support_message',
        'New support reply',
        left(coalesce(new.body, ''), 240),
        '/app/support'
      );
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists support_message_notify on public.support_messages;
create trigger support_message_notify
  after insert on public.support_messages
  for each row execute function public.notify_support_message();

-- Announcement published -> system notification per tenant
create or replace function public.notify_announcement_published()
returns trigger language plpgsql security definer set search_path = public as $$
declare t record;
begin
  if (tg_op = 'INSERT' and new.published_at is not null)
     or (tg_op = 'UPDATE' and (old.published_at is null) and new.published_at is not null) then
    for t in select id from public.tenants where status = 'active' loop
      insert into public.system_notifications(tenant_id, audience, kind, title, body, link)
      values (t.id, 'tenant_admin', 'announcement',
              new.title, left(coalesce(new.body,''), 240), '/app');
    end loop;
  end if;
  return new;
end; $$;
drop trigger if exists announcement_published_notify on public.announcements;
create trigger announcement_published_notify
  after insert or update of published_at on public.announcements
  for each row execute function public.notify_announcement_published();

-- =============== DISPATCH HOOK ===============

create or replace function public.notify_dispatch_outbound()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  payload jsonb := jsonb_build_object('notification_id', new.id);
  fn_url text := 'https://qmjbagkzjcvqtzisocyb.supabase.co/functions/v1/notify-dispatch';
  anon text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFtamJhZ2t6amN2cXR6aXNvY3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5ODQ3MTAsImV4cCI6MjA5NjU2MDcxMH0.j5MBbBWNrnmYFxdhHoO7NHfkd1W--ej34GUY6ozLrO8';
begin
  perform extensions.http_post(
    url := fn_url,
    headers := jsonb_build_object('Content-Type','application/json','apikey',anon,'Authorization','Bearer ' || anon),
    body := payload
  );
  return new;
exception when others then
  return new;
end; $$;

drop trigger if exists system_notifications_dispatch on public.system_notifications;
create trigger system_notifications_dispatch
  after insert on public.system_notifications
  for each row execute function public.notify_dispatch_outbound();

-- Realtime
alter publication supabase_realtime add table public.system_notifications;
alter table public.system_notifications replica identity full;
