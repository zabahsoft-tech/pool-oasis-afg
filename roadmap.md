# HR self-edit action clarity
- [x] Mirror existing self-edit restrictions in attendance corrections, salary fields and payroll adjustments; retain normal self-service clocking and authorized edits of other staff.
- [x] Pass 27 targeted tests and English/Dari sample browser checks: own actions disabled, other-staff salary/attendance saved and read back, no browser errors. Read related clocking, attendance desk, schedules, leave and salary payment code; existing permissions and paid records unchanged.
- [ ] Verify with a real signed-in pool admin; blocked because the external Supabase project cannot provide an authorized preview session.

# Desktop Google sign-in
- [x] Add public `/desktop-login` and `/desktop-callback` routes with the supplied URL validation and local Electron handoff.
- [x] Bypass maintenance on both desktop routes and disable browser PKCE session detection there while preserving normal web authentication.
- [x] Verify valid authorization, invalid-request blocking, local callback delivery, no browser code exchange, and a clean preview build.

# POS equipment rentals
- [x] Add rental catalog quantities, per-visit prices, and protected issue/return tracking.
- [x] Add localized POS rental controls and pool-key billing, with live available/in-use counts.
- [x] Verify stock limits, exit settlement, returns, and English/Dari layouts: 233 tests passed; live rollback check passed with no retained records; fictional UI setup, issuance, early return, exit payment and paid readback passed.
- [ ] Verify a real signed-in rental and receipt through the browser; blocked because the external Supabase connection cannot mint a session.

# Entrance payment details
- [x] Open a localized payment section automatically when Pay at entrance is selected.
- [x] Add payment method and whole entrance-fee discount controls, with exact group allocation and server validation.
- [x] Test totals, payloads, validation, English/Dari RTL behavior, anonymous access, and compatible existing check-in calls.
- [ ] Verify a real signed-in discounted entrance and receipt readback on disposable records; blocked because this user-managed Supabase project cannot mint an authorized preview session. Fictional browser flows passed without changing real payments.

# Visit-account and new-sale discounts
- [x] Add a guarded, localized discount to the Entrance/Exit account-review settlement.
- [x] Ensure POS discounts affect only the current cart's new items, never previously saved visit charges or entry dues.
- [x] Add regression tests for discount totals, payload scope, validation, and existing account protections; verify English/Dari RTL flows.
- [x] Show package name, validity, entries used/remaining, and membership coverage in Review account instead of an entrance-fee due row for membership visits.
- [ ] Verify discounted payment, group allocation, and membership readback on disposable live records if an authorized session becomes available; sample-data browser flows passed without changing real payments.

# Centralized POS customer sales
- [x] Remove the Entrance/Exit “Add to account” product-sale dialog while preserving account review, payment, exit and printing.
- [x] Add POS tabs for in-pool customers and general customers; in-pool search lists only open-visit customers, while general search excludes them and retains cash-only walk-ins.
- [x] Revalidate customer eligibility on selection and checkout, localize EN/FA/PS, and test filtering, tab switching, RTL and checkout payloads.

# Entrance membership sale and current visit
- [x] Let staff choose whether a membership sold during entrance covers the current visit; default to including it.
- [x] Refresh the active membership and entry-fee preview before check-in; inclusion links the new membership so the existing trigger consumes one entry, while exclusion keeps all package entries and uses the normal entry fee.
- [x] Localize EN/FA/PS; browser checks passed for a two-entry package with inclusion, exclusion with pay-at-exit, and Dari RTL mobile with no overflow or browser errors. No live membership was sold or changed.
- [ ] Verify a real signed-in membership sale and entry-count readback on a disposable customer if an authorized session becomes available.

