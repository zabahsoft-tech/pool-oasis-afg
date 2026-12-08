# Discounts for POS and visit accounts

## What changes

- **POS:** the discount field and percentage shortcuts apply only to newly added products and memberships. Existing exit-bill purchases and unpaid entrance fees remain at their original amounts and are still included in the final payment total.
- **Add to exit bill:** saving new items does not consume or silently discard a discount. The discount is clearly marked as applying to immediate payment only; account review handles discounts for unpaid visit purchases.
- **Review account:** add a whole-amount discount for the unpaid balance, quick percentage choices, and a clear subtotal / discount / amount-to-pay summary. For a shared or group account, the server distributes the discount proportionally across each person's settlement so the recorded payments add up exactly.
- **Receipts:** show the settlement discount and the actual amount collected on the printed account bill.
- **Safety:** reject negative, fractional, or excessive discounts; preserve accounting permission, open-shift, stock, membership, atomic settlement, and exit-clearance protections.

## Technical work

- Add small POS and visit-account discount helpers with tests for mixed old/new carts, 100% discounts, invalid values, and group allocation.
- Add discounted visit checkout RPC variants while keeping existing callers compatible; validate and record discounts server-side and audit them.
- Update POS and the account-review dialog, including EN/FA/PS labels and RTL-aware amounts.
- Run the relevant tests and browser checks with isolated sample data; no live customer payment will be changed.
