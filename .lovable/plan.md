## Landing page CMS

Rebuild the landing page so super admins can edit every section from `/admin`, with multilingual (EN/FA/PS) content and a draft → preview → publish workflow.

### What the visitor sees

A redesigned landing page rendered from CMS content:

1. **Hero** — eyebrow, title, subtitle, hero image, primary CTA, secondary CTA.
2. **Feature grid** — list of features, each with icon name (lucide), title, description.
3. **Pricing** — pulls live rows from existing `plans` table; CMS controls section title/subtitle, plan ordering, which plans are visible, and which is highlighted.
4. **Testimonials** — list of quote / author / role / avatar.
5. **Logos** — list of partner logos (image + alt).
6. **FAQ** — accordion of question/answer pairs.
7. **Footer** — tagline, link columns (label + url), contact email/phone/address, social links.

The page falls back to sensible defaults if no CMS content has been published yet, so the site never goes blank.

### Editor (super admin only)

New `/admin/landing` tab inside the existing super-admin shell with one card per section. Each text field is a **language tabset** (EN / FA / PS) so super admin types one version per language. List sections (features, testimonials, logos, FAQ, footer links) use add / remove / reorder controls.

Images (hero illustration, testimonial avatars, partner logos) upload to a new public `landing-media` storage bucket.

A persistent top bar shows: **Save draft**, **Preview draft** (opens `/?preview=draft` in a new tab — only super admin can see drafts), **Publish**, and a **revert to last published** button. The live site always renders the *published* version; the preview route renders the *draft* version.

### Data model

One new table `public.landing_content`:

| field | purpose |
| --- | --- |
| `id` | always `1` (single-row table) |
| `draft` | full JSON of all sections in EN/FA/PS shape |
| `published` | last published JSON snapshot |
| `published_at`, `published_by` | audit |
| `updated_at` | last draft save |

Plus the new `landing-media` storage bucket for images.

```text
landing_content.draft / .published
└── { hero, features[], pricing, testimonials[], logos[], faq[], footer }
    └── text fields shaped { en: "...", fa: "...", ps: "..." }
```

### Access rules

- Anyone (anon + authenticated) can `SELECT` the `published` column only — implemented through an RPC `get_landing_published()` so RLS stays tight.
- Super admins can `SELECT` everything (including `draft`) and `UPDATE` the row via RPCs `save_landing_draft(jsonb)` and `publish_landing()`.
- `landing-media` bucket: public read, super-admin-only write/delete.

### Frontend pieces

- `src/pages/Landing.tsx` — rewritten to fetch CMS content (`published`, or `draft` when `?preview=draft` and viewer is super admin), pick the current i18n language for each text field, and render all sections.
- `src/components/landing/*` — `Hero`, `FeatureGrid`, `Pricing`, `Testimonials`, `LogoCloud`, `FAQ`, `Footer`.
- `src/pages/admin/LandingEditor.tsx` — the CMS editor with one card per section, language tabs per field, list editors, image uploaders, and the draft/publish bar.
- `src/lib/landing/defaults.ts` — default content used as fallback and as the seed for the first draft.
- Add `/admin/landing` route to `App.tsx` and a sidebar entry for super admins.

### Out of scope

- Drag-and-drop block builder (chose per-section forms).
- Per-tenant landing pages (super admin only manages the platform landing).
- Versioned history beyond `draft` + last `published`.

### Technical notes

- Image uploads go to `landing-media/<section>/<uuid>.<ext>` and the stored value is the public URL.
- Icons in the feature grid are picked from a curated lucide-react allowlist (dropdown), so the editor doesn't need a free-text icon field.
- Pricing section reuses the live `plans` table; CMS only stores visible plan IDs in order + highlighted plan ID, so price/feature edits still happen in the existing Plans tab.
- A small `getText(field, lang)` helper picks the right language with EN fallback.