# POS key-based exit bills and customer search
- [x] Validate a pool key against open visits, handle shared-key customer matches, and keep immediate payment plus pay-at-exit options.
- [x] Add POS products/packages to the correct open visit with server-verified prices and settle the complete itemized bill atomically at exit.
- [x] Replace the POS customer dropdown with searchable name, phone, and member-code selection; localize EN/FA/PS.
- [x] Verify invalid keys, phone search, shared-key selection, saved-tab readback, immediate payment, itemized exit checkout, and Dari RTL mobile with isolated sample data; 110 tests passed and the preview build passed with no browser errors or overflow.
- [ ] Verify real signed-in tab additions and exit payment on disposable records if an authorized session becomes available; no live customer sale was changed. Existing 138 unrelated security warnings remain unchanged.

# POS pool-key and walk-in customer types
- [x] Make pool-customer purchases clearly start from the customer’s pool key number while preserving customer search and open-tab charging.
- [x] Make walk-in/non-pool sales explicitly cash-only in both the POS interface and the authorized checkout RPC; membership packages require a registered customer.
- [x] Localize EN/FA/PS; test key lookup, cash/card checkout payloads, walk-in package blocking, and English/Dari RTL/LTR layouts with isolated sample data.
- [ ] Verify a real signed-in key-based sale and cash-only walk-in sale on disposable records; blocked because this external Supabase project cannot provide an authorized preview session. No live sale was created.

# Locker rental ending failure
- [x] Reproduce the failed End rental action: the validation trigger re-checked accounting permission and a completed original sale on every update, blocking paid rentals after sale voiding and receptionist closure.
- [x] Validate completed payments only when first recorded; keep paid financial fields immutable and allow operational closure for archived customers without weakening open-visit safeguards.
- [x] Add anonymous-access coverage, verify the deployed function, and pass the receptionist end-rental/readback flow in English and Dari mobile with no overflow or browser errors. No live rental was changed.

# POS shift review and history
- [x] Add pre-close sales, items, payment-method and cash reconciliation review.
- [x] Add paged shift history and per-shift details with localized RTL/LTR layouts.
- [x] Test shift totals, void exclusions, cash expenses, item quantities and closing amount validation; 24 related tests passed and preview build passed.
- [x] Verify history navigation, receipt details, review-required closing, successful close RPC, and Dari mobile layout with sample data and no browser errors.
- [ ] Verify live signed-in shift closure and history readback; the external Supabase project cannot provide an authorized preview session.

# RTL pages and payment clarity
- [x] Correct shared direction defaults, customer detail tabs, alerts, menus, and remaining page alignment.
- [x] Explain payment action restrictions without removing audited voiding safeguards; current data has 3 already voided, 3 closed-shift, and 6 unsupported sales (including 3 missing item history).
- [x] Verify all seven customer tabs and tenant/admin routes with English, Dari, and Pashto desktop/mobile sample responses; payment edit, void, unpaid removal, and protected-sale checks passed. All 93 app tests passed; the separate Deno edge-function test is not compatible with Bun.
- [ ] Verify real signed-in RTL screens and payment mutations; blocked because the external Supabase project cannot provide an authorized preview session. No live payment data changed.

# All-time customer Payments page
- [x] Add an accounting-guarded Payments page and desktop/mobile navigation.
- [x] Show paged all-time sales and outstanding visit charges, entry fees, and locker rentals with customer, date/time, status, method, and category filters; keep unpriced entry dues separate from totals.
- [x] Reuse audited sale editing/voiding, unpaid rental collection/editing, and atomic unpaid charge edit/removal; preserve used-package, closed-shift, settled-dependency, accounting, and expiry protections.
- [x] Localize EN/FA/PS; 40 tests passed and English desktop/Dari mobile sample-data flows passed with no browser errors or horizontal overflow.
- [ ] Verify live signed-in payment edits, voids, and collection with readback; blocked because this externally managed Supabase project cannot provide an authorized preview session. No live payment data was changed. Existing 138 unrelated security warnings remain unchanged.

