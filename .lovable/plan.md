
## Branding Document Kit

A unified template system for receipts, invoices, membership/visit passes, financial reports, and letters/notices. Tenants own their templates; super admin maintains a global library and can seed/reset any tenant.

---

### 1. Data model (new tables)

`document_templates` — actual templates (global + per-tenant)
- `id`, `tenant_id` (nullable → global library), `kind` (enum), `name`, `description`
- `html` (Handlebars-style `{{var}}` body), `css` (scoped styles), `paper` (`a4|letter|receipt80|receipt58`)
- `is_default` (one default per kind per tenant), `is_active`, `version`, `created_by`, timestamps

`document_template_kinds` (enum):
`pos_receipt`, `membership_invoice`, `package_invoice`, `refund_slip`, `membership_card`, `visit_pass`, `cashbox_report`, `expense_report`, `monthly_pnl`, `welcome_letter`, `overdue_notice`, `suspension_notice`

`document_renders` — audit/history of rendered docs (optional but useful)
- `id`, `tenant_id`, `template_id`, `kind`, `subject_id` (sale/membership/etc.), `pdf_url?`, `created_at`

RLS:
- Templates: tenants read globals (`tenant_id IS NULL` & `is_active`) + their own; tenant_admin can CRUD their own; super_admin can CRUD all.
- Renders: tenant-scoped read; staff insert.

GRANTs to `authenticated` + `service_role` per the public-schema rule.

### 2. Variable catalog (the "codebase with comments for AI")

`src/lib/docs/variables.ts` — single source of truth used by both the editor autocomplete and the AI assistant system prompt.

```ts
// Each variable carries: path, type, sample, JSDoc-style comment.
export const DOC_VARS = {
  pos_receipt: {
    "tenant.name":        { type: "string", sample: "AquaPool Kabul", doc: "Brand/business name on header" },
    "tenant.logo_url":    { type: "url",    sample: "https://…/logo.png", doc: "Use in <img src> for header" },
    "sale.number":        { type: "string", sample: "INV-000123", doc: "Human-readable sale ID" },
    "sale.items[].name":  { type: "string", sample: "Goggles",   doc: "Line item name; iterate with {{#each sale.items}}" },
    "sale.items[].qty":   { type: "number", sample: 2 },
    "sale.items[].price": { type: "money",  sample: 250 },
    "sale.total":         { type: "money",  sample: 500 },
    "customer.full_name": { type: "string?", sample: "Ali Ahmadi" },
    "payment.method":     { type: "enum",   sample: "cash | card | wallet" },
    "now":                { type: "date",   sample: "2026-06-29 14:32" },
    // …per kind
  },
  membership_card: { /* … */ },
  // …all 12 kinds
} as const;
```

Helpers in `src/lib/docs/render.ts`:
- `renderTemplate(html, data)` — minimal Handlebars subset: `{{var}}`, `{{#each}}`, `{{#if}}`, `{{format date "YYYY-MM-DD"}}`, `{{money amount}}`.
- `buildContext(kind, subjectId, tenant)` — fetches the right rows from DB and shapes the context per the catalog.
- `printDocument(templateId, subjectId)` — opens a print-ready window with rendered HTML + CSS + paper size.

### 3. Global Zustand store

`src/lib/docs/store.ts`
- `templates: Template[]` (current tenant + globals visible to them)
- `activeKind`, `activeTemplateId`, `dirty`, `previewData` (sample context)
- Actions: `load(tenantId)`, `save(template)`, `duplicate(id)`, `resetToGlobal(id)`, `setDefault(id)`, `seedFromGlobal(kind)`
- Subscribes to Supabase realtime on `document_templates` for live multi-admin editing.

### 4. Editor UI

Route: `/app/settings/documents` (tenant_admin) and `/admin/documents` (super_admin global library).

Layout (3-pane, responsive):
```text
┌───────────────┬─────────────────────────┬───────────────┐
│ Templates     │  HTML/CSS editor        │ Live preview  │
│ list by kind  │  (Monaco, tabs HTML|CSS)│ (iframe,      │
│ + new/dup/    │  variable autocomplete  │  sample data, │
│   reset       │  side: AI chat panel    │  paper sizes) │
└───────────────┴─────────────────────────┴───────────────┘
```

