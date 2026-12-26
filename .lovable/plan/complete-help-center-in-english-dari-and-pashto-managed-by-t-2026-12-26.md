# Complete help center in English, Dari and Pashto, managed by the super admin

## What exists today

- A public help page at `/docs` already exists, with a sidebar, an "On this page" list, previous/next links and a search box.
- Its content is thin and outdated: about 35 short topics, still calling the product "Pool Oasis", missing most of what the app does now (entrance and exit groups, HR and payroll, attendance desk, partners, money accounts, suppliers, equipment rentals, pool website, free trial and plans, approvals).
- Dari and Pashto versions are shorter than English.
- Search only looks at topic titles and summaries, not the text inside a topic.
- Content is written into the app's code, so nobody can edit it without a developer. No table for help content exists in the database.

## What you will get

### 1. A full guide, written in all three languages
Every topic is written completely in English, Dari and Pashto (same depth in each), using the name ZPool and the labels people actually see on screen. Each how-to topic follows one shape: what it is for, who can use it, step-by-step instructions, tips and common mistakes, related topics.

Planned sections (about 75 topics plus FAQs):

```text
Getting started        What ZPool is, creating a pool, free trial, first-time setup,
                       signing in, languages and calendars, roles explained
Front desk             Customers, entrance (single, group, separate keys), exit and
                       gate pass, visit accounts, visit history, keys, lockers and
                       locker rentals, sessions and bookings, equipment rentals
Sales                  POS (pool customers and walk-ins), discounts, stock limits,
                       correcting or voiding a sale, payments and unpaid dues,
                       shifts: open, review, close, extra-cash approval
Memberships            Packages, selling a membership, using it at entrance,
                       one-active-membership rule
Stock and suppliers    Products, receiving stock, low-stock warnings, suppliers,
                       purchases, paying suppliers
Money                  Expenses, cash on hand, money accounts and transfers,
                       partners and monthly dividends, accounting, reports, insights
Staff and HR           Adding staff, staff without a login, roles and accounting
                       permissions, schedule and night shifts, attendance and
                       attendance desk, leave, salaries, payroll
Your pool online       Pool website builder, customer sign-up and approval,
                       announcements, notifications, Telegram
Settings and billing   Pool settings, documents and receipts, plans, wallet,
                       what happens when a trial or plan ends
For customers          Signing up, booking, memberships, visits, purchases, profile
Troubleshooting        Errors, offline use, phone number format, common blockers
FAQ                    General, billing and trial, entrance and exit, POS and money,
                       staff and payroll, customers, accounts and sign-in
Platform admin         Tenants, plans and trial, payments, coupons, broadcasts,
                       website settings, messages, help center editor
                       (visible only to super admins)
```

### 2. A better help page
- Home view at `/docs`: large search box, section cards, and popular questions.
- Search that looks inside topic text and FAQ answers, in the current language, with the matching words highlighted and a short excerpt. It handles Persian/Arabic letter and digit variants so Dari and Pashto searches work.
- Table of contents on the left (sections and topics), "On this page" list on the right that highlights the heading you are reading, and a collapsible version on phones.
- A dedicated FAQ view: questions grouped by category, expandable answers, its own filter box, and a direct link to each question.
- Correct right-to-left layout for Dari and Pashto, previous/next links, "last updated" date, and a "Still need help?" link to Contact / Support.
- Help links added to the website header and footer; the existing help icon inside the app keeps working.

### 3. Super admin can manage everything
A new **Help center** page in the super admin area:
- Add, rename, reorder, hide or delete sections and topics.
- Edit each topic in three language tabs (English, Dari, Pashto) with a simple editor: headings, paragraphs, numbered steps, bullet lists, tip/warning boxes. Live preview beside the editor.
- A "missing translation" marker when a language is empty or older than the others.
- Manage FAQs the same way: category, question and answer per language, order.
- Draft and Publish: changes stay hidden from visitors until published, with "discard draft" to go back — the same behaviour as Website settings.
- Choose who sees a topic: everyone, or super admins only.

The complete guide is loaded into the database as the starting content, so it is immediately editable there.

## Build steps

1. Create the help-content storage and access rules; load nothing yet.
2. Write the complete guide in three languages and load it as published content.
3. Rebuild the help page to read from the database (home, topic view, FAQ view, deep search, table of contents), with loading, empty and error states.
4. Build the super admin Help center editor with draft/publish.
5. Add links from the website header/footer and the super admin menu; remove the old hard-coded help content.
6. Check in a browser in all three languages on desktop and phone: search finds text inside a topic, table of contents jumps work, FAQ filter works, an edit stays hidden until published.

## Technical details

- Tables (public schema, with GRANTs + RLS in the same migration):
  - `help_sections` (slug, icon, position, audience `public|super_admin`, titles/descriptions as `jsonb` keyed by `en`/`fa-AF`/`ps`, `is_published`).
  - `help_articles` (section_id, slug, position, audience, `draft` jsonb and `published` jsonb each holding `{lang: {title, summary, body: Block[]}}`, `published_at`, `updated_at`).
  - `help_faqs` (category slug, position, audience, `draft`/`published` jsonb `{lang: {question, answer}}`).
- Reads: anon and signed-in users can select only rows with `published` set and `audience = 'public'`, through a view or RPC `get_help_center()` that returns published fields only (never drafts); super admins read everything via `is_super_admin()`. Writes: super admin only; `publish_help_article` / `publish_help_faq` / discard RPCs copy draft to published and write an audit entry.
- Content keeps the existing `Block` format (`p`, `h`, `ol`, `ul`, `note`, `code`, `kbd`) plus `warn`, validated by a trigger (size and shape limits) and by Zod in the editor, so no raw HTML is stored or rendered.
- Search runs in the browser over the published content of the active language (a few hundred KB at most): `src/lib/help/search.ts` with text normalisation (case, Arabic/Persian ي/ی ك/ک, digits, diacritics, ZWNJ), scoring title > heading > body, excerpt and highlight. Unit tests for normalisation and ranking.
- Frontend: `src/lib/help/api.ts` (TanStack Query), `src/pages/Docs.tsx` rebuilt on the fetched data with `?q=` kept in the URL, `src/components/docs/*` (search, TOC with scroll-spy, FAQ accordion), `src/pages/admin/HelpEditor.tsx` at `/admin/help`, strings under `help.*` for en/fa-AF/ps.
- Seed: content authored as three JSON files and loaded with one migration; `src/docs/content/*` and `src/docs/meta.ts` are deleted afterwards, and the money-accounts guide currently injected from `accountsTranslations` is folded into the seeded topic.
- Routes `/docs`, `/docs/:section`, `/docs/:section/:topic` stay; `/docs/faq` and `/docs/faq#question-slug` are added above the `/:handle` route.

## Optional ideas (not included unless you ask)

- "Was this helpful?" votes per topic, shown to the super admin.
- Screenshots inside topics.
- A "?" link on each app screen that opens the matching topic.
