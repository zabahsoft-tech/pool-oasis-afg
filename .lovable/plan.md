## Goal

A modern, RTL-first, multi-tenant Swimming Pool Management SaaS, built as a **pure static Vite + React SPA** (uploadable to cPanel `public_html`) with **Lovable Cloud (Supabase)** for database, auth, storage, and edge functions. This plan covers **Phase 1**: the foundation everything else depends on, plus the most-used daily operator workflow (check-in / check-out).

## Phasing (high-level)

- **Phase 1 (this plan):** Stack switch, multi-tenant DB foundation, auth + roles, tenant signup/approval, i18n+RTL shell, Customers, Reusable Keys, Entrance/Exit, Tenant Admin + Reception dashboards, Super Admin tenant management.
- Phase 2: Packages + Memberships + Discount badges.
- Phase 3: Pool Store (inventory + POS + receipts).
- Phase 4: Accounting, Reports, Notifications, Audit logs.
- Phase 5: Customer Portal, announcements, plans/subscriptions polish, PWA install.

## Phase 1 scope

### 1. Stack rebuild
- Remove the TanStack Start scaffold and rebuild as a static SPA:
  - Vite + React + TypeScript
  - React Router (hash-free, with a cPanel `.htaccess` for SPA fallback)
  - TailwindCSS + shadcn/ui (kept from current project)
  - TanStack Query for all data
  - `react-i18next` for i18n; `dir="rtl"` toggled on `<html>`
- Output: `dist/` ready to drop into `public_html`.
- No SSR, no server functions, no edge runtime on the frontend.

### 2. Backend: Lovable Cloud
All business logic lives in Postgres (RLS + functions) and Supabase Edge Functions. Frontend talks only to `supabase-js`.

### 3. Multi-tenant data model
Every business table carries `tenant_id uuid not null` and is protected by RLS scoped to the caller's tenant.

Tables created in Phase 1:
- `tenants` (pool, status: pending/active/suspended, plan, contact info, created_by)
- `profiles` (1:1 with `auth.users`: full name, phone, locale, tenant_id nullable for super admin)
- `app_role` enum: `super_admin | tenant_admin | receptionist | shopkeeper | customer`
- `user_roles` (user_id, tenant_id, role) — separate table, never on profile
- `customers` (all spec fields incl. photo, member_code unique per tenant, status)
- `pool_keys` (key_code unique per tenant, status: available/assigned/maintenance/lost, notes)
- `key_assignments` (customer_id, key_id, assigned_at, returned_at, operator_id) — permanent history
- `visits` (customer_id, key_id, entry_time, exit_time, duration generated, operator_id)
- `audit_logs` (minimal table now; populated more in Phase 4)

Helpers:
- `public.current_tenant_id()` — security definer, reads from `user_roles` for `auth.uid()`.
- `public.has_role(_user_id, _role)` — security definer.
- Triggers: auto-create `profile` on signup; on `visits` insert flip key to `assigned`; on `visits` exit flip key to `available` and close `key_assignments`.

### 4. RLS strategy
- All tenant tables: `SELECT/INSERT/UPDATE/DELETE` allowed only when `tenant_id = public.current_tenant_id()`.
- Super admin policies via `has_role(auth.uid(), 'super_admin')` bypass tenant scoping for `tenants`, `user_roles`, and read-only platform views.
- `customers` updates restricted to tenant_admin + receptionist; deletes to tenant_admin.
- `pool_keys` writes restricted to tenant_admin.
- Required `GRANT`s emitted in the same migration as each `CREATE TABLE`.

### 5. Auth & roles
- **Staff/Admin:** email + password (Supabase Auth). Tenant admin invites employees from inside the app; invite creates an `auth.users` row + `user_roles` row scoped to the tenant.
- **Customer Portal (built shell only in Phase 1):** phone + member_code login via an Edge Function that verifies the pair and returns a Supabase session via `signInWithPassword` against an internal per-customer password (stored hashed; rotated on each member_code change). UI wired in Phase 5; backend primitive created now so the data model is right.
- **Super Admin:** seeded manually (first user with no tenant; flagged via `user_roles.role='super_admin'`).
- Route guards based on role + tenant status (suspended tenant = logout + message).