Components:
- `DocumentsLayout.tsx`, `TemplateList.tsx`, `TemplateEditor.tsx` (Monaco via `@monaco-editor/react`), `LivePreview.tsx` (sandboxed iframe), `VariablePalette.tsx` (click-to-insert from catalog with docs tooltip), `AiAssistantPanel.tsx`, `PaperSwitcher.tsx`, `SeedFromGlobalDialog.tsx`.

Toolbar actions: Save, Set as default, Duplicate, Reset to global, Print test, Export sample PDF (browser print).

### 5. AI assistant (side panel)

- Edge function `supabase/functions/docs-ai/index.ts` using AI SDK + Lovable AI Gateway (`google/gemini-3-flash-preview`), streaming via `toUIMessageStreamResponse`.
- System prompt is generated from `DOC_VARS[kind]` (paths, types, samples, comments) + current template HTML/CSS + paper format. Instructs the model to return ONLY valid HTML+CSS using documented `{{vars}}`.
- UI: AI Elements (`Conversation`, `Message`, `MessageResponse`, `PromptInput`, `Shimmer`) per chat-ui-composition rules.
- Tool: `apply_template({ html, css })` (needsApproval) → on accept, replaces editor buffer; user can still undo.
- "Improve", "Translate to FA/PS", "Make it RTL-friendly", "Compact for 80mm receipt" quick prompts.
- One-conversation per editing session, no persistence (per chat-agent-ui-contract: one conversation + no persistence).

### 6. Super admin surface

`/admin/documents` (new tab in SuperAdmin dashboard):
- Manage **Global library** (templates with `tenant_id = NULL`) — these are the seeds.
- "Apply to tenant…" dialog: pick tenant(s) + kind(s) → copies global template into their `document_templates` (overwrites if `--force`).
- "View as tenant" reuses existing impersonation to edit a specific tenant's templates.
- Audit chip showing how many tenants use each global as their default.

### 7. Wiring into existing flows

- POS checkout success → `printDocument(defaultTemplate('pos_receipt'), sale.id)` replaces current hardcoded receipt in `src/lib/receipt.ts`.
- Memberships/Packages sale → invoice via `membership_invoice` / `package_invoice`.
- Visits/MembershipBadge → `visit_pass` / `membership_card` print.
- Cashbox close, Expenses, Reports → matching report kinds.
- Announcements/Support notices → letter kinds.

Each call site adds a "Print" button that picks the tenant's default template for that kind (falls back to global).

### 8. Seeds (initial global templates)

Ship 12 ready-made HTML/CSS templates in `src/lib/docs/seeds/` mirrored into the DB on first migration:
- POS receipt (80mm + A4 variants), Membership invoice, Package invoice, Refund slip, Membership card (credit-card size), Visit pass (with QR), Cashbox report, Expense report, Monthly P&L, Welcome letter, Overdue notice, Suspension notice.

All use the existing branding tokens: `{{tenant.logo_url}}`, `{{tenant.name}}`, `{{tenant.brand_color}}`, `{{tenant.city}}`, `{{tenant.support_phone}}`.

### 9. Localization

Add `documents` namespace to `en/fa/ps` covering: kind labels, editor toolbar, AI panel copy, dialogs, empty states. RTL preview support in iframe via `dir` toggle.

### 10. Out of scope (deferred)

- Server-side PDF generation (current approach is browser-print → PDF, which works in all kiosks).
- Email/Telegram delivery of generated PDFs (can be a later phase using existing notify-dispatch).
- Versioned rollback UI (we store `version` but UI is added later).

---

### Implementation order

1. Migration: tables, RLS, GRANTs, enum, seed inserts.
2. `variables.ts` catalog + `render.ts` mini-Handlebars + `store.ts`.
3. Editor route + Monaco + live preview + variable palette.
4. `docs-ai` edge function + AI side panel.
5. Super-admin Global Library + "Apply to tenant" dialog.
6. Replace `receipt.ts` and add Print buttons at POS, Memberships, Packages, Visits, Cashbox, Expenses, Reports.
7. Localization (en/fa/ps).
8. QA pass: print each kind on A4 + 80mm; RTL check.
