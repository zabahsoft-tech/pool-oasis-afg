## Maintenance mode

Super admin can flip the whole platform (or one tenant) into maintenance with a custom message and ETA. Every user — except super admins — sees a friendly blocking screen until it's lifted. Lovable-style.

### What users see

When maintenance is ON:
- Full-screen overlay with the AquaPool logo, a calm illustration/spinner, the admin's custom title + message, and an ETA line ("Back by 14:30 local time") when set.
- A "Check again" button (re-fetches the flag) and a status pill.
- Auth pages stay reachable so a super admin can sign in and toggle it off.
- Customer portal pages also blocked.
- Super admin sessions bypass the block and see a small persistent yellow bar at the top: "Maintenance mode is ON — only you can see the app. Turn off →".

When OFF but a **scheduled** maintenance is set within the next 24h, a dismissible info banner appears on every page: "Scheduled maintenance: <message> · starts <time>".

### Super admin control

New card in Super Admin → **Health** tab → "Maintenance mode":
- Toggle: Off / On now
- Title (short, default "We'll be right back")
- Message (textarea, markdown-free, ~500 chars)
- ETA (datetime-local, optional)
- Scope: Whole platform, or specific tenants (multi-select) — tenant-scope only blocks users of those tenants
- Allow customer portal? checkbox (so admins can keep staff out but customers in, or vice versa) — default: blocks everyone
- "Save" + "Turn off" buttons
- Audit row written to `audit_logs` on every change

### How it's built

**Backend (one migration):**

Table `public.platform_settings` (single-row, key/value style isn't needed — one row, id=1):
- `id smallint primary key default 1 check (id = 1)`
- `maintenance_on boolean not null default false`
- `maintenance_title text`
- `maintenance_message text`
- `maintenance_eta timestamptz`
- `maintenance_tenant_ids uuid[] not null default '{}'` (empty = all tenants)
- `allow_customer_portal boolean not null default false`
- `updated_by uuid`, `updated_at timestamptz not null default now()`
- GRANTS: `SELECT` to `anon, authenticated` (public read so the maintenance screen works even mid-outage); `service_role` ALL; no INSERT/UPDATE/DELETE to anyone (writes only via RPC).
- RLS enabled; single policy `for select using (true)`.

Functions:
- `public.get_maintenance_status()` → returns the single row as JSON, with a derived field `applies_to_me boolean` computed from the caller's tenant + role. Safe for anon (logged-out users always get `applies_to_me = maintenance_on AND tenant_ids = {} AND not super_admin`). `SECURITY DEFINER`, `SET search_path = public`.
- `public.set_maintenance(...)` → super-admin-only setter that upserts the row, stamps `updated_by`, writes an `audit_logs` entry.
- Seed: insert id=1 row with defaults.

**Frontend:**

- `src/lib/maintenance/useMaintenance.ts` — React Query hook calling `get_maintenance_status` with `refetchInterval: 30s`, deny-listed from IndexedDB cache (so stale "ON" doesn't paint after we lift it).
- `src/components/maintenance/MaintenanceGate.tsx` — wraps `<App>` routes; if `applies_to_me`, render `<MaintenanceScreen>`; else render children.
- `src/components/maintenance/MaintenanceScreen.tsx` — full-screen card with logo, title, message, ETA countdown, "Check again" button. Renders in current locale (en/fa/ps) and respects RTL.
- `src/components/maintenance/SuperAdminBypassBar.tsx` — shown only to super admins when maintenance is ON.
- `src/components/maintenance/ScheduledBanner.tsx` — dismissible banner when scheduled within 24h (uses `sessionStorage` for dismissal).
- `src/components/admin/MaintenanceCard.tsx` — the settings card, added to `PlatformHealthTab` above the Database card.
- Wiring: `MaintenanceGate` is mounted just inside `App.tsx` so it covers every route except `/auth` and `/maintenance-preview` (so admin can always log in). Auth pages also remain reachable.
- i18n: add `maintenance.*` keys to en/fa/ps.
- `src/lib/queryPersister.ts` already denies anything matching `system-health`; add `maintenance` to the deny list.

### Out of scope

- No automated cron to auto-turn-on/off at a scheduled time (the ETA is informational only). Can be added later via a pg_cron job hitting `set_maintenance`.
- Edge functions / webhooks keep running — this only affects the web UI. (Acceptable because back-end work like Stripe webhooks shouldn't pause.)

### Files touched

- new migration: `platform_settings` table, `get_maintenance_status`, `set_maintenance`, seed row
- new: `src/lib/maintenance/useMaintenance.ts`
- new: `src/components/maintenance/{MaintenanceGate,MaintenanceScreen,SuperAdminBypassBar,ScheduledBanner}.tsx`
- new: `src/components/admin/MaintenanceCard.tsx`
- edit: `src/App.tsx` (mount `MaintenanceGate` + `SuperAdminBypassBar` + `ScheduledBanner`)
- edit: `src/components/admin/PlatformHealthTab.tsx` (render `MaintenanceCard`)
- edit: `src/lib/queryPersister.ts` (deny `maintenance`)
- edit: `src/i18n/locales/{en,fa,ps}.json`