# Customer cleanup and locker discovery
- [x] Audit deletion blockers; add Related records with standalone package cancellation, rental ending, checkout links, and clear protected-payment explanations.
- [x] Keep Lockers visible in desktop and mobile navigation without bypassing route/plan permissions.
- [x] Route new package sales through atomic checkout so payment and entitlement history remain linked; fix checkout's ambiguous tenant reference.
- [x] Test fictional package cancellation, rental ending, linked-payment voiding, and final deletion through the UI; verify English desktop and Dari mobile with no browser errors or horizontal overflow.
- [x] Run cleanup/accounting/plan/security regressions: 38 tests passed; preview build passed. Existing 138 unrelated security warnings remain untouched.
- [ ] Verify real customer creation, linked operational/financial records, cleanup, and final deletion against Supabase; blocked because this externally managed project cannot supply an authorized test session. No live customer records were changed.

# Staff and accounting access
- [x] Protect staff status changes against self-suspension and removing the last active pool owner.
- [x] Let pool owners add staff and manage them from the Staff page.
- [x] Add per-staff accounting access: none, view only, or full management.
- [x] Apply accounting permissions consistently to financial pages, navigation, and server data access.
- [x] Block POS, payment collection, and money changes unless staff have full accounting management access.
- [x] Make inactive accounts unable to sign in and allow safe reactivation.
- [x] Localize the new controls and verify permissions, account status, and the build.
- [ ] Verify staff creation, role changes, and suspension while signed in; blocked because this external Supabase project provides no test session.

# Admin staff table
- [x] Display staff accounts in an RTL/LTR-aware table with the admin Add staff action.
- [x] Submit the staff form with validation and refresh the table after creation.
- [ ] Verify signed-in creation and table readback; blocked because the external Supabase connection cannot provide a test session.

# Locker rentals
- [x] Add one tenant-wide standard price that automatically applies to every new locker assignment.
- [x] Add customer-specific locker rentals with price, start/end dates, paid-now/pay-later choice, renewal, and safe release.
- [x] Rebuild the Lockers page with live availability, rental search/filtering, useful summaries, and responsive RTL/LTR layouts.
- [x] Localize the new rental workflow and validate its date, price, availability, and anonymous-access rules.
- [ ] Verify real signed-in assignment, payment, and release; blocked because this external Supabase project provides no test session. Mocked English/Dari/mobile UI checks passed.

# Dashboard and accounting charts
- [x] Reproduce missing chart data and inspect the Dashboard and Accounting data mappings.
- [x] Fix chart colors and daily aggregation; improve empty, loading, error, and responsive presentation.
- [x] Verify charts with realistic isolated sample data in English and Dari RTL layouts.

- [x] Locker daily/weekly/monthly prices
- [x] Redesign loader, localized

# Super-admin RTL and localization
- [x] Audit every super-admin route, tab, drawer, dialog, table, and navigation item in RTL.
- [x] Fix logical alignment, mixed-direction values, overflow, drawer placement, and responsive layouts.
- [x] Complete English, Dari, and Pashto translations for all super-admin pages and shared admin navigation.
- [x] Verify the updated pages visually in RTL and LTR, then run targeted tests and build checks.

# Customer and payment flexibility
- [x] Add full-page customer editing and admin-only archive/restore with complete history preserved.
- [x] Add active/archived customer filters and clear archived states.
- [x] Bring payment details, editing, and voiding into customer history; cancel unused linked packages and restore stock.
- [x] Warn staff about related records before permanent customer deletion; require completed payments and usable packages to be voided first.
- [x] After confirmation, permanently delete a clearable customer, erase remaining operational history, and detach voided sales without erasing financial audit records.
- [x] Localize EN/FA/PS, add regression/security tests, and verify responsive RTL/LTR flows with fictional data.
- [ ] Verify real signed-in deletion/payment reversal only on a safe disposable customer and open shift; blocked because this external Supabase project provides no test session. No live customer data was changed.

