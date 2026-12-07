# Pool public websites with @username and website builder

## What you get
- Every pool gets a unique username like Instagram (for example `@amupool`), chosen in onboarding/settings, with live "available / taken" check. Existing pools get one created automatically from their current slug.
- Each pool has its own public website at `pool.zdb.af/@amupool` (plus sub-pages like `/@amupool/about`, `/@amupool/pricing`, `/@amupool/contact`).
- The website automatically uses the pool's logo and brand color, with light/dark-safe colors generated from it.
- A separate **Website** dashboard for the pool admin (`/app/website`) to build pages with drag-and-drop sections, edit text and photos, preview on desktop/mobile, save drafts and publish.
- Super admin can view, unpublish, or reset any pool website.

## Ready-made sections (40+)
- Headers & menus: 4 navbar styles, announcement bar
- Hero: centered, split image, video background, wave/aquatic, slider
- About: story, mission, team, stats counters, timeline
- Services: feature grids, class cards, swim levels, facilities
- Pricing: live packages pulled from the pool's real packages, comparison table, entry fees
- Schedule: live session times, opening hours, gender-specific hours
- Media: gallery grid, masonry, before/after, video embed
- Social proof: testimonials, reviews slider, partner logos
- Conversion: call-to-action banners, "sign up as member" (links to existing customer signup), WhatsApp/phone buttons, newsletter
- Info: FAQ accordion, contact form, map, address card, social links
- Footers: 3 styles
Each section has style variants and editable fields; all localized EN/FA/PS with RTL support.

## Page management
- Default pages created on first open: Home, About, Pricing, Contact (editable, add/remove/reorder pages, hide from menu).
- Per-page SEO title/description and share image.
- Contact-form messages land in the pool dashboard.

## Technical details
- DB: `tenants.username` (unique, lowercase, 3-30 chars, reserved-word list), `tenant_sites` (theme, published flag, nav), `tenant_site_pages` (slug, sort, draft jsonb blocks, published jsonb blocks, SEO), `tenant_site_messages` (contact form). RLS: tenant admins manage own; public read only via security-definer RPC `get_public_site(username, page)` returning an explicit safe projection (no internal fields), consistent with existing public-branding rule.
- Storage: new `tenant-site-media` bucket, tenant-scoped writes.
- Frontend: block registry (`src/features/site/blocks/*`) with schema-driven editor forms (zod), shared renderer for preview and public pages, `@dnd-kit` for reordering, theme derived from `brand_color` into CSS variables scoped to the site.
- Routes: `/:handle` (where handle starts with `@`) + `/:handle/:page`; `/app/website` editor gated to admin role; plan feature flag `website` (Free: 1 page, Pro: unlimited) enforced by DB trigger.
- Contact form rate-limited via an Edge Function.
- Tests: username validation/uniqueness, public RPC hides drafts/unpublished sites, plan page limit.
