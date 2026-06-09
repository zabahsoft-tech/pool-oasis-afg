## Phase 9 — Wallets, Manual Payments, Plans & Coupons

One phase, three connected pieces: every pool gets a wallet that super admins top up against manual proof; plan tiers become real records with editable caps and feature locks; coupons cut the cost of a plan top-up or change.

### A. Wallet + manual top-ups + approvals

A single wallet per tenant with an immutable ledger and a top-up queue.

- **`tenant_wallets`** (one per tenant): balance, currency (AFN), updated_at. Created lazily when first credit lands.
- **`wallet_ledger`** (append-only): tenant_id, kind (`topup` | `monthly_fee` | `refund` | `adjustment` | `coupon_credit`), amount (signed), balance_after, ref (FK to source row), note, created_at, created_by. Insert-only via RPC; no UPDATE/DELETE policy.
- **`wallet_topups`**: tenant_id, amount, method (`bank_transfer` | `cash_deposit` | `mobile_money` | `other`), reference (text), note, paid_at, status (`pending` | `approved` | `rejected`), reviewed_by, reviewed_at, reject_reason, requested_by. No image upload this phase — reference number + note only (keeps Phase 9 small; image bucket can be added later).
- RPCs (SECURITY DEFINER):
  - `submit_topup(amount, method, reference, note, paid_at)` — tenant_admin only; inserts a pending row.
  - `approve_topup(_id)` — super admin only; transactionally moves row → approved, writes ledger entry (`topup`), updates wallet balance.
  - `reject_topup(_id, _reason)` — super admin only.
  - `wallet_adjust(_tenant_id, _amount, _note)` — super admin only; signed adjustment with ledger entry.
- **Tenant page `/app/wallet`** — current balance, "Submit top-up" form, history of own top-ups (pending/approved/rejected with reasons), recent ledger.
- **Super-admin tab "Payments"** on `/admin` (new tab in directory header) — pending queue with approve/reject actions, plus a "View ledger" link per tenant.
- **Drawer additions** — the existing tenant drawer's Plan tab adds a "Wallet" mini-card (balance, last 5 ledger entries, "Add adjustment").

### B. Plan management with feature locks

Plans become editable records, not just an enum.

- **`plans`** table: code (free / pro / enterprise / custom-*), name, customer_cap, staff_cap, monthly_fee, features `jsonb` (boolean map keyed by the feature names below), is_default (only one row per code can be default), archived_at.
- **`tenants.plan_id uuid`** (nullable, fk → plans). Backfill from existing `plan_tier` by matching to seeded default plans; `plan_tier` stays as a denormalized convenience column kept in sync via trigger so the rest of the app keeps working.
- **Feature keys** (fixed registry, validated in app + DB):
  - Operational: `pos`, `lockers`, `sessions`, `keys_management`
  - Analytics: `insights`, `attendance_forecast`, `cohort_retention`
  - Customer-facing: `customer_portal`, `announcements`, `notifications`
  - Admin/finance: `accounting`, `multi_staff`, `audit_export`
- **`has_feature(_key text)`** SECURITY DEFINER function: looks up the current tenant's plan and returns the boolean; default `false` if not set.
- **Server-side locks** on the high-impact paths so a locked feature can't be used through API calls:
  - `sales` BEFORE INSERT → require `has_feature('pos')`.
  - `reservations` BEFORE INSERT → require `has_feature('sessions')`.
  - `lockers` BEFORE INSERT/UPDATE → require `has_feature('lockers')`.
  - `announcements` BEFORE INSERT → require `has_feature('announcements')`.
  - The analytics RPCs (`analytics_cohort_retention`, `analytics_attendance_forecast`, `analytics_customer_ltv`) check `has_feature('insights')`.
- **Client-side locks**:
  - New `useFeature(key)` hook + `<FeatureGate>` component.
  - `AppShell.tsx` hides nav items whose feature is off (POS, lockers, sessions, insights, accounting, announcements).
  - Locked routes redirect to a small "Upgrade your plan" screen explaining which plan unlocks it.
- **Super admin "Plans" tab** on `/admin` — list plans, edit caps/fee/features in a side panel, archive custom plans. Default plans (free/pro/enterprise) can be edited but not archived.
- **Tenant drawer Plan tab** updates: pick from `plans` (not just enum); preview the feature checklist for the selected plan; shows a "monthly fee will be debited from wallet" note.