### 6. Tenant signup + approval flow
- Public `/signup-pool` page: pool name, owner name, phone, email, password, city.
- Creates `auth.users` + `tenants` row with `status='pending'` + `user_roles(role=tenant_admin)`.
- Owner can log in but sees a "Pending approval" screen until a Super Admin activates.
- Super Admin screen lists pending tenants → Approve / Reject / Suspend / Reactivate.

### 7. i18n + RTL (day-1)
- `react-i18next` with three bundles: `fa-AF` (Dari, default), `ps` (Pashto), `en`.
- All UI strings keyed; no hard-coded labels.
- Language switcher in header; choice persisted to `profiles.locale`.
- `dir="rtl"` set for `fa-AF`/`ps`, `ltr` for `en`. Tailwind logical properties used (`ps-`, `pe-`, `start-`, `end-`) to support both.

### 8. Phase 1 modules (UI)

**Tenant Admin Dashboard**
- Widgets: Currently inside pool, Available keys, Occupied keys, Today's visits, Active customers, Staff count.
- Recent activity feed (last 10 check-ins/outs).

**Reception Dashboard**
- Quick check-in form (search customer → pick available key → submit).
- Quick check-out (search by customer or by key).
- Current visitors table with duration counter.

**Customers**
- List with search, gender filter, status filter, pagination.
- Create/Edit form with all spec fields + photo upload to Supabase Storage (`customers/{tenant_id}/...`).
- Customer profile page with visit history table (purchases section stub for Phase 2).

**Pool Keys**
- List grouped by status with color badges.
- Create / edit / change status / soft-archive.
- Per-key history drawer (all `key_assignments`).

**Entrance & Exit**
- Dedicated page mirroring reception dashboard with richer filters and date range history.

**Staff (Employees)**
- Tenant admin can invite receptionist/shopkeeper users, set role, deactivate.

**Super Admin area** (separate `/admin` shell)
- Tenants list with status filters.
- Approve / suspend / activate.
- Platform stats: total tenants, active tenants, total customers, total visits today.

**Settings**
- Pool profile (name, logo, address, hours).
- Language preference.

### 9. Design system
- Premium SaaS look: blue primary, white surface, light-gray bg, soft shadows, generous spacing, rounded `xl` cards.
- All colors as HSL tokens in `src/styles.css` under `@theme inline`; no hard-coded color classes in components.
- Components built on shadcn/ui with custom variants where needed.
- Mobile-first; tables collapse to cards under `md`.

### 10. cPanel deployment notes
- Build with `bun run build` → upload `dist/*` to `public_html`.
- Ship a `public/.htaccess` for SPA fallback:
  ```
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
  ```
- Supabase URL + publishable key embedded at build time (safe; RLS enforces isolation).

### 11. Seed data
- 1 Super Admin (email/password shown after enabling Cloud).
- 1 demo tenant ("Kabul Aqua Center") with: tenant_admin, 1 receptionist, 1 shopkeeper, 20 customers, 30 keys (A-101…A-130), 10 sample visits.

## Out of scope for Phase 1 (deferred to later phases)
Packages, memberships, discount badges, POS/inventory, accounting, reports, notifications, audit log UI, customer portal UI, announcements, subscription plans, PWA install prompt, PDF/Excel export.

## Technical risks & decisions
- **Customer phone+code auth** uses a thin Edge Function that maps `(phone, member_code)` → a managed Supabase user; we provision this user on customer create. This keeps RLS uniform (every actor is an `auth.users` row).
- **`current_tenant_id()`** is the single source of truth used by every RLS policy; we will NOT read it from the JWT to avoid token-refresh races — it queries `user_roles` for `auth.uid()` (SECURITY DEFINER, cached per statement).
- **No service-role key in the SPA**, ever. Privileged actions (approve tenant, invite user) go through Edge Functions.

## Deliverables at end of Phase 1
- Working static SPA deployable to cPanel.
- Lovable Cloud enabled with full Phase-1 schema, RLS, grants, triggers, and seed data.
- Functional flows: pool signup → super admin approval → tenant admin invites staff → reception checks customers in/out using reusable keys → dashboards reflect live state.
- Full Dari/Pashto/English with RTL.
