# Phase 3 — Point-of-Sale, Inventory & Daily Cashbox

Give the pool a real cash desk. Reception can sell snacks/drinks/towels/entries, take payment, and close the day with a reconciled cashbox. Memberships sold in Phase 2 plug into the same sales flow so revenue is unified.

## Scope

### 1. Products (per tenant)
A simple inventory of items sold at the gate.

Fields:
- name, sku (optional), category (`drink` | `food` | `gear` | `service` | `other`)
- price (؋), cost (optional, for margin)
- stock_qty (integer, nullable for "service" items)
- low_stock_threshold (optional)
- image_url (optional), active

UI: `/app/products` — list with low-stock badge, create/edit, archive. Tenant Admin only.

### 2. Sales (cart at reception)
A sale is one transaction with one or more line items + a payment.

Tables:
- `sales` — tenant_id, customer_id (nullable for walk-in), subtotal, discount, total, payment_method (`cash` | `card` | `other`), cashbox_session_id, operator_id, status (`completed` | `voided`)
- `sale_items` — sale_id, kind (`product` | `membership`), product_id?/package_id?, qty, unit_price, line_total

Rules:
- Selling a membership through the cart auto-creates the membership row (Phase 2 trigger reused via a SQL function `sell_sale(...)` invoked from the cart).
- Selling a product decrements `stock_qty` (trigger).
- Voiding a sale within the same shift reverses stock; trigger flips status and restocks.

UI: `/app/pos` — search products & memberships → add to cart → optional customer attach → payment method → confirm. Receipt panel printable-friendly.

### 3. Cashbox session (daily shift)
Each operator opens a shift with a counted opening float and closes it with a counted final amount; the system shows expected vs actual.

Table:
- `cashbox_sessions` — tenant_id, operator_id, opened_at, opening_float, closed_at, closing_amount, expected_cash (computed at close), variance, status (`open` | `closed`)

Rules:
- Only one **open** session per operator at a time.
- All `sales` made by the operator while a session is open are linked to it.
- Closing computes expected_cash = opening_float + Σ cash sales − Σ voided cash sales, then `variance = closing_amount − expected_cash`.

UI: top of `/app/pos` shows the current shift card with **Open shift** / **Close shift** actions and live total.

### 4. Daily report
`/app/reports` page (Tenant Admin) with date picker:
- Cards: revenue today, sales count, top product, cash vs card split
- Table: shifts of the day with operator, totals, variance
- Table: sales list with customer + line items expansion

Dashboard gets one new tile: **Today's revenue**.

### 5. Permissions
- `tenant_admin`: full CRUD on products, open/close any shift, void sales, view reports.
- `receptionist`: read products, run POS, open/close own shift, sell memberships, void only sales from their own open shift.
- `shopkeeper`: same as receptionist but no membership creation.
- `customer` / `super_admin`: no access in Phase 3 POS area.

## Out of scope (Phase 4+)
Accounting (general ledger / monthly P&L), supplier purchase orders, receipt printer integration, customer wallet/credit balance, refunds to card, multi-currency, PDF/Excel export, customer portal UI, notifications.

## Technical notes

### Migrations
1. Enums: `product_category`, `payment_method`, `sale_status`, `sale_item_kind`, `cashbox_status`.
2. `products` table + RLS + `set_updated_at` trigger + standard GRANTs.
3. `cashbox_sessions` table + RLS (operator owns own, tenant_admin reads all).
4. `sales` + `sale_items` tables + RLS + GRANTs + FK to sessions/customers/products/packages.
5. Triggers:
   - `before insert on sales`: if `cashbox_session_id` set, ensure session is `open` and belongs to the operator/tenant.
   - `after insert on sale_items`: decrement `products.stock_qty` (when kind=product); for kind=membership, create a row in `memberships` reusing snapshot price/discount.
   - `after update on sales` when status flips to `voided`: restock product lines and cancel created memberships.
6. SECURITY DEFINER helper `public.open_shift(opening_float)` returning the new session row; rejects if an open session already exists for the caller.
7. SECURITY DEFINER helper `public.close_shift(session_id, closing_amount)` computing expected_cash + variance atomically.
8. `public.today_revenue()` helper for dashboard tile (tenant-scoped).

### Frontend
- New pages: `Products.tsx`, `POS.tsx`, `Reports.tsx`.
- Cart component reused by POS (products + memberships, single cart).
- Nav additions for tenant staff: **POS** (between Visits and Customers) and **Products** + **Reports** under tenant_admin.
- i18n keys added across `fa.json` / `ps.json` / `en.json`.

### Verification
After build I will: create a product, open a shift, run a 2-item sale + 1 membership in the cart, close the shift and confirm variance shows 0; then look at the report for the day.

## Deliverable
After approval I will ship the migration, then the UI in one pass, and verify with the dry-run above.
