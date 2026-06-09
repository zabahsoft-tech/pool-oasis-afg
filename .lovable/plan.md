# Platform Health tab for Super Admin

Add a "Platform Health" tab to the Super Admin page that shows live database/platform status pulled from Lovable Cloud (Supabase). Read-only, super-admin only.

## What the super admin will see

A new **Health** tab beside Tenants / Payments / Plans / Coupons with these cards:

- **Status pill** — green "Healthy" / amber "Degraded" / red "Down", with the last-checked time and a Refresh button.
- **Database**
  - Connections in use vs. max (with bar)
  - Active vs. idle queries
  - Long-running queries (> 30 s) — count + top 3 with duration & masked SQL
  - Locks blocking other queries — count
  - Database size on disk
  - WAL (write-ahead log) size — flagged if abnormally large
  - Cache hit ratio (target > 99%)
  - Deadlocks since boot, rolled-back transactions since boot
- **Auth / API reachability**
  - `auth.users` count + can-reach indicator (timed round-trip in ms)
  - Storage bucket count + total file count (from `storage.objects`)
- **Platform totals** (sanity at a glance)
  - Tenants (active / suspended / pending)
  - Customers, visits last 24 h, sales last 24 h, revenue last 24 h
  - Edge function errors last 24 h — link to logs (if available)
- **Migrations**
  - Latest migration name + timestamp from `supabase_migrations.schema_migrations`

Each metric shows a plain-English explanation on hover (e.g. "WAL is Postgres's change log — large WAL usually means a long-running transaction or stalled replica").

## How it's built

### Backend

Add one Postgres function `public.platform_health_snapshot()`:

- `SECURITY DEFINER`, `SET search_path = public`.
- First line: `IF NOT public.is_super_admin() THEN RAISE EXCEPTION 'not_authorized'; END IF;`
- Returns a single `jsonb` with all metrics above using:
  - `pg_stat_activity` for connections, active/idle, long queries, waiting.
  - `pg_stat_database` for deadlocks, xact_rollback, blks_hit / blks_read → cache hit ratio.
  - `pg_database_size(current_database())` for DB size.
  - `pg_size_pretty(sum(pg_wal_lsn_diff(...)))` or `pg_ls_waldir()` aggregated for WAL size.
  - `pg_locks` joined to `pg_stat_activity` for blocking-lock count.
  - `pg_settings` for `max_connections`.
  - `auth.users` count (function is definer, so it can read).
  - `storage.objects` count + grouped bucket count.
  - `public.tenants`, `public.customers`, `public.visits`, `public.sales` aggregates.
  - Latest `supabase_migrations.schema_migrations` row.
- Grants: `GRANT EXECUTE ON FUNCTION public.platform_health_snapshot() TO authenticated;` (super-admin check inside).

Long-running queries are returned with the query text trimmed to 160 chars and any string literals masked (regex replace `'[^']*'` → `'***'`) so we don't leak data.

### Frontend

- New file `src/components/admin/PlatformHealthTab.tsx`.
  - `useQuery` calling the RPC with `refetchInterval: 15_000`, `staleTime: 10_000`.
  - Reuses existing `Card`, `Badge`, `Progress`, `Tooltip` primitives — no new design tokens.
  - Computes the overall status pill from a few thresholds: connections > 80 % cap, > 0 long queries, cache hit < 95 %, deadlocks rising → "Degraded"; RPC error → "Down".
  - Round-trip ms is measured client-side around the RPC call.
- Edit `src/pages/SuperAdmin.tsx`:
  - Import and add `<TabsTrigger value="health">` and `<TabsContent value="health">`.
- Edit `src/i18n/locales/{en,fa,ps}.json` — add `superAdmin.tabHealth` and labels for the metric cards and tooltips.
- Cache rules: this query is named with `system-health` (in the deny-list pattern) so it's never persisted to IndexedDB — health must always be live.

## Out of scope

- No edits to `auth`, `storage`, or `supabase_migrations` schemas — read-only joins only.
- No alerting/email notifications.
- No graphs over time (single snapshot view). Can be added later by storing samples in a table if you want trends.

## Files touched

- new migration: `public.platform_health_snapshot()` + grant
- new: `src/components/admin/PlatformHealthTab.tsx`
- edit: `src/pages/SuperAdmin.tsx` (one tab trigger + content)
- edit: `src/i18n/locales/en.json`, `fa.json`, `ps.json`
- edit: `src/lib/queryPersister.ts` (add `system-health` to the deny list)
