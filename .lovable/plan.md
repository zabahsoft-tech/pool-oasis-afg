# In-app Help Center at `/docs`

A public, localized help center covering every feature of the app, for all roles (owners, staff, customers, super admins). RTL-aware, searchable, deep-linkable.

## Routing & layout

- New public route `/docs` (and `/docs/:section/:topic?`) registered in `App.tsx`, available without login.
- New layout `DocsLayout.tsx` with:
  - Top bar (logo, language switcher, "Back to app" button, search input).
  - Collapsible left sidebar (shadcn `Sidebar`) listing sections; active topic highlighted; mobile = sheet.
  - Main content area renders the selected topic with anchor links per heading.
- RTL handled via the existing `i18n` direction setup; sidebar flips automatically.

## Content structure

One JSON file per locale at `src/docs/content/{en,fa,ps}.ts` exporting a typed tree:

```text
sections:
  Getting started
    What is Pool Oasis
    Sign up / sign in (Google + email)
    Roles & permissions
  For customers
    Booking a visit / reservation
    Memberships & packages
    Wallet & top-ups
    Notifications & announcements
  For receptionists
    Check-in / visits
    Lockers & keys
    Cashbox session (open / close / variance)
  For shopkeepers
    POS sales, returns
    Stock movements & low-stock alerts
    Suppliers & expenses
  For tenant admins
    Tenant settings & branding
    Customers, memberships, plans, coupons
    Reports & cashbox reconciliation
    Announcements
    Notification preferences & Telegram linking
    Support inbox
  For super admins
    Tenant directory, approve / suspend
    Plans, coupons, payments
    Platform health
    Broadcasts (in-app + Telegram)
    Impersonation ("View as tenant")
  Notifications system
    Event kinds (low_stock, membership_expiring, sale_completed, cashbox_closed, support_message, announcement)
    Channels: in-app bell, toasts, Telegram
    Per-user preferences matrix
  Telegram bot (@pool_zdb_bot)
    /start <code>, /stop, /help
    How to link from Settings → Notifications
  Errors & offline
    Auto-retry behavior, offline banner, 404 page
  FAQ & troubleshooting
```

Each topic = `{ id, title, body }` where `body` is an array of typed blocks: `paragraph`, `heading`, `list`, `steps`, `note`, `code`, `image`, `kbd`. Rendered by a small `<DocBlock />` component (no markdown runtime needed).

## Search

Client-side fuzzy search using `fuse.js` over the current-locale topics. Cmd/Ctrl-K opens a command palette (`cmdk`, already in shadcn) listing matches; selecting a result navigates to `/docs/<section>/<topic>#<anchor>`.

## Localization

- All chrome strings (sidebar labels, search placeholder, "On this page", "Back to app") go into the existing `src/i18n/locales/{en,fa,ps}.json` under a `docs.*` namespace.
- Topic bodies live in the three content files above so translators edit one file per language.
- A small `docs.meta.ts` shared file holds section/topic ids so the three locales stay in sync; a runtime check warns in dev when a topic is missing in a locale.

## Discoverability

- Footer link "Help" on the public site → `/docs`.
- Header help icon (?) in `AppShell` → `/docs` (preserves current locale).
- 404 page CTA "Visit docs".

## SEO

- `<title>` and meta description per topic via `react-helmet-async` (already installed) or a small `<DocsHead />` component.
- One `<h1>` per topic, semantic headings, canonical tag, `hreflang` alternates for the three locales.

## Files

- New: `src/pages/Docs.tsx`, `src/components/docs/DocsLayout.tsx`, `src/components/docs/DocsSidebar.tsx`, `src/components/docs/DocBlock.tsx`, `src/components/docs/DocsSearch.tsx`, `src/docs/meta.ts`, `src/docs/content/{en,fa,ps}.ts`.
- Edited: `src/App.tsx` (route), `src/components/AppShell.tsx` (help icon), `src/pages/NotFound.tsx` (CTA), `src/i18n/locales/{en,fa,ps}.json` (chrome strings).
- Dependency: `bun add fuse.js`.

## Out of scope

- No PDF export (separate request if needed later).
- No CMS — content lives in code; updating means a code edit.