# Packages, POS corrections, and RTL
- [x] Make deletion of assigned packages safe for existing customer memberships.
- [x] Add clear POS sale details with controlled product/package editing and voiding.
- [x] Keep stock, memberships, payments, totals, and audit history consistent after corrections.
- [x] Fix Expenses RTL layout and audit related sales, package, and financial pages.
- [x] Add regression tests and verify English/Dari desktop and mobile layouts.
- [ ] Save and read back a real corrected sale on a disposable tenant; blocked because the available signed-in tenant view is read-only and has no safe test sale/open shift.

# POS live stock protection
- [x] Show live stock and in-cart quantities on POS product cards.
- [x] Block product additions, quantity increases, checkout, and exit-bill additions when stock is insufficient.
- [x] Subscribe to tenant product updates, enable the products realtime publication, and enforce the same stock limit in the exit-bill RPC.
- [x] Add stock-limit regressions and verify English/Dari POS behavior with isolated sample data; 135 tests passed with no live sale or inventory changes.
- [ ] Verify a real signed-in realtime stock update and checkout on disposable data; blocked because this external Supabase project cannot provide an authorized preview session.

# Localized notifications and feedback
- [x] Translate system notification content, real-time popups, server error toasts, and remaining hardcoded success/error toasts in English, Dari, and Pashto.
- [x] Add translation-parity and message-format regression tests; verify real server-error toasts in English LTR, Dari RTL, and Pashto RTL.
- [x] Deploy Telegram notification localization using each recipient's preferred profile language.
- [ ] Visually verify the signed-in notification center; blocked because this external Supabase project cannot provide an authorized preview session.

# Plan limits and wallet purchases
- [x] Enforce Free (3 staff), Pro (15 staff), customer caps, and paid features from the effective plan, including expiry.
- [x] Add clear localized upgrade warnings and usage indicators before restricted additions.
- [x] Complete wallet-funded monthly/annual plan purchases with atomic balance checks and renewal dates.
- [x] After paid-plan expiry, keep every existing record readable but block operational additions and changes until renewal; keep wallet, support, and purchases available.
- [x] Add regression/security tests and verify limit warnings, annual prices, insufficient funds, expiry, and English/Dari/mobile layouts with isolated sample data.
- [ ] Exercise a real signed-in staff creation, top-up approval, and plan purchase on a disposable pool; blocked because this external Supabase project provides no authorized test session. No live wallet or subscription was changed.

# Pool public websites
- [x] @username, public site pages, website builder with 46 ready-made sections, branding from logo/color, contact messages.
- [ ] Verify signed-in editing and publishing; blocked because this external Supabase project provides no authorized preview session.

# Visit history details
- [x] Show paid/unpaid/total per visit and a full visit details view.

# Sidebar active state
- [x] Only highlight the exact menu item (Visits vs Visit history, Settings vs Documents).

# Reports & Insights redesign
- [x] Reports: period picker with comparison, 6 KPIs, revenue trend, payment mix, revenue by type, busy hours, items/sales/shifts tabs.
- [x] Insights: explained KPIs, forecast summary, ranked top customers, busiest-time map with peak/quiet, return-rate table; EN/FA/PS.

# Tenant partners and distributions
- [x] Add protected partner setup, separate capital/dividend balances, period profit review, allocations, and audited cash-outs; private manager-authorized operations use tenant locks and idempotency keys.
- [x] Add Partners under Finance, histories with filters/export, printable vouchers, localized EN/FA/PS, and RTL/LTR navigation.
- [x] Pass 16 unit/live-anonymous tests and database rollback checks for 50/50 allocation, reserves, changed reviews, overlap/gap rejection, overdrafts, idempotency, reversals, tiny-amount rounding, expiry and authorization; no disposable data remains.
- [x] Verify the complete sample-data setup → review → declaration → payout → reversal → balance readback journey, CSV export, print voucher, and Dari/Pashto mobile dialogs with no browser errors or overflow; build passed.
- [ ] Verify a real signed-in partner declaration and cash-out; blocked because this user-managed Supabase project cannot provide an authorized preview session. No real partner or financial record was changed.

