# Monthly dividends and money accounts (Cash on hand, Banks, Sarrafi)

## What you get
1. **One dividend per month, locked after declaring**
   - The Partners page lists months (e.g. "Azar 1405 / Dec 2026"). Each month can be declared only once, and only after it has ended.
   - Months must go in order. You cannot skip one. A month with a loss carries the loss forward to the next month.
   - Once declared, a month is read-only. Nobody can edit or delete it. Only partner cash-outs can be reversed, and each reversal keeps a record.
2. **Covers all money for the month**
   - Income: POS sales, entrance fees, memberships, locker rentals, and visit tabs that were paid. Voided sales are left out.
   - Costs: all expenses, paid salaries (payslips), and refunds, plus the provision and reserve you set.
   - Before you declare, you see a clear breakdown of every income and cost line, so you know what the profit is made of.
3. **Money accounts (managed by hand)**
   - A default **Cash on hand** account, plus as many accounts as you want: **Bank**, **Sarrafi** (money exchanger), or **Other** (name, type, optional account number, opening balance).
   - **Transfer** money between accounts, such as depositing cash into a bank or sending money through a sarrafi. Each transfer has an amount, date, note and optional fee.
   - **Manual adjustments** (deposit or withdraw) need a reason.
   - Each account shows its current balance and a full history. Records are never deleted; you correct a mistake by reversing it.
   - Partner cash-outs come from a chosen account. You cannot pay out more than the account holds.
   - Accounts are kept separately from the POS cash drawer. Shift cash is moved into "Cash on hand" by hand with a transfer.
4. **"How it works" guide**
   - A help panel on the Partners and Accounts pages explains the steps in plain words: month closes → review → declare (locked) → cash out from an account → move money between accounts.
   - The same guide is added as a Help Center article. Everything is in English, Dari and Pashto, with right-to-left layout.

## Where it lives
- Finance → Partners gets a new Months tab with the monthly timeline (replacing the free date-range form).
- Finance → a new **Accounts** page lists accounts and transfers.
- Only owners and staff with accounting "manage" access can make changes. Staff with "view" access can only look.

## Technical details
- New tables: `money_accounts` (tenant, name, kind cash|bank|sarrafi|other, number, opening_balance, archived) and `money_movements` (account, signed amount, kind opening|transfer_in|transfer_out|fee|adjustment|payout|payout_reversal|reversal, transfer_group, ref, note, created_by). Both get grants and tenant RLS. Writes are allowed only through RPCs. Balance = sum of movements.
- RPCs (invoker → private, manager-authorized, tenant row lock, idempotency keys): `create_money_account`, `transfer_funds`, `adjust_account`, `reverse_movement`.
- `declare_partner_distribution` gets a monthly wrapper `declare_monthly_distribution(_year,_month,...)`. It enforces a completed month, uniqueness on (tenant, period_start), and that the month follows the last declared one. A trigger blocks UPDATE/DELETE on distributions and shares. Revenue and expense totals are computed server-side from sales, expenses and payslips.
- `partner_payouts` gets `account_id`. The payout and its reversal write matching `money_movements`, with a balance check.
- Existing declared ranges stay as history and are marked "legacy range".
- Tests cover: one declaration per month, no future month, no skipped month, a transfer keeps the total balance the same, and payouts cannot exceed the account balance.
