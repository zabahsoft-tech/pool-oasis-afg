# Phase 4 — Customer Portal, Announcements & Audit Log

The pool now runs front desk, POS and cashbox. Phase 4 closes the loop with the customer and gives admins visibility into who did what.

## Scope

### 1. Customer portal (`/me`)
A mobile-first area for the `customer` role to self-serve.

Pages:
- `/me` — overview: profile card with member code + QR, **active membership** (entries left, expiry, color badge), and "current status" (inside pool / not inside).
- `/me/memberships` — full history with status badges.
- `/me/visits` — last 50 visits with date, duration, key used.
- `/me/purchases` — sales history (line items + totals).

A customer is linked to a `customers` row via `customers.user_id` (new nullable column). When a customer signs up themselves, a row is created in `customers` for the tenant they're attached to and linked.

Self-signup flow added: `/customer-signup?tenant=<slug>` — public page that creates the auth user, then a `customers` row, then a `user_roles` row with `customer` role. Tenant slug comes from a new `tenants.slug` column (unique). Tenant Admin sees a copyable share link in **Settings**.

### 2. Announcements
Tenant Admin posts short messages (title + body + optional pinned flag); customers and staff see them in a bell dropdown in the header and on their respective dashboards.

Table: `announcements` (tenant_id, title, body, audience: `staff` | `customers` | `all`, pinned, published_at, author_id, expires_at).

UI:
- `/app/announcements` — admin CRUD list.
- Header bell with unread count (uses `announcement_reads(user_id, announcement_id, read_at)` to track per-user).
- Customer dashboard tile shows latest 3 for `customers`/`all`.
- Staff dashboard shows latest 3 for `staff`/`all`.

### 3. Audit log viewer (`/app/audit`)
The `audit_logs` table already exists. Phase 4 adds:
- A page (Tenant Admin only) showing filtered, paginated entries with actor email, action, target table, target id, created_at, JSON diff.
- Triggers on key write paths: customers, memberships, sales (insert + status change), products (price/stock changes), cashbox_sessions (open/close), packages. A central `public.write_audit(action, table, row_id, diff jsonb)` helper.

### 4. Small polish
- `tenants.slug` populated for existing tenants via a one-shot SQL `coalesce(slug, lower(regexp_replace(name,'\W+','-','g')))`.
- Header gets a notification bell on both customer and staff shells.
- Customer shell is a stripped variant of `AppShell` (only the customer nav links, no tenant chrome).

## Out of scope (Phase 5+)
PDF/Excel export, monthly accounting / P&L, supplier purchase orders, push/SMS/email notifications, public marketing site, reservations / booking calendar.

## Technical notes

### Migrations
1. `alter table customers add column user_id uuid references auth.users(id) unique;`
2. `alter table tenants add column slug text unique;` + backfill.
3. `create table announcements(...)` + grants + RLS (read: tenant members matching audience; write: tenant_admin).
4. `create table announcement_reads(...)` + grants + RLS (each user manages own rows).
5. RLS additions:
   - `customers` SELECT: also allow `user_id = auth.uid()` (so customers read their own profile).
   - `memberships`, `visits`, `sales`, `sale_items` SELECT: also allow when row's `customer_id` belongs to `auth.uid()` via a SECURITY DEFINER helper `public.is_my_customer(uuid)`.
6. SECURITY DEFINER RPC `public.customer_signup(_tenant_slug text)` — called after auth signup, creates `customers` row + assigns `customer` role inside the tenant; idempotent.
7. Central `public.write_audit(...)` helper + triggers wired on the listed tables, capturing actor (`auth.uid()`), tenant_id, action, row id, jsonb diff (old/new minimal).

### Frontend
- New pages: `CustomerPortal.tsx`, `CustomerMemberships.tsx`, `CustomerVisits.tsx`, `CustomerPurchases.tsx`, `CustomerSignup.tsx`, `Announcements.tsx`, `Audit.tsx`.
- New components: `NotificationsBell.tsx`, `CustomerShell.tsx`.
- Router: a `/me` group behind `ProtectedRoute` with a `CustomerShell` outlet; public `/customer-signup` route; `/app/announcements` + `/app/audit` (admin only).
- `ProtectedRoute` gets a `requireCustomerRole` flag and a redirect rule: customers landing on `/app` get pushed to `/me`.
- i18n keys added across `fa.json` / `ps.json` / `en.json`.
- Settings page shows the customer signup link `{origin}/customer-signup?tenant=<slug>` with copy button.

### Verification
After build I will: open `Settings` and copy the new signup link, sign up a customer through it, log in as the customer, confirm they land on `/me` with profile + (empty) membership + visits, post an announcement as admin and confirm the bell increments for the customer, then make a sale as receptionist and confirm the audit log row appears.

## Deliverable
On approval I ship the migration first, then frontend in one pass, then the verification dry-run above.