# Entrance, exit and account clearance
- [x] Simplify multi-person entrance with suggested keys, individual/shared assignment and safe all-or-nothing registration.
- [x] Review itemized key accounts, settle dues before exit and support shared-key checkout.
- [x] Print localized payment bills and verified exit-clearance slips, with reprint controls.
- [x] Test key selection, debt protection, printing and RTL/mobile workflows; 176 tests passed and sample group entrance → settlement → clearance → reprint succeeded with no browser errors.
- [ ] Verify a real signed-in entrance/payment/exit on disposable records; blocked because the user-managed Supabase project cannot provide an authorized preview session. No real financial records changed; 139 pre-existing security warnings remain unchanged.

- [x] Fix "Add staff" step on onboarding/welcome: reloads page and loses typed data
- [x] Memberships with no entries left or expired must not cover entrance; customer pays entry fee
- [x] Settings entry-fee discounts: add date range (start/end) and duration, not only hours

# Platform phone validation
- [x] Validate and normalize customer quick-add, customer pages, and other editable phone fields with localized errors.
- [x] Enforce phone validation on saved records and public/staff submissions without altering legacy contacts.
- [x] Run regression tests and check customer forms in the browser.

# One active membership and membership-page purchases
- [x] Enforce at most one usable active membership per customer across purchase paths.
- [x] Add customer membership purchase with discount on Memberships page.
- [x] Test membership limits, discounts, and phone validation; verify available flows.
- [x] Keep newest membership for existing overlaps; cancel older ones with audit records and preserve payments.

- [ ] Verify real signed-in customer saves and discounted membership purchases; blocked because the user-managed Supabase project cannot mint a preview session. Sample-data browser flows passed; no real sale was made.

# Partner monthly clarity
- [x] Show month names, recorded results, carry-forward and each partner's saved allocation on the Partners overview; preserve legacy multi-month periods.
- [x] Month-boundary tests and English/Dari/Pashto sample-data monthly summaries and statement labels passed; no page errors or horizontal overflow.
- [ ] Verify month summaries while genuinely signed in; blocked because the user-managed Supabase project cannot mint a preview session. No financial records changed.

# Supplier history and stock purchases
- [x] Finance clarity: localized cash reconciliation, explicit reported-profit limitations, saved-share partner statements with dated reversals; existing financial rules unchanged. 26 tests passed and sample English/Dari/Pashto desktop/mobile finance flows passed without page errors.
- [ ] Verify finance balances and statements while genuinely signed in; blocked because the user-managed Supabase project cannot mint a preview session. No live financial records changed.
- [x] Replace supplier history dialog with a full detail page, date/product filters, and paged purchases/payments.
- [x] Route supplier-selected Receive stock through the atomic purchase RPC; default unpaid and refresh supplier balances.
- [x] Eleven purchase/cash tests passed; sample browser receiving → supplier balance → history/filter flow passed in English and Dari mobile, without overflow or page errors. Supabase accepted both filtered relation queries.
- [ ] Verify real signed-in supplier receiving/history readback; blocked because the external Supabase project cannot mint a preview session. No live stock or payment was changed.

# Language-specific calendars
- [x] Add English Gregorian and Dari/Pashto Afghan Solar defaults with independent per-language choices.
- [x] Apply the selected calendar to shared pickers, dates, charts, receipts and saved-period labels without altering stored dates or financial rules.
- [x] Calendar/access/regression tests passed; sample English/Dari/Pashto settings save/reload, day selection → ISO filter readback, ledger dates and saved-period picker passed without page errors or overflow.
- [x] Save calendar choices per tenant, shared by all pool staff; active owners/super admins edit, active tenant users read. Auth refresh loads saved choices and clears them on tenant switches/sign-out.
- [ ] Verify real signed-in pool-wide settings and another staff member’s readback; blocked because the external Supabase project cannot mint a preview session.

