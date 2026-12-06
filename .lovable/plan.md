# Plan limits and wallet-funded subscriptions

## What you will get
- Free allows 3 staff accounts total (including the owner) and 100 active customers; Pro allows 15 staff and 1,000 active customers; Enterprise remains unlimited.
- Staff and customer forms show current usage and a clear upgrade path before the limit is reached. Server-side checks prevent bypassing the limit.
- Paid features use the effective plan everywhere. New paid-feature records are blocked when the feature is unavailable; existing records remain readable.
- Expired paid plans fall back to Free limits without deleting or deactivating existing staff/customers. Existing records keep working, while new over-limit additions and paid-feature additions are blocked until renewal.
- A new Plans and billing area in Wallet lets owners choose monthly or annual billing, see the exact price and renewal date, and purchase using their available wallet balance.
- Annual purchases default to 2 free months (pay for 10, receive 12), configurable per plan by super admins.
- Pending top-ups never count as balance. Only approved top-ups increase the wallet; purchases atomically verify funds, debit the wallet, update the plan, extend the paid-through date, and append an auditable ledger entry.
- Super-admin plan assignment updates the actual plan record, limits, price, features, and expiration consistently.
- English, Dari, and Pashto text, RTL/LTR layouts, loading/error/empty states, and accessible confirmation dialogs.

## Technical work
- Add plan annual-discount settings and tenant `paid_until`; backfill missing plan assignments to Free.
- Add one security-definer entitlement resolver and use it in feature checks and race-safe staff/customer cap triggers, including archive/restore and role-change paths.
- Add a tenant-admin `purchase_plan` RPC with tenant/wallet locking, positive pricing, sufficient-balance checks, monthly/annual periods, same-plan renewal extension, plan updates, and ledger/audit records.
- Add secured tenant-facing plan/usage/status queries; preserve super-admin management and existing financial permissions.
- Update the admin-users Edge Function to return stable limit error codes without leaving orphaned auth users.
- Add shared plan/usage UI, localized errors, upgrade links, plan cards, purchase confirmation, and wallet/top-up status refresh.
- Add focused tests for Free/Pro caps, expiry fallback, annual pricing, insufficient funds, renewal extension, and anonymous/unauthorized RPC denial.

## Verification
- Run the focused tests and TypeScript checks; inspect the preview build log.
- Exercise the live database with non-destructive entitlement/purchase test cases where possible, without charging a real tenant or changing real subscriptions.
- Verify English and Dari desktop/mobile purchase and limit-warning flows in the browser; report any signed-in live step that cannot safely be exercised.
