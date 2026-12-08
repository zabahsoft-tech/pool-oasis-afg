# One cash balance: Cash on hand = business balance

## Goal
"Balance" and "Cash on hand" become the same number. It updates automatically from every money event, and it shows on the Dashboard and in the Finance section with a full record of what went in and out.

## What changes for users
- **Dashboard**: a new "Cash on hand" card with today's in/out and a link to the full record.
- **Finance → Accounts**: Cash on hand is the main balance, at the top. Bank and Sarrafi accounts stay as separate accounts, and moving money between them still works.
- **Record and calculation**: every movement is listed with its date, type, amount, who recorded it and the running balance:
  - Money in: paid POS sales, entrance fees, memberships, locker and rental fees, and visit bills paid at exit.
  - Money out: expenses, paid salaries (payslips), partner cash-outs/withdrawals and refunds/voids.
  - Manual adjustments and transfers.
- Filters for date range and type (income / expense / withdrawal / transfer), plus totals for the period: opening balance, total in, total out (expenses, withdrawals), closing balance.
- Cash payments go to Cash on hand. Card and other payments go to the Bank account you choose as the default, so cash on hand matches the real drawer.

## Rules kept
- The ledger stays append-only. Corrections are reversals and never deletions. Voiding a sale or expense automatically posts a reversal.
- Only owners and staff with accounting "manage" can adjust balances or transfer money. Staff money handling stays blocked.
- Shift cash counts and dividend rules are unchanged. Dividends still use profit, not the cash balance.
- English, Dari and Pashto, with right-to-left support.

## Technical details
- Add new `money_movements` kinds: `sale_in`, `sale_void`, `expense_out`, `expense_reversal`, `salary_out`. `payout` already exists.
- Add a security-definer trigger posting on: sales completed/voided (by payment method → default cash or bank account), expenses insert/delete/void, and payslips marked paid. Make it idempotent through `ref_id` + kind.
- Add a `money_accounts.is_default_cash` / `is_default_bank` setting. Auto-create Cash on hand per tenant if it is missing.
- Run a one-time backfill so historical sales and expenses are posted with their original dates. Existing opening balances are kept, and an "Opening balance" adjustment can be reviewed.
- Add a new `money_ledger(_from,_to,_kind,_page)` invoker RPC with a running balance, and a `cash_summary(_from,_to)` RPC for the Dashboard card.
- Add UI in `Dashboard.tsx` (card) and `MoneyAccounts.tsx` (ledger table with filters and totals). Add translations in `accountsTranslations.ts`.
- Add tests for the posting rules (cash vs card routing, void reversal, expense out, payout out, and totals in = sum).
