# Centralize customer sales in POS

## What changes
- Remove the **Add to account** button and product/package dialog from Entrance/Exit. Keep account review, due-payment collection, exit, bill printing and clearance unchanged.
- Add two clear POS customer tabs:
  - **In-pool customers:** searchable active customers with an open visit only; retain pool-key lookup, shared-key selection, immediate payment and pay-at-exit.
  - **General customers:** searchable active customers who are not currently in the pool, plus the existing cash-only walk-in option.
- Reset customer-specific cart lines when changing tabs so a saved exit bill or membership cannot leak into another sale; preserve ordinary new product lines.
- Recheck open-visit status when selecting a customer and before checkout, with localized errors if the customer moved between groups.
- Refresh customer groups when visits change and keep all labels, alerts and empty states localized in English, Dari and Pashto with RTL support.

## Technical notes
- Extend the reusable customer search with an optional POS audience mode; its default remains unchanged for membership sales elsewhere.
- Keep existing authorized sale, stock, membership and visit-charge RPCs unchanged.
- Add focused tests for audience filtering and customer/payment rules, then run the project test suite and browser checks with isolated sample data.