# Solar picker refinement
- [x] Add Afghan Solar month/year grids and civil-calendar navigation without changing ISO values or creation timestamps.
- [x] Nineteen date tests passed; English/Dari/Pashto sample month/year selection and ISO filter readback passed with no errors or overflow.
- [ ] Verify real signed-in picker saves; blocked because the external Supabase project cannot mint a preview session. No creation timestamps or financial records changed.

# Super-admin pool maintenance
- [x] Keep existing pool detail and plan editing; add separate owner-requested reset and whole-pool deletion workflows.
- [x] Add record previews, reasons, exact-name confirmations, platform audit history, and cleanup of accounts used only by the deleted pool.
- [x] Test reset and permanent deletion on temporary pools, including a visit, open shift, cash sale, stock movement, and ledger entry; no temporary records remain.
- [x] Pass 18 access/localization tests and sample browser reset/delete confirmation flows with no page errors.
- [x] Read the real **Amu Swimming Pool** preview: zero customers, sales, visits, memberships, expenses, cash/stock movements, documents, open activity and partner finance; four user accesses would remain.
- [ ] Execute Amu’s protected reset with exact-name confirmation and read it back; blocked because this external Supabase project cannot provide a signed-in super-admin session. No reset or real data change ran.
- [ ] After the reset, compare sales, shifts, partner distributions, shares and payouts against the saved baseline; every other pool must remain unchanged.

## Website redesign
- [x] Shared site menu, animated home sections, Features/Pricing/About/Contact pages (en/fa/ps)

# Permanent staff deletion
- [x] Replace role-only removal with protected permanent login deletion and preserve financial/HR history; block shared/customer identities, self-deletion, last-owner deletion and open shifts.
- [x] Share a retryable confirmation across both staff screens, localize EN/FA/PS feedback and immediately refresh staff-plan usage.
- [x] Pass 26 Bun and 7 Deno tests, deployed anonymous-access checks, isolated rolled-back history/open-shift tests, and sample English deletion/recreation plus Dari mobile failure/retry/readback flows.
- [ ] Verify a real signed-in permanent deletion and same-email recreation; blocked because the external Supabase project cannot mint a preview session. No real staff account was deleted. Previously orphaned logins were not bulk-erased.

# Selected security findings
- [x] Protect POS catalog/entry/tab prices, analytics/customer access, support threads and booking cancellation.
- [x] Prevent self-edited salary, attendance corrections and payroll adjustments; reject negative payroll rates.
- [x] Secure AI generation, notification dispatch and Telegram codes; protect print colors and CSV exports.
- [x] Pass 35 app tests, 6 function tests and isolated rolled-back price/discount/payroll/privacy/booking checks; deployed visitor denials passed and function types/preview passed.
- [x] Mark the 19 verified selected findings fixed; leave four workflow/photo findings active pending confirmation. No unselected finding was fixed or ignored.
- [ ] Customer-signup approval: awaiting confirmation because it changes the existing public signup workflow.
- [ ] Independent shift cash approval: awaiting confirmation because it changes cash counting and closing.
- [ ] Revoke withdrawn public-site and landing photos: awaiting confirmation because existing published links must be replaced/revoked.
- [ ] Verify real signed-in owner/staff flows: blocked because the external Supabase project cannot mint an authorized session.

# Session capacity and deletion
- [x] Enforce declared capacity for staff and customer bookings in the database; show taken/capacity and a Full state on the Sessions screen.
- [x] Owner can delete a session (with its bookings) after confirmation; cancelled/no-show bookings can be booked again when a place is free.
- [ ] Open the Sessions screen signed in to confirm visually; blocked because a signed-in preview session is unavailable.

# Rental item deletion
- [x] Staff who manage money can delete a rental item in POS after confirmation; items still out are refused, never-rented items are erased, items with history are hidden; audited and localized EN/FA/PS.
- [ ] Open POS signed in to confirm the delete button visually; blocked because a signed-in preview session is unavailable.

