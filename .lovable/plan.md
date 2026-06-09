## Goal

Let the cashier choose **Pay at Entrance** or **Pay at Exit** per visit. In both cases, take payment and automatically print the receipt using the tenant's default format (thermal/A4) from Settings. At exit, also bill any extras (products/packages/memberships) that were added to the customer's open tab during the visit.

## Behavior

### 1. Check-in (Visits.tsx)

Replace the current "Charge at POS" checkbox with a 3-option payment-timing selector shown whenever the entry fee will actually be charged (no membership coverage, fee > 0):

- **Pay at entrance (default)** — current auto-sale behavior, but now also auto-prints the receipt.
- **Pay at exit** — open the visit with no sale; mark visit `payment_due = true` (new column).
- **Pay at POS later** — existing deferred behavior (cashier handles it via key-search in POS).

When membership covers, no selector; visit opens as today.

### 2. During visit — add to tab

On the "Currently inside" list, add an **"Add to tab"** button per visit. Opens a small dialog that lets the cashier add products / packages to that visit's pending tab. Stored in a new `visit_charges` table (lines kept open until checkout settles them).

### 3. Check-out

When the cashier clicks **Check out** on a visit:

- If visit has `payment_due = true` OR has open `visit_charges`:
  - Open a **Pay & Exit** dialog showing: entry fee line (if `payment_due`), all tab lines, subtotal, discount, total, payment method.
  - On confirm: create one `sales` row + `sale_items` (entry + each tab line, mapped to product/package/entry kinds), attach to operator's open shift, then set `visits.exit_time = now()` and mark tab lines settled.
  - Auto-print receipt in tenant's default format.
- If nothing owed: just exit (current behavior), no receipt.

### 4. Receipt auto-print

After every entrance or exit sale (and existing POS sale), call `printReceipt` with the tenant's `receipt_format` (already in Settings, already used by POS). Single shared helper `printSaleReceipt(saleId)` to avoid duplicating the tenant/items fetch already in POS.tsx.

### 5. POS key-search

Unchanged behavior, but the key-search will now also surface visits whose `payment_due` is true OR that have open tab lines — same flow as today, plus tab lines are auto-added to the POS cart alongside the entry line.

## Technical notes

**DB migration**
- `alter table visits add column payment_due boolean not null default false;`
- `create table visit_charges (id, tenant_id, visit_id, kind ['product'|'package'], product_id, package_id, qty, unit_price, line_total, settled_sale_id nullable, created_at, operator_id)` with tenant-scoped RLS + GRANTs (authenticated CRUD, service_role all). Trigger: on insert decrement product stock; on `settled_sale_id` set, no-op (sale_items already wrote stock — so we DON'T decrement on insert; instead decrement when sale_items row writes, as today). Simplest: `visit_charges` is just a queue; stock is only touched when settled via `sale_items` insert. No trigger needed.

**Files**
- `src/lib/receipt.ts` — export `printSaleReceipt(saleId)` that fetches tenant + sale_items and calls `printReceipt` with `receipt_format`.
- `src/pages/Visits.tsx`
  - Replace `chargeAtPos` checkbox with `paymentTiming: 'entrance' | 'exit' | 'pos'` radio group.
  - `checkIn` mutation: on 'entrance' create sale (as today) → then `printSaleReceipt`. On 'exit' set `payment_due = true`. On 'pos' skip sale (today's behavior).
  - Add **AddToTabDialog** (product/package picker, inserts into `visit_charges`).
  - Replace `checkOut` with **CheckoutVisitDialog**: lists `visit_charges` + entry fee (when due), payment method select, confirms → creates `sales` + `sale_items` + updates `visit_charges.settled_sale_id` + sets `exit_time` → `printSaleReceipt`.
- `src/pages/POS.tsx` — when key resolves to an open visit, also fetch open `visit_charges` and add them as cart lines (alongside the entry line if `payment_due`). On checkout, mark those `visit_charges.settled_sale_id` after sale creation. Receipt printing already in place.
- i18n keys: `visits.payTiming`, `visits.payAtEntrance`, `visits.payAtExit`, `visits.payAtPosLater`, `visits.addToTab`, `visits.payAndExit`, `visits.tabEmpty`, `visits.nothingDue` in en/fa/ps.

**Out of scope**
- Refunds / partial payments / split tender.
- Editing already-settled tab lines.
- Discounts on tab lines beyond the existing sale-level discount field.
