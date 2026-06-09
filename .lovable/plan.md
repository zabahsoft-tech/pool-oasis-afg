# Enhanced Expenses

Turn `src/pages/Expenses.tsx` from a single dialog list into a full page with three tabs: **All expenses**, **Templates** (frequent), and **Scheduled** (auto‑recurring). Add multi‑file receipt uploads on every expense.

## Backend (one migration)

**New table `expense_templates`** — reusable presets owned by tenant:
- `name`, `category`, `default_amount`, `payment_method`, `vendor`, `note`
- `recurrence`: `none` | `daily` | `weekly` | `monthly`
- `recurrence_day` (int, 1–31 for monthly, 0–6 for weekly), `next_run_at` (date), `active` (bool)
- Standard tenant/created_by/timestamps. RLS: tenant_admin manages; receptionist/shopkeeper SELECT only.

**Alter `expenses`**:
- `template_id uuid` (nullable, FK to `expense_templates`)
- `attachments jsonb default '[]'` — array of `{path, name, mime, size}`

**Storage bucket `expense-receipts`** (private). RLS on `storage.objects`:
- INSERT/SELECT/DELETE limited to tenant members where the first path segment equals their `current_tenant_id()`. Path convention: `<tenant_id>/<expense_id>/<uuid>-<filename>`.

**RPCs**:
- `create_expense_from_template(_template_id, _amount?, _paid_at?)` — inserts an expense, stamps `template_id`, advances `next_run_at` for recurring templates.
- `run_due_expense_templates()` — security definer; loops `active` templates where `next_run_at <= today`, inserts the expense, advances `next_run_at` by the recurrence interval. Callable by tenant_admin (manual "Run due now" button); also safe for a future cron.

No automated cron in this scope — tenant_admin clicks "Run due now" to materialize due recurrences. Plan note for later: pg_cron job hitting `run_due_expense_templates()` per tenant.

## Frontend

### Routing
Expenses already has its own route — keep it. Replace inline dialog UX with a real page layout:

```
/app/expenses
├── Header: title + month filter + "New expense" + "New template"
├── Summary strip: total, count, top category (current month)
└── Tabs: All | Templates | Scheduled
```

### Files
- `src/pages/Expenses.tsx` — page shell, tabs, month filter, summary stats.
- `src/components/expenses/ExpenseList.tsx` — list rows with category, amount, vendor, method, paid_at, attachment count (paperclip + n), delete.
- `src/components/expenses/ExpenseFormDialog.tsx` — create/edit form. Includes:
  - All current fields
  - "Use template" select (optional) — prefills fields
  - `AttachmentUploader` (multi‑file, images + PDF, max 5 × 5 MB)
- `src/components/expenses/TemplatesTab.tsx` — grid/list of templates with "Quick add" button (one‑click create expense at default amount) and edit/delete.
- `src/components/expenses/TemplateFormDialog.tsx` — name, category, default amount, payment method, vendor, note, recurrence selector (none/daily/weekly/monthly), recurrence day, active toggle.
- `src/components/expenses/ScheduledTab.tsx` — only templates with `recurrence != none`. Columns: name, schedule, next run, last generated, "Run now" button. Top "Run all due now" button calls `run_due_expense_templates`.
- `src/components/expenses/AttachmentUploader.tsx` — uploads to `expense-receipts` bucket under `<tenant_id>/tmp/...` for new expenses (moved to `<expense_id>/...` on save) or directly under `<expense_id>/` when editing. Shows thumbnails for images, file icon + name for PDFs; click opens signed URL in new tab; delete removes from bucket and `attachments` array.
- `src/components/expenses/ExpenseDetailDrawer.tsx` — read‑only view of one expense with full attachment gallery and download links.

### Permissions (unchanged contract)
- `tenant_admin`: full access to expenses + templates + scheduled.
- `shopkeeper`: create/view expenses, can use templates, cannot create/edit/delete templates.
- `receptionist`: view only.

### i18n
Add keys under `expenses.*`: `tabs.all`, `tabs.templates`, `tabs.scheduled`, `template.new`, `template.recurrence`, `template.runNow`, `template.runAllDue`, `attachments.add`, `attachments.empty`, `attachments.tooLarge`, etc. — for en, fa, ps.

## Out of scope
- Automated cron (manual "Run due now" only; documented for follow‑up).
- OCR / receipt parsing.
- Multi‑currency.

## Technical notes
- Use signed URLs (`createSignedUrl`, 1 h) for previews — bucket is private.
- Persist `attachments` as `jsonb` on the expense row; storage paths are the source of truth for the files themselves.
- React Query keys: `["expenses", tenant.id, filterCat, ym]`, `["expense-templates", tenant.id]`, `["expense-templates-due", tenant.id]`.