# Attendance walk and owner salary
- [x] Night-shift clock-in after midnight, early arrival before a midnight shift, payroll absence for night shifts, desk shows the running shift.
- [x] Sole pool owner (no other manager) can set their own salary, with history; blocked again once another manager exists.
- [x] Rolled-back owner walk: desk, night shift in/out, unscheduled staff payroll, salary.
- [ ] Real signed-in walk of the Attendance desk; blocked because this project cannot create a signed-in preview session.

# Staff without a login
- [x] Add staff who cannot sign in (name and phone only) and include them in attendance, schedules, salary and payroll.
- [x] Do not count them toward the plan's staff limit (owner's answer); only staff who can sign in use a place.
- [x] Staff screen: add form choice, clear label, hide login-only actions, and a "Give login" action that then counts toward the limit.
- [x] Rolled-back database check: desk, clock-in, salary, payroll include them; plan usage unchanged (3 → 3). 17 app + 9 function tests pass.
- [ ] Open the Staff screen signed in to confirm visually; blocked because a signed-in preview session is unavailable.

# Consistent Wave Z branding and footer
- [x] Unify platform and loading logos; preserve tenant logos and branding controls.
- [x] Enhance footer and add localized ZSoft credit to marketing and signed-in shells.
- [x] Verify five marketing and five account pages in EN/FA/PS, failed-logo fallback, reduced-motion loader, isolated admin/customer shell credits, developer link and clean build. Real signed-in shell verification remains unavailable.

# Paid plan catalog
- [x] Hide Free from the plan catalog and purchase choices; preserve the existing fallback.
- [x] Allow editing and safe removal/restoration of built-in paid plans; show saved plan names.
- [x] Verify filtering, editing, removal and restore with sample browser responses in EN/FA/PS; public pricing reads real Pro/Enterprise, 25 tests pass and preview build is clean.
- [x] Owner chose paid access after trial expiry. Confirmed saved after-trial setting is already `locked` and the existing enforcement requires a current paid plan; no subscription dates or balances changed.

# Website contact form and settings
- [x] Store validated contact submissions and restrict the inbox to super admins.
- [x] Add localized contact form, inbox, and shared dynamic social links.
- [x] Verify real submission/readback and owner email, anonymous privacy, sample inbox/settings, and EN/FA/PS layouts; real signed-in admin verification remains unavailable.

# Help center (3 languages, super-admin managed)
- [x] Storage, access rules, read/publish functions
- [x] 85 guides and 24 FAQs loaded in English, Dari, Pashto (7 guides restricted to super admins)
- [x] Rebuilt help page: home, topics, FAQ, deep search, table of contents
- [x] Super admin Help center editor with draft/publish
- [x] Links from website and admin menu; old hard-coded content removed
- [x] Browser check in three languages, desktop and phone: real public data and privacy checks; sample-data editor preview, save and publish.
- [ ] Real signed-in super-admin editor check; blocked because the user-managed account cannot be signed in from this environment.

# Public multilingual help assistant
- [x] Add protected published-guide indexing and assistant controls.
- [x] Add streaming public chat with complete conversation context and EN/FA/PS source links.
- [x] Verify live answers in all three languages, out-of-scope and platform-only questions, private index access, full-context chat, and phone layout. Admin switch/refresh/publication checks passed with isolated sample data.
- [ ] Verify real signed-in super-admin indexing and switch writes; blocked because this external Supabase project does not provide an authorized preview session.

# Saved assistant chats
- [x] Add private visitor/account history, atomic turn persistence, and authorized deletion.
- [x] Restore chats, add history/new/delete/retry controls and multilingual privacy notices.
- [x] Add super-admin chat review, search, language filters and deletion.
- [x] Verify persistence, isolation, errors, interrupted answers and multilingual layouts: focused app/edge tests, rolled-back database checks, live visitor privacy and multilingual answers, and sample-data administrator checks.
- [ ] Verify real signed-in account history and super-admin review; blocked because this user-managed Supabase project cannot mint an authorized preview session.
