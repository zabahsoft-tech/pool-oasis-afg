# Phase 6 — Reservations, Lockers & Operational Polish

Phases 1–5 covered front desk, POS, cashbox, customer portal, audit, accounting and notifications. Phase 6 adds the two things that come up next in every real pool: **time-slot reservations** (so the pool stops being walk-in chaos at peak hours) and **locker assignment** alongside the existing key system, plus a few quality-of-life fixes that have been piling up.

## Scope

### 1. Reservations / session calendar
A simple time-slot booking system for either the whole pool or named "sessions" (e.g. women's hours, kids class, lap swim).

- Table `session_slots` (tenant_id, name, starts_at, ends_at, capacity, gender_restriction: `any|male|female`, price_override nullable, status: `scheduled|cancelled`, color, notes).
- Table `reservations` (tenant_id, session_slot_id, customer_id, status: `reserved|checked_in|no_show|cancelled`, source: `staff|customer_portal`, created_by, checked_in_visit_id nullable).
- `/app/sessions` — tenant_admin + receptionist:
  - Week view (7 columns × hours) with colored slot blocks.
  - "New slot" dialog with quick presets (1h / 90m / 2h).
  - Click a slot → side panel with the reservation list, count `X / capacity`, "Add reservation" combobox over customers, mark no-show / cancel.
- Visits page integration: when checking a customer in, if they have a `reserved` reservation in the current slot it auto-flips to `checked_in` and links the visit. Otherwise the visit is recorded as walk-in like today.
- Customer portal: new `/me/book` page lists upcoming slots that are still open + their own upcoming reservations with a Cancel button (allowed until 2 hours before start).
- RPC `public.book_slot(_slot_id uuid)` (customer) + `public.cancel_reservation(_id uuid)`.

### 2. Lockers
Lockers are like keys but separate (some pools rent lockers on top of pool entry).

- Table `lockers` (tenant_id, code, zone: `male|female|family|other`, status: `available|assigned|maintenance|out_of_order`).
- Extend `visits` with `locker_id uuid nullable references lockers`. Trigger flips locker to `assigned`/`available` mirroring the existing key triggers.
- `/app/lockers` — CRUD list (admin) + at-a-glance grid colored by status.
- Visits page check-in dialog: an optional locker dropdown next to the key dropdown, filtered to `available` lockers in the customer's gender zone (when set).

### 3. Operational polish
- **Customer search**: real server-side search on `/app/customers` (debounced; matches `full_name`, `member_code`, `phone`).
- **Visits history page** at `/app/visits/history` — paginated full visit log with date range filter + CSV export.
- **Receipt print**: after a sale completes in `/app/pos`, a "Print receipt" button opens a print-friendly window (tenant name, items, total, payment, date, member code). Pure CSS print, no PDF lib.
- **Dashboard tile**: today's reservations count + check-in rate (`checked_in / reserved`).
- **Audit triggers**: wire `write_audit` on `session_slots`, `reservations`, `lockers`.

## Out of scope (Phase 7+)
Recurring reservations / class series, group bookings, payment-at-booking, locker fees on POS, push/SMS reminders for bookings, multi-pool/zone capacity rules, equipment rentals, calendar export (.ics).

## Technical notes

### Migrations
1. `create table public.lockers(...)` + GRANT + RLS (tenant-scoped read; admin write).
2. `alter table public.visits add column locker_id uuid references public.lockers(id)`.
3. Triggers `handle_visit_locker_entry` (set locker to `assigned`) and `handle_visit_locker_exit` (flip back to `available`).
4. `create type session_gender as enum ('any','male','female')`, `create table public.session_slots(...)` + GRANT + RLS (read: tenant members; write: tenant_admin + receptionist).
5. `create type reservation_status as enum ('reserved','checked_in','no_show','cancelled')`, `create table public.reservations(...)` + GRANT + RLS (read: tenant members **or** `is_my_customer(customer_id)`; staff write; customer can insert/cancel own).
6. RPCs `book_slot(_slot_id)`, `cancel_reservation(_id)` — both SECURITY DEFINER, enforce capacity, 2-hour cancel window, gender restriction.
7. Trigger on `visits` insert: if a `reserved` reservation exists for the customer matching the current time, flip it to `checked_in` and stamp `checked_in_visit_id`.
8. `write_audit` triggers on `session_slots`, `reservations`, `lockers`.

### Frontend
- New pages: `Sessions.tsx` (admin/receptionist week view), `Lockers.tsx` (admin CRUD + grid), `VisitsHistory.tsx`, `CustomerBook.tsx` (customer portal).
- New components: `SessionSlotDialog.tsx`, `ReservationPanel.tsx`, `ReceiptPrint.tsx` (window.open + `document.write` print-only HTML).
- Update `Visits.tsx` check-in dialog (key + optional locker; auto-link reservation).
- Update `Customers.tsx` (debounced server search).
- Update `POS.tsx` (Print receipt button on the post-sale success state).
- Update `Dashboard.tsx` (reservations tile).
- Update `AppShell.tsx` (Sessions + Lockers + Visits history links) and `CustomerShell.tsx` (Book link).
- Update `App.tsx` routes.
- i18n keys in `fa.json` / `ps.json` / `en.json`.

### Verification
After build I will: create a 1-hour session slot for tonight (capacity 5), reserve a test customer through staff UI, log in as that customer and reserve a second slot, then cancel it, then check the first customer in at `/app/visits` and confirm the reservation flips to `checked_in` and a locker can be assigned. Then open a receipt print from a POS sale and confirm the layout. Then add a few customers and confirm search returns the right rows.

## Deliverable
Migration first (approval required), then a single frontend pass, then the verification dry-run above.
