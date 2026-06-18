## Goal
Add a unified notification system that delivers events both inside the app (bell + realtime toasts + dedicated page) and to Telegram (for tenant owners/admins who link their account via a /start code), with per-user, per-event, per-channel preferences.

## Events covered
Already produced by existing DB triggers/functions: `low_stock`, `membership_expiring`, `shift_variance`. New triggers will add:
- `sale_completed` — after a sale row flips to `status='completed'` (audience: tenant_admin; throttled to once per minute to avoid spam, configurable later).
- `cashbox_closed` — after a `cashbox_sessions` row closes (audience: tenant_admin), with the shift summary in the body.
- `support_message` — already covered indirectly; add a notification when `support_messages` is inserted from super_admin (audience: tenant_admin).
- `announcement` — when a new platform announcement is published, also enqueue a system_notification per tenant so it flows through Telegram + toast.

The existing `system_notification_kind` enum will be extended with the new values.

## In-app delivery
1. **Realtime + toasts** — new hook `useNotificationsRealtime()` mounted once inside `AppShell`. Subscribes to `system_notifications` filtered by `tenant_id=current_tenant_id`, fires a `sonner` toast on insert (clickable -> navigates to `link`), and invalidates the bell query.
2. **Bell** — existing `NotificationsBell` reused, with a "View all" footer linking to `/app/notifications`.
3. **Dedicated page** — new route `src/pages/app/Notifications.tsx` at `/app/notifications` with filter chips (All / Unread / Announcements / System), kind filter, mark-all-read, infinite scroll (page size 50), and a per-row link to the source entity.

## Telegram delivery
1. **Connector** — link the Telegram connector (`standard_connectors--connect telegram`).
2. **New tables**
   - `public.telegram_links` — one row per linked user (`user_id`, `tenant_id`, `chat_id bigint`, `username`, `linked_at`). RLS: user reads/deletes own; service_role full.
   - `public.telegram_link_codes` — short-lived codes (`code text primary key`, `user_id`, `tenant_id`, `expires_at`). RLS: user reads/inserts own.
   - `public.notification_preferences` — `(user_id, kind, channel)` PK where `channel in ('inapp','telegram')`, `enabled bool default true`. RLS: self only.
3. **Edge functions** (`verify_jwt = false` is the default; we keep it for the webhook, but enforce JWT manually for the user-facing ones):
   - `telegram-link-code` — authed; generates a 6-digit code, stores it, returns it plus the bot deep-link `https://t.me/<bot>?start=<code>`. Bot username fetched once via `getMe` and cached in `platform_settings`.
   - `telegram-webhook` — public; verifies Telegram `secret_token` (HMAC of `LOVABLE_API_KEY`), handles `/start <code>` by resolving the code -> upserts `telegram_links` -> replies with confirmation. Also handles `/stop` to unlink.
   - `notify-dispatch` — service-role; receives `{notification_id}` from a pg_net call inside a Postgres trigger, looks up the recipients (users matching the audience + tenant), filters by `notification_preferences.telegram`, sends a formatted message via the Telegram connector gateway.
4. **DB wiring** — `AFTER INSERT` trigger on `system_notifications` calls `net.http_post` to `notify-dispatch` (using `pg_net` + project URL + anon key). The function is idempotent on `notification_id`.
5. **Webhook registration** — done from the sandbox once with `setWebhook` after the function is deployed.

## Preferences UI
- New page `/app/settings/notifications` (linked from the user menu):
  - Card "Telegram" — shows linked status, "Link Telegram" button (calls `telegram-link-code`, opens the deep-link in a new tab, polls for link), and "Unlink" button.
  - Matrix table: rows = event kinds (localized), columns = `In-app`, `Telegram` checkboxes. Writes upserts into `notification_preferences`.
- Telegram column is disabled with a tooltip when the user has no link or no admin role.

## Localization
Add `notifications.*` namespace to `en.json`, `fa.json`, `ps.json`: page titles, filter labels, event kind labels, preferences strings, Telegram link/unlink flow, toast fallbacks. Telegram bot replies are localized based on the linked user's `profiles.preferred_locale`.

## Files

New:
- `supabase/migrations/<ts>_notifications_telegram.sql` — enum additions, new tables + GRANTs + RLS, new triggers (`sale_completed`, `cashbox_closed`, support/announcement bridges), `notify_system_notification_inserted` trigger that calls pg_net.
- `supabase/functions/telegram-link-code/index.ts`
- `supabase/functions/telegram-webhook/index.ts`
- `supabase/functions/notify-dispatch/index.ts`
- `src/hooks/useNotificationsRealtime.ts`
- `src/pages/app/Notifications.tsx`
- `src/pages/app/NotificationSettings.tsx`
- `src/components/notifications/TelegramLinkCard.tsx`
- `src/components/notifications/PreferencesMatrix.tsx`

Edited:
- `src/App.tsx` — register `/app/notifications` and `/app/settings/notifications` routes; mount `useNotificationsRealtime` in `AppShell`.
- `src/components/NotificationsBell.tsx` — add "View all" footer + "Settings" gear.
- `src/i18n/locales/{en,fa,ps}.json` — `notifications.*` namespace.
- `supabase/config.toml` — `[functions.telegram-webhook] verify_jwt = false` (the other two stay default; JWT is verified inline).

## Open assumptions (will proceed unless you object)
- Throttle for `sale_completed` Telegram pings = 1 message per tenant per 5 minutes, summarising count + total revenue in that window. In-app stays per-sale.
- Telegram messages use HTML parse mode and include a "Open in app" link to the published URL.
- Only `tenant_admin` users can link Telegram (matches your "owners/admins only" answer).
