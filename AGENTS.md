# Architecture rules
- POS pool-key tabs resolve only open visits and explicitly disambiguate shared keys; `add_pos_visit_charges` verifies catalog prices, while `checkout_visit` atomically settles the itemized bill through `create_pos_sale` before closing the visit.
- Shift review and history share paged, tenant-scoped receipt/item/expense reads; closing rechecks the review and delegates final cash reconciliation to the existing authorized close_shift RPC so financial history remains authoritative.
- The tenant Payments page combines paged sales with unsettled visit charges, unpriced entry dues and unpaid locker rentals; never double-count settled debts, and reuse audited sale corrections and accounting guards.
- Unpaid visit-charge changes go through an atomic invoker RPC with accounting authorization, row locks, settled-state validation and audit history so payment collection cannot race an edit or removal.
- Customer cleanup uses the existing detail page's Related records tab; standalone unused packages use an audited cancellation RPC, while linked payments retain POS reversal safeguards.
- Locker navigation stays discoverable for staff regardless of plan; route gates and database entitlements still enforce availability and writes.
- Shared and native table cells use logical alignment and spacing; isolate codes and signed numeric values with `bdi` so RTL languages do not reorder them.
- Shared switches mirror thumb movement with inherited direction; toggle groups default to the active language direction so arrow-key navigation matches their visual order.
- Public branding must use an explicit visual-field projection, while full platform settings remain super-admin-only, to avoid leaking operational and contact details.
- Private branding storage reads must be tenant-scoped or super-admin-scoped; published landing images continue using existing signed links so public pages do not require storage enumeration.- Email-verification grace is enforced both in the app gate (`EmailVerifyGate`) and by restrictive insert policies using `email_verified_or_in_grace()`, so the block cannot be bypassed from the browser; keep the grace length in sync between `src/lib/auth/emailGrace.ts` and that SQL function.
- New-pool onboarding state lives on `tenants.onboarding_completed_at`; owners are redirected to `/app/onboarding` until it is set.
- Signed-in users with no roles and no tenant are routed to `/welcome`, where they either create a pool (`create_own_tenant`) or file a `tenant_join_requests` row that only super admins can approve or decline through RPCs.

- Staff accounting capabilities are tenant-scoped role-assignment fields, mirrored in route/action guards and enforced by RLS and financial RPCs; never infer privileges from self-editable profiles or persisted caches.
- Staff deletion uses the Auth admin API; anonymized profiles retain financial/HR history. Preserve the last active owner; block shared identities and open shifts.
- Tenant entitlements, expiry read-only locks, and wallet purchases must remain database-enforced; browser billing calls go through the authenticated `tenant-billing` Edge Function so plan fields and wallet balances are never trusted from client state.

- Shared tabs, selection menus, context menus, dropdowns, calendars, and scroll areas default to the active language direction while allowing explicit overrides; Radix defaults must not override RTL pages.
- Pool public websites are served only through the `public-site` Edge Function (service role calls `get_public_site` and signs private `media:` image references); never grant anon direct table or storage access for sites.
- Visit payment totals combine settled tab-charge sales with the customer's completed sales inside the visit window (±5 min), because entry-fee sales carry no visit link.
- Nav highlights only the most specific matching link.
- Report/insight charts use theme tokens directly (`var(--chart-n)`, `color-mix`), never `hsl(var(--x))`, because theme colors are oklch.
- Partner finance uses public invoker entry points into private manager-authorized functions; tenant-row locks, idempotency keys, immutable period/share snapshots, and payout reversals preserve audit history without treating dividends or recorded capital as operating expenses or POS-drawer movements.
- Dividend periods use UTC completed days and consecutive non-overlapping ranges; retained earnings/losses carry forward, provisions reduce profit, and largest-remainder cents allocation preserves exact totals.
- Entrance groups use checkin_visit_group (shared key) or checkin_individual_keys (distinct keys) to validate keys/memberships and collect entry fees atomically; exit groups use checkout_visit_group and visit_account, and gate passes require a fresh closed, debt-free readback. Charge inserts lock the parent visit so a purchase cannot race exit.
- Staff HR (shifts, attendance, leave, payroll) is tenant-scoped; clock in/out, corrections, leave review and payroll go through authorized RPCs using server time, and paid payslips are locked and recorded as salary expenses, never POS-drawer movements.

- Phone inputs use the shared PhoneInput and phone normalization before writes; database validation checks changed contacts only so legacy data does not block unrelated operations.
- Membership purchases use customer-row serialization and a shared usable-membership rule; the protected purchase RPC computes discount pricing server-side and delegates payment to the existing POS checkout to preserve shift/accounting safeguards.
- Partner dividends are declared once per completed calendar month, in sequence, and declared rows are trigger-locked; money accounts (cash/bank/sarrafi) are a manual ledger of append-only `money_movements` written only via manager RPCs, so balances are always a sum and corrections are reversals.

- Equipment rentals use a separate reusable inventory with visit-locked issuance and catalog-row quantity locks; fees are immutable visit charges backed by inactive service products, so existing POS settlement/receipts work without consuming reusable stock. Early return preserves the fee, and paid exit releases remaining equipment atomically.
- Cash on hand is the tenant's single business balance: triggers post completed/voided sales (cash → default cash account, other methods → default bank or cash) and expense insert/change/delete into append-only `money_movements`; paid salaries arrive as expenses and partner payouts post directly, so never post them twice.
- Supplier purchases go through `create_supplier_purchase` (multi-item, stock receive + weighted cost atomically) and `pay_supplier`; amount owed = purchases − payments, overpaying is rejected, and payments post `supplier_payment` out of the default cash/bank account in `money_movements`.
- Supplier-selected Receive stock uses the same purchase payload/RPC, defaulting unpaid; supplier detail reads are tenant-scoped and paged with server-side date/product filters so stock and supplier debt cannot diverge.
- Attendance officers (role attendance_officer) are limited by AppShell to /app/attendance-desk and their profile; today's board and staff clocking go through invoker RPCs (attendance_desk_today, officer_clock) into private definer functions that fix the date to the tenant's today and use server time.

- Finance explanations reconcile RPC totals without redefining profit; partner statements read immutable share snapshots and dated payout events.
- Partner month summaries display saved distribution/share records in the selected calendar; Solar labels show exact saved-period ranges so historical allocations are never invented or split.
- Date presentation and shared date/month/datetime inputs use tenant-wide calendar settings and helpers; form and database values remain ISO/Gregorian, and saved financial periods keep their original boundaries to preserve accounting history.

- Shared day pickers use Persian DayPicker with Afghan month/year grids; navigation preserves ISO record dates.
- Open-shift cash posts to a POS drawer account; close_shift deposits counted−float to Cash on hand and posts variance as shift_variance.
- Staff without a login are banned Auth users with the `employee` role: HR roster lists (desk, clocking, payroll, shift policy) include it, staff-cap and sign-in/accounting lists must not, so they never gain access or use a plan place.
