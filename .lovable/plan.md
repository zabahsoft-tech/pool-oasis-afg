# Phase 2 — Packages, Memberships, Discounts & Customer Badges

Build the commercial layer on top of Phase 1: define **packages** (price lists), sell **memberships** to customers, attach a visible **discount badge** to each customer, and consume entries automatically at check-in.

## Scope

### 1. Packages (per tenant)
A tenant-managed catalog of what they sell at the gate.

Fields:
- name (e.g. "Single entry", "10-entry pack", "1-month unlimited")
- type: `single` | `multi_entry` | `time_based`
- entries_included (nullable — for multi_entry)
- duration_days (nullable — for time_based / multi_entry expiry)
- price (afghani, integer)
- discount_percent (0–100, optional default discount applied to gate-priced extras)
- color (badge color shown next to customer)
- active (bool)

UI: `/app/packages` — list, create, edit, archive. Tenant Admin only.

### 2. Memberships (customer ↔ package)
A purchase record giving a customer access for a period and/or N entries.

Fields:
- customer_id, package_id, tenant_id
- starts_at, expires_at (nullable)
- entries_total, entries_used (default 0)
- price_paid, discount_percent_snapshot
- status: `active` | `expired` | `exhausted` | `cancelled`
- sold_by (operator)

Rules:
- Status auto-flips via trigger when expiry passes or entries hit 0.
- Customers may hold multiple memberships; the **active** one with the soonest expiry / fewest remaining entries is the "primary" used at check-in.

UI:
- `/app/customers/:id` gains a **Memberships** section with "Sell membership" dialog (pick package → preview price/discount → confirm).
- `/app/memberships` index showing all active/expiring/exhausted across the tenant, filterable.

### 3. Discount Badge on Customer
Each customer gets a visible badge derived from their **primary active membership**:
- Color from package
- Label: package name + remaining (e.g. "10-pack · 4 left" or "Monthly · 12d")
- Shown in customer list, customer detail header, and the Check-in screen.
- Falls back to a neutral "Walk-in" badge if no active membership.

### 4. Check-in flow updated
On `/app/visits` check-in:
- After selecting a customer, the active membership is shown with one-click "Use 1 entry" (default) or "Walk-in (pay at gate)".
- If "Use entry": decrement `entries_used`, link `visits.membership_id`, block check-in if expired/exhausted with a clear message.
- Walk-in still works (no membership_id, manual price field).

### 5. Dashboard additions
Two new tiles + one panel:
- **Active memberships** count
- **Expiring this week** count
- **Top packages this month** (small list — package name, sold count, revenue)

## Out of scope (Phase 3+)
POS/cashbox, inventory, full accounting, monthly reports, customer portal UI, PDF/Excel export, notifications.

## Technical notes

### Migrations
1. `packages` table + RLS (tenant-scoped, tenant_admin write, all tenant staff read).
2. `memberships` table + RLS + FKs to `customers` and `packages`.
3. Add `membership_id uuid null` to `visits`.
4. Trigger `consume_membership_entry` on visit insert when `membership_id` is set: increment `entries_used`, update status.
5. Trigger `expire_memberships` (function called from a daily cron or lazily on read) — for Phase 2 we run it inside a SECURITY DEFINER helper `public.active_membership_for(customer_id)` that returns the primary active membership and flips stale rows on the fly.
6. `updated_at` triggers + standard `GRANT … TO authenticated, service_role`.

### Frontend
- New pages: `Packages.tsx`, `Memberships.tsx`.
- Reusable `<MembershipBadge customerId />` component (uses the helper RPC, cached via React Query).
- Sell-membership dialog reused on Customer detail and Visits check-in.
- i18n keys added to `fa.json` / `ps.json` / `en.json` for all new strings (Dari translations included).
- Nav: insert "Packages" and "Memberships" between Customers and Keys for `tenant_admin`; receptionists see Memberships read-only.

### Permissions
- `tenant_admin`: full CRUD on packages, sell/cancel memberships.
- `receptionist`: read packages, sell membership at check-in, consume entries.
- `shopkeeper` / `customer`: no access in Phase 2.

## Deliverable
After approval I will ship the migration, then the UI in one pass, then verify with a quick check-in dry run.