### C. Plan coupons

Platform-side coupons that discount a plan top-up; the discount lands as a wallet credit.

- **`plan_coupons`**: code (unique), percent_off (0–100), amount_off (int), max_redemptions, redeemed_count, applies_to_plans (uuid[]), starts_at, expires_at, active, created_by.
- **`coupon_redemptions`**: coupon_id, tenant_id, applied_amount, ledger_id (fk into wallet_ledger), created_at.
- **RPC `redeem_coupon(_code text)`** — tenant_admin; validates active window, remaining redemptions, plan eligibility (must currently be on a plan in `applies_to_plans` or `applies_to_plans` is empty = any); on success, credits the wallet with the discount value and bumps `redeemed_count`. One redemption per tenant per coupon (unique index).
- **`/app/wallet`** gets a "Apply coupon" input above the top-up form.
- **`/admin` Coupons tab** — list, create, deactivate. Create form: code, percent OR amount, max redemptions, expiry, applicable plans, note.

### D. Auto-deduct monthly fee (lightweight)

- **`charge_monthly_fee(_tenant_id uuid)`** RPC — debits the tenant's wallet by their plan's `monthly_fee` and writes a `monthly_fee` ledger entry. Idempotent for the current YYYY-MM via a unique index on `(tenant_id, period_start)` on the ledger for `monthly_fee` rows.
- **`charge_all_monthly_fees()`** — super admin button on the Payments tab, runs the per-tenant version for everyone whose period hasn't been charged.
- **Negative-balance guard** — `enforce_active_only` trigger flips tenant to `suspended` when a `monthly_fee` debit would push balance below `-monthly_fee` (i.e. two periods overdue). Super admin can still reactivate via the directory.

### Files

New tables/RPCs in one migration:
- `plans`, `tenant_wallets`, `wallet_ledger`, `wallet_topups`, `plan_coupons`, `coupon_redemptions`
- RPCs: `submit_topup`, `approve_topup`, `reject_topup`, `wallet_adjust`, `redeem_coupon`, `charge_monthly_fee`, `charge_all_monthly_fees`, `has_feature`
- Triggers: `tenants_sync_plan_tier`, write-locks on sales/reservations/lockers/announcements, `enforce_active_only`
- Seed default `plans` rows from existing tier defaults; backfill `tenants.plan_id`

New UI:
- `src/pages/Wallet.tsx` (tenant)
- `src/components/admin/PaymentsTab.tsx`
- `src/components/admin/PlansTab.tsx` (+ edit drawer)
- `src/components/admin/CouponsTab.tsx`
- `src/components/admin/WalletLedgerPanel.tsx` (reused in tenant drawer)
- `src/components/FeatureGate.tsx` + `src/hooks/useFeature.ts`
- `src/pages/LockedFeature.tsx` (upgrade prompt)

Modified:
- `src/pages/SuperAdmin.tsx` — wrap existing directory in tabs (Tenants / Payments / Plans / Coupons).
- `src/components/admin/TenantDetailDrawer.tsx` — Plan tab pulls plans from DB; adds Wallet mini-card.
- `src/components/AppShell.tsx` — filter nav by `useFeature(...)`; add Wallet link for tenant admin.
- `src/App.tsx` — register `/app/wallet` and `/app/locked`.
- `src/i18n/locales/{en,fa,ps}.json` — new keys under `wallet.*`, `plans.*`, `coupons.*`, plus `superAdmin.tabs.*`.

### Verification

1. Tenant admin submits a 5,000 AFN top-up with reference `BK-001` → row appears in `/admin → Payments → Pending`. Approve → wallet balance becomes 5,000, ledger shows `topup +5000`. Reject another → status `rejected`, no balance change.
2. Super admin creates a coupon `WELCOME10` (10% off, applies to Pro). Tenant on Pro plan applies it → 1,000 AFN credit lands in wallet, redemption logged, coupon counter increments. Re-applying it errors with "already redeemed".
3. Super admin sets Free plan with `pos=false`. Tenant on Free → POS nav hidden, `/app/pos` shows "Upgrade plan", `INSERT INTO sales` via DB rejects with `feature_locked: pos`.
4. `charge_all_monthly_fees` deducts the plan fee from every wallet; running it again same month does nothing (idempotent).
5. A pool with 0 wallet balance hit by a second monthly_fee debit gets auto-suspended; super admin reactivates from the directory and approves a top-up.
