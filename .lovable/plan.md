# Phase 5 — Accounting, Expenses, Exports & Notifications

Phases 1–4 covered front desk, POS, customer portal and audit. Phase 5 turns the raw transactional data into something an owner can actually run the business on: a real cash book, monthly P&L, exports, expiry reminders, and a smarter dashboard.

## Scope

### 1. Expenses & cash book
A tenant_admin / shopkeeper-managed ledger of money going **out** (salaries, utilities, chlorine, repairs, supplier purchases).

- Table `expenses` (tenant_id, category, amount, paid_at, payment_method, vendor, note, attachment_url, cashbox_session_id nullable, created_by).
- Categories enum: `salary`, `utilities`, `supplies`, `maintenance`, `rent`, `marketing`, `other`.
- Page `/app/expenses`: list with date/category filters, add/edit/delete dialog.
- When recorded against an open shift with `payment_method = 'cash'`, the cashbox close calculation subtracts it from expected cash (update `close_shift` RPC).

### 2. Monthly accounting / P&L
Page `/app/accounting` (tenant_admin only).

- Month picker (defaults to current month).
- Revenue block: sales totals split by payment method, membership vs product revenue, # of sales, # of memberships sold.
- Expense block: totals by category.
- **Net profit** = revenue − expenses, with a sparkline of the last 6 months.
- RPC `public.monthly_pnl(_year int, _month int)` returns one JSON row with all aggregates so the page is one query.

### 3. Exports (CSV)
Pure-client CSV export buttons on:
- `/app/reports` — daily sales (sale id, time, customer, total, payment, operator).
- `/app/accounting` — monthly P&L line items.
- `/app/expenses` — filtered expense list.
- `/app/customers` — customer roster.
- `/app/memberships` — memberships with status.

One small `lib/csv.ts` helper (no extra dep). PDF/Excel stays out of scope.

### 4. Notifications (in-app only)
Reuse the announcements bell. Add automatic system notifications written by triggers / a scheduled RPC:

- Table `system_notifications` (tenant_id, user_id nullable, audience, kind, title, body, link, read_at, created_at). `kind` ∈ `low_stock`, `membership_expiring`, `shift_variance`, `daily_summary`.
- Trigger on `products` update: if `stock_qty` crosses below `low_stock_threshold`, write one notification to all tenant_admin + shopkeeper users.
- Trigger on `cashbox_sessions` close: if `abs(variance) > 100`, write a notification to tenant_admin.
- RPC `public.scan_expiring_memberships()` writes a notification per customer whose membership expires within 3 days or has ≤ 2 entries left. Called daily from a button in Settings ("Run reminders now") — no cron in this phase.
- The header bell merges announcements + system_notifications; unread badge reflects both.

### 5. Smarter dashboard
- Add tiles: month-to-date revenue, month-to-date expenses, MTD net profit, low-stock count.
- Add a tiny revenue line chart (last 14 days) using recharts (already a dep).
- Add "needs attention" panel: count of memberships expiring this week + low-stock items, each a link.

## Out of scope (later)
PDF/Excel export, supplier purchase orders, email/SMS/push delivery, multi-currency, tax/VAT module, bank reconciliation, payroll runs.

## Technical notes

### Migrations
1. `create type expense_category as enum (...)`; `create table public.expenses(...)` + GRANT + RLS (tenant members read; tenant_admin + shopkeeper write).
2. `create table public.system_notifications(...)` + GRANT + RLS (user reads own + audience-matching tenant rows; service_role/trigger writes).
3. Trigger `products_low_stock_notify` on `products` after update.
4. Trigger `cashbox_variance_notify` on `cashbox_sessions` after update when status flips to `closed`.
5. RPC `monthly_pnl(int, int)` returning jsonb.
6. RPC `scan_expiring_memberships()` (SECURITY DEFINER, scoped to `current_tenant_id()`).
7. Update `close_shift` RPC: `expected = opening_float + cash_sales − cash_expenses`.
8. Wire `write_audit` triggers on `expenses`.

### Frontend
- New pages: `Expenses.tsx`, `Accounting.tsx`.
- New helper: `src/lib/csv.ts` (`toCsv(rows, headers)` + `downloadCsv(filename, csv)`).
- Update `Reports.tsx`, `Customers.tsx`, `Memberships.tsx` with export buttons.
- Update `NotificationsBell.tsx` to merge two sources and mark-as-read.
- Update `Dashboard.tsx` with new tiles + recharts line chart + attention panel.
- Update `AppShell.tsx` nav: add **Expenses** (tenant_admin + shopkeeper) and **Accounting** (tenant_admin).
- Update `Settings.tsx` with "Run reminders now" button calling `scan_expiring_memberships()`.
- i18n keys added to `fa.json` / `ps.json` / `en.json`.

### Verification
After ship: add an expense, close a shift with cash expenses recorded and confirm variance maths; open `/app/accounting` for current month and confirm totals match `/app/reports`; export each CSV and open in a spreadsheet; lower a product below threshold and confirm a notification appears in the bell; run the reminders button and confirm a notification for an expiring membership.

## Deliverable
Migration first (approval required), then a single frontend pass, then the verification dry-run.
