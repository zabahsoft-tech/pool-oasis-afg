## Phase 8 — Professional Tenant Manager

A focused rebuild of `/admin` for super admins, with four pillars: a real directory, a detail drawer, plan/limits, and read-only impersonation.

### 1. Tenant directory (replaces the three status cards)

A single table on `/admin` showing every tenant with live numbers from `analytics_super_admin_overview` joined to the tenant record.

- **Columns**: Pool, Slug, City, Status, Plan, Customers (used / cap), Revenue (range), Visits (range), Created.
- **Search bar**: name, slug, city, email, phone (client-side filter on the loaded set).
- **Filters**: status (all / pending / active / suspended), plan tier.
- **Sort**: by any column header (revenue, customers, created, name).
- **Date range** for revenue/visits (defaults to last 30 days), shared with the existing super-admin overview.
- **Bulk header actions**: "Export CSV" and "+ New tenant" (creates a pending tenant with a slug + admin email, sends a magic-link sign-up later — for this phase, just creates the row).
- Rows are clickable → open the detail drawer.

### 2. Detail drawer

`Sheet` on the right showing one tenant in depth.

Tabs inside the drawer:

- **Overview** — KPI tiles (customers, active memberships, revenue 30d, visits 30d, open shifts), creation date, owner contact.
- **Details** — editable form: name, slug, city, phone, email, status. Slug must stay unique; an inline check warns on conflict before save.
- **Plan & limits** — pick `plan_tier` (free / pro / enterprise), edit `customer_cap`, `staff_cap`, `monthly_fee`, `billing_notes`. Live "used / cap" bars with red overflow.
- **Activity** — last 20 rows from `audit_logs` for this tenant.
- **Danger zone** — Suspend / Reactivate / Approve (existing), plus "Delete tenant" with type-to-confirm (only allowed for tenants with zero customers and zero sales — enforced server-side).

Header of the drawer has a primary "View as tenant" button (see §4).

### 3. Plans + enforced limits

New enum and columns on `tenants`; new triggers enforce the caps.

- New enum `plan_tier` ∈ { free, pro, enterprise }.
- `tenants` gains: `plan_tier plan_tier not null default 'free'`, `customer_cap int`, `staff_cap int`, `monthly_fee int not null default 0`, `billing_notes text`.
- Default caps seeded per tier (free 100 / 3, pro 1000 / 15, enterprise null / null = unlimited). Super admin can override per-tenant.
- New trigger `enforce_customer_cap` on `customers` (BEFORE INSERT): blocks insert if active count ≥ cap. Raises `customer_cap_reached` so the UI can show a clean message.
- New trigger `enforce_staff_cap` on `user_roles` (BEFORE INSERT) when role ∈ {tenant_admin, receptionist, shopkeeper}: blocks if active staff count ≥ cap. Raises `staff_cap_reached`.
- New RPC `tenant_usage(_tenant_id uuid)` returning `{customers, customer_cap, staff, staff_cap}` for the drawer's live bars (super-admin only).

### 4. Read-only impersonation (view as tenant)

A session-scoped GUC + an outbound mutation guard on the client.

- New columns are not required — just two RPCs:
  - `set_impersonation(_tenant_id uuid)` — checks `is_super_admin()`, validates the tenant exists, sets `app.impersonate_tenant` for the current session via `set_config(..., true)` (session-local).
  - `clear_impersonation()` — clears the GUC.
- `current_tenant_id()` is rewritten to first read the GUC (when set AND caller is super admin); otherwise the existing behavior. Result: all existing tenant-scoped RLS policies start returning the impersonated tenant's data without further changes.
- **Read-only enforcement** (defense in depth):
  - Most write policies already gate on `has_tenant_role(...)`, which super admin will not satisfy — so writes silently fail at RLS.
  - We also wrap the Supabase client to intercept `.insert / .update / .delete` and `rpc()` while `impersonating === true` and show a toast: "Read-only while viewing as tenant." Only a small allow-list (`clear_impersonation`, `set_impersonation`, `set_locale`) bypasses the guard.
- **AuthContext** gains `impersonatingTenant` and `viewAsTenant(id) / stopViewing()` helpers. State is persisted in `sessionStorage` so a page reload keeps the view.
- **UI**: persistent amber banner across every page when impersonating: "Viewing as {tenant} — read only. [Exit]". `/admin` row gets an "Eye" button as a shortcut.
- The GUC is session-local in Postgres, so it dies with the connection. The RPC is re-applied automatically on auth state change while `impersonatingTenant` is set in sessionStorage.

### Files

New:
- `src/pages/admin/TenantDirectory.tsx` (replaces the body of `SuperAdmin.tsx`; old approve/suspend lists removed in favor of the unified table).
- `src/components/admin/TenantDetailDrawer.tsx` with sub-components: `TenantOverviewTab`, `TenantDetailsTab`, `TenantPlanTab`, `TenantActivityTab`, `TenantDangerTab`.
- `src/components/admin/ImpersonationBanner.tsx`.
- `src/lib/supabase-readonly-guard.ts` — small wrapper used only when impersonating.

Modified:
- `src/pages/SuperAdmin.tsx` — render `TenantDirectory` + keep the cross-tenant analytics card from Phase 7.
- `src/lib/auth/AuthContext.tsx` — add impersonation state, helpers, sessionStorage rehydrate, re-apply GUC on session change.
- `src/components/AppShell.tsx` and `src/components/CustomerShell.tsx` — render `ImpersonationBanner` at the top.
- `src/i18n/locales/{en,fa,ps}.json` — new keys under `superAdmin.*` for plan, limits, drawer, banner, danger zone.

Migrations (one file):
- Add `plan_tier` enum, new tenant columns, defaults.
- Add `enforce_customer_cap`, `enforce_staff_cap` triggers + helper functions.
- Add `set_impersonation`, `clear_impersonation`, `tenant_usage`, `delete_tenant_if_empty` RPCs.
- Rewrite `current_tenant_id()` to honor the impersonation GUC.
- Revoke `execute` from `anon, public` and grant to `authenticated`.

### Verification

1. As super admin: open `/admin`, sort by Revenue, filter by Active, search by city — table reflects each input.
2. Open a tenant drawer, edit city, save → row updates.
3. Switch plan to free, lower customer cap below current count → "used / cap" bar turns red; try to add a customer in that tenant (after impersonating) → blocked with `customer_cap_reached`.
4. Click "View as tenant" → banner appears, `/app` shows that tenant's dashboard data. Try to create a customer → blocked with read-only toast. Click "Exit" → banner disappears, back to super-admin context.
5. Delete an empty test tenant via the danger tab → succeeds; deleting a tenant with sales → blocked with a clear error.
