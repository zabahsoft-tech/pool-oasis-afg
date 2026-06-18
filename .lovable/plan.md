## Goal
Give super admins a single **Branding** page that controls the system-wide identity (name, logo, favicon, brand color, social/OG image) and have every part of the app — sidebar, headers, footer, auth screens, page titles, browser tab — render that brand instead of the hardcoded "AquaPool".

## Scope
Cross-cutting: backend schema + RPC, a new admin page, a `useBranding()` hook, and replacements in chrome components. Public landing page CMS keeps its own copy fields (already editable in Landing Editor) — branding is the global app identity.

## Changes

### 1. Database (migration)
Extend `public.platform_settings` (the existing single-row table) with brand columns:
- `brand_name text` (e.g. "AquaPool")
- `brand_short_name text` (sidebar/tab — short)
- `logo_url text` (header/sidebar logo)
- `logo_dark_url text` (optional dark-mode variant)
- `favicon_url text`
- `og_image_url text` (social share preview)
- `primary_color text` (hex like `#0ea5e9`, applied via CSS var override)
- `support_email text`, `support_phone text`

Add RPC `public.set_branding(...)` — `SECURITY DEFINER`, callable only by users with `has_role(auth.uid(), 'super_admin')`. Read access stays via the existing public-read policy.

### 2. Storage
Reuse the existing `landing` bucket (already public, already used by Landing CMS `ImagePicker`) for brand image uploads — no new bucket needed.

### 3. `src/lib/branding/useBranding.ts` (new)
React Query hook that fetches `platform_settings` once and exposes:
```ts
{ name, shortName, logoUrl, logoDarkUrl, faviconUrl, ogImageUrl, primaryColor, supportEmail, supportPhone }
```
Falls back to `"AquaPool"` and current defaults when fields are null.

### 4. `src/components/BrandingProvider.tsx` (new)
Mounted high in `App.tsx`. Side-effects:
- Sets `document.title` suffix and `<link rel="icon">` from `faviconUrl`.
- If `primaryColor` set, derives HSL and writes `--primary` CSS variable to `:root` at runtime.
- Provides brand context for components that don't want to call the hook directly.

### 5. New page: `src/pages/admin/Branding.tsx`
Form with sections:
- **Identity**: brand name, short name, support email/phone
- **Logo & favicon**: `ImagePicker` for logo, dark logo, favicon, OG image
- **Color**: color input bound to `primary_color`, live preview swatch
- Sticky header with Save button calling `set_branding` RPC.

Route registered in `App.tsx` at `/admin/branding` (super-admin-only via existing `ProtectedRoute`).

### 6. Link from Super Admin home
Add a "Branding" card/link on `SuperAdmin` page alongside Landing CMS and Support Inbox.

### 7. Brand-aware replacements (no logic changes)
Replace hardcoded `"AquaPool"` / `t("app.name")` with `useBranding().name` (or `shortName`) and swap the `<Waves>` icon for `<img src={logoUrl}/>` when set in:
- `src/components/AppShell.tsx`
- `src/components/AppSidebar.tsx`
- `src/components/CustomerShell.tsx`
- `src/components/landing/Footer.tsx`
- `src/pages/Landing.tsx` (header), `Auth.tsx`, `ForgotPassword.tsx`, `ResetPassword.tsx`, `SignupPool.tsx`, `CustomerSignup.tsx`, `PendingApproval.tsx`
- `src/components/maintenance/MaintenanceScreen.tsx`, `src/components/admin/MaintenanceCard.tsx` (placeholder fallback uses brand name)

SEO `<SEO title=...>` calls keep their page-specific titles but interpolate `{brandName}` from the hook.

### 8. i18n
Add `superAdmin.branding.*` keys (title, subtitle, identity, brandName, shortName, logo, darkLogo, favicon, ogImage, primaryColor, supportEmail, supportPhone, saved, etc.) in en/fa/ps.

## Technical notes
- `primary_color` → HSL conversion done client-side in `BrandingProvider`; we set the same CSS var Tailwind already reads (`--primary`), so all `bg-primary`/`text-primary` adapt automatically without rebuilds.
- Branding loads from the public-read row; unauthenticated landing/auth pages still see it.
- Only the super admin RPC mutates; RLS unchanged (read remains public).

## Out of scope
- Multi-tenant per-pool branding (this is platform-level).
- Email-template branding.
- Theme palette beyond primary color.
