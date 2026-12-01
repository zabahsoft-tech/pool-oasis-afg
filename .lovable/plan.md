# Customers: full-page form, auto member code, rich profile

## 1. New customer page (no modal)
- New route `/app/customers/new` with a full page form, grouped in cards: Basic info (name, father name, gender, birth date, national ID, photo), Contact (phone, address, city), Emergency contact, Health & swim level, Notes.
- "New customer" button on the Customers list links to this page; the dialog is removed.
- After save: go straight to the new customer's profile page. "Save & add another" option too.
- Member code shown as a read-only preview (e.g. `AQ-00042`) — generated automatically on save.

## 2. Automatic member code from settings
- New setting in Settings → Customers tab: **Member code prefix** (default `C-`) and **number length** (default 5), with a live example.
- Code generated on the server at save time: prefix + next sequential number per pool, so two staff saving at once never get the same code. Applies to staff-created customers and customer self-signup.
- Existing customers keep their codes.

## 3. Customer profile page — analytics & report
Header: photo, name, code, status, active membership badge, quick actions (Sell, Check-in, Print card, Edit).

KPI cards: total visits, visits this month, total spent, average spend per visit, last visit, average stay duration, member since, active membership entries left / days left.

Tabs:
- **Overview** — visits per month chart (12 months), spending per month chart, favourite days/hours heatmap.
- **Visits** — full history with entry/exit, duration, key, locker.
- **Memberships** — all packages bought, usage progress, status.
- **Purchases** — sales and items, payment method, totals.
- **Reservations** — booked sessions and attendance.
- **Profile** — all personal fields, editable.

**Report**: date-range filter + "Print / PDF report" button producing a branded customer statement (summary, visits, purchases, memberships).

All text localized in EN / FA / PS, RTL-aware, skeleton loading.

## Technical details
- Migration: add `member_code_prefix text default 'C-'`, `member_code_digits smallint default 5`, `member_code_seq integer default 0` to `tenants`; BEFORE INSERT trigger on `customers` that, when `member_code` is null/empty, locks the tenant row, increments the seq, and builds the code (skipping collisions). Update `customer_signup` to leave the code empty so the trigger fills it.
- Files: `src/pages/CustomerNew.tsx` (new), `src/pages/Customers.tsx` (remove dialog), `src/pages/CustomerDetail.tsx` (rebuild with tabs/charts via recharts), `src/pages/Settings.tsx` (prefix fields), `src/App.tsx` (route), locale files.
- Data queried client-side from `visits`, `memberships`, `sales`/`sale_items`, `reservations` filtered by customer (RLS already tenant-scoped).
