
-- Extensions
create extension if not exists pg_net with schema extensions;

-- Extend notification kinds
alter type public.system_notification_kind add value if not exists 'sale_completed';
alter type public.system_notification_kind add value if not exists 'cashbox_closed';
alter type public.system_notification_kind add value if not exists 'support_message';
alter type public.system_notification_kind add value if not exists 'announcement';
