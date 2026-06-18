# Super Admin Broadcast

Add a platform-wide broadcast feature so super admins can send announcements that land both as in-app notifications and as Telegram messages to linked tenant admins.

## What gets built

### 1. New "Broadcast" tab in `/admin` (SuperAdmin)
- New `BroadcastTab` component added to `SuperAdmin.tsx` tabs list.
- Compose form: title, body (textarea), audience selector (`all_tenants` / `active_only` / `specific_plan`), channels (in-app + Telegram toggles, both on by default), optional "pin in announcements feed" toggle.
- Preview panel showing how the message will render.
- "Send broadcast" button → confirmation dialog → calls `super-broadcast` edge function.
- History table below: past broadcasts with sent_at, audience, channels, delivery counts (in-app inserted, telegram sent, telegram failed), and re-send action.

### 2. Database (one migration)
- New table `super_broadcasts`: title, body, audience (enum), audience_filter jsonb, channels text[], pin_as_announcement bool, sent_by uuid, stats jsonb (counts), created_at.
- Full RLS: only `super_admin` can select/insert; `service_role` full access for the edge function.
- GRANTs to `authenticated` + `service_role` per project rules.

### 3. Edge function `super-broadcast`
- Auth: verifies caller is `super_admin` via JWT + `has_role`.
- Resolves target tenants (all / active / by plan).
- For each tenant: inserts a `system_notifications` row with kind `announcement` and audience `tenant_admin` (reuses existing notify-dispatch trigger → bell + toast + Telegram are handled automatically by the system built last turn).
- If `pin_as_announcement` is true, also inserts an `announcements` row per tenant (audience `all`, pinned).
- Aggregates results back into `super_broadcasts.stats` and returns counts to the UI.

### 4. Telegram delivery
- Reuses existing `notify-dispatch` function and `telegram_links` — no new Telegram code.
- Existing `notification_preferences` per-user toggle for `announcement` kind is respected.
- Message format in `notify-dispatch` already handles `announcement` kind; we'll extend the formatter to prepend a 📣 "Platform announcement" header when the notification payload carries `source: "super_broadcast"`.

### 5. Localization
- New `superAdmin.broadcast.*` keys added to `en.json`, `fa.json`, `ps.json` (tab label, form fields, confirmation, success/error toasts, history columns).

## Technical details
- Files created: `supabase/migrations/<ts>_super_broadcasts.sql`, `supabase/functions/super-broadcast/index.ts`, `src/components/admin/BroadcastTab.tsx`.
- Files edited: `src/pages/SuperAdmin.tsx` (add tab), `supabase/functions/notify-dispatch/index.ts` (header for super-broadcast source), `src/i18n/locales/{en,fa,ps}.json`.
- No changes to `NotificationsBell`, `Notifications` page, or `PreferencesMatrix` — they already handle `announcement` kind.
- Throttle: edge function batches inserts in chunks of 500 tenants; broadcast row stores partial-failure stats.

## Open assumptions
- Audience for in-app = `tenant_admin` only (matches existing announcement notifications). Confirm if you also want staff/customers to see them in-app.
- Telegram delivery is limited to linked tenant admins (existing behavior).
