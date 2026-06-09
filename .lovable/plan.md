## Goal

At the POS, the cashier can type/scan a locker key code, instantly load the matching customer, and (when no membership covers it) have the entry fee pre-added to the cart so they can take payment in one click.

## Behavior

1. **Key lookup field** at the top of the POS, next to the existing customer search.
   - Type or scan a key code → exact match on `pool_keys.key_code` (tenant scoped, case-insensitive).
   - Resolution order:
     1. **Open visit** for that key (currently checked in, no `exit_time`) → load that customer.
     2. Otherwise, the **most recent `key_assignments` row** for that key → load that customer.
     3. No match → toast "Key not found".
   - The selected customer fills the existing customer dropdown; a small badge shows "Key K-12 · open visit" or "Key K-12 · last holder".

2. **Auto-add entry fee** when a key resolves to an open visit:
   - Call `active_membership_for` and `compute_entry_fee`.
   - If the visit has no membership and the fee is > 0, insert a special `entry` cart line (fee, label "Entry — <category>", with discount note if any). It is non-quantity but removable.
   - If a membership covers entry, no fee line is added (existing toast/banner shows coverage).
   - If the key only resolves to a past assignment (no open visit), do not auto-add the fee; cashier adds items manually.

3. **Checkout flow update** to support the new `entry` line:
   - Cart line type extended with `"entry"`. On `sale_items` insert, write `kind: "entry"`, no product/package id (already allowed by `apply_sale_item`).
   - Print receipt unchanged; entry line shows by name.

4. **Visits page**: when the cashier checks in a customer and no membership covers, current behavior already auto-creates a paid sale. Add a small "no-charge / pay at POS" toggle so a visit can be opened without auto-billing — that visit is then the one the POS key-search will surface for payment.

## Technical notes

- **`src/pages/POS.tsx`**
  - Add `keyCode` state + input. On Enter or debounce, run a query that selects `pool_keys` by `key_code` and joins to find the open `visits` row, then fall back to latest `key_assignments`.
  - Extend `CartLine.kind` to `"product" | "membership" | "entry"`.
  - New helper `addEntryFee(customer, fee, label)` that prevents duplicate entry lines.
  - In `checkout` mutation, map `entry` lines to `{ kind: 'entry', product_id: null, package_id: null }`.

- **`src/pages/Visits.tsx`**
  - Add a checkbox "Charge at POS" next to the membership toggle. When ticked, the existing `if (!willUseMembership && fee > 0) { create sale }` branch is skipped, and the visit is created without a sale.

- **i18n**: add `pos.searchKey`, `pos.keyNotFound`, `pos.keyOpenVisit`, `pos.keyLastHolder`, `pos.entryLine`, `visits.chargeAtPos` to `en/fa/ps`.

- **No DB schema changes**. `sale_items.kind` already supports `entry` (used in `Visits.tsx` today), and `apply_sale_item` is a no-op for that kind.

## Out of scope

- Barcode/scanner hardware integration (the input accepts scanner input as keyboard already).
- Combining multiple visits/keys in one transaction.
- Refunds for prepaid entries.
