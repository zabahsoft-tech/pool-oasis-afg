# Modern App Shell Redesign

Locked design choices:
- **Palette:** Midnight Indigo — deep navy surfaces with electric indigo (#4f46e5) accents
- **Typography:** Outfit (headings) + Figtree (body), Vazirmatn preserved for RTL
- **Layout:** Refined sidebar shell (existing structure, modernized)

## 1. Design tokens (`src/styles.css`)

Rewrite `:root` and `.dark` so the whole app picks up the new palette automatically — no component-by-component repainting:

- Light: near-white background `#fafbfc`, ink foreground `#0a0a1a`, card `#ffffff`, border `oklch(0.93 0.01 270)`, primary `#4f46e5`, secondary surface `#141432`/10%, ring matches primary.
- Dark: background `#0a0a1a`, card `#141432`, border `oklch(1 0 0 / 8%)`, primary `#6366f1` (lighter for contrast), accent `#4f46e5`.
- Sidebar tokens: in light = subtle indigo-tinted off-white; in dark = `#0a0a1a` with `#141432` accent + faint indigo border. Active item uses `linear-gradient` from `#4f46e5` → `#6366f1`.
- Add new tokens: `--gradient-primary: linear-gradient(135deg, #4f46e5, #6366f1)`, `--gradient-surface`, `--shadow-elevated: 0 10px 30px -10px hsl(232 83% 30% / 0.25)`, `--shadow-glow: 0 0 0 1px hsl(232 83% 60% / 0.15), 0 8px 24px -12px hsl(232 83% 50% / 0.35)`.

## 2. Typography

- `bun add @fontsource/outfit @fontsource/figtree` and import the 400/500/600/700 weights in `src/main.tsx`.
- Update `@theme inline` in `styles.css`:
  - `--font-sans: "Figtree", "Vazirmatn", ui-sans-serif, system-ui, sans-serif;`
  - `--font-display: "Outfit", "Vazirmatn", ui-sans-serif, system-ui, sans-serif;`
- Add a `.font-display` utility and a base rule applying it to `h1,h2,h3,h4` with tighter tracking (`letter-spacing: -0.02em`).
- Keep RTL override mapping `html[dir="rtl"]` to Vazirmatn.

## 3. AppShell (`src/components/AppShell.tsx`)

Refine without restructuring routes:

- Replace flat `bg-muted/30` with a layered background: base `bg-background` plus a subtle radial gradient overlay (`bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.08),transparent_60%)]`) for depth.
- Header: switch to sticky, translucent `bg-card/70 backdrop-blur-xl`, thinner border, taller (`h-14`), add an inline page title slot (reads from route via a small `usePageTitle` derived from `useLocation` matching nav items — falls back to tenant name).
- Group header right side actions inside a rounded `bg-muted/50` pill (Help, Notifications, Sign out icons) for visual cohesion.
- Main wrapper: keep `max-w-7xl`, increase top spacing, wrap children in a `motion`-free `animate-fade-in` for soft route transitions.

## 4. AppSidebar (`src/components/AppSidebar.tsx`)

- SidebarHeader: brand block on a subtle `bg-gradient-to-br from-primary/10 to-transparent` card with rounded-xl, brand name in `font-display font-semibold`, role/city in `text-[11px] uppercase tracking-wider text-muted-foreground`.
- Group labels: uppercase, `text-[10px]`, `tracking-[0.14em]`, muted, more vertical breathing room.
- Menu buttons:
  - Default: rounded-lg, `text-sm`, icon in muted color.
  - Hover: `bg-sidebar-accent/60`, icon tints to primary.
  - Active: gradient background (`var(--gradient-primary)`), white text, soft glow (`shadow-glow`), left/right (RTL aware) 2px accent indicator using `before:` pseudo.
- Badges: smaller, `bg-primary text-primary-foreground`, with subtle ring.
- Footer: language switcher + bell sit in a single rounded pill; sign-out becomes outline-style with hover-red.

## 5. Mobile bottom nav (`src/components/MobileBottomNav.tsx`)

- Frosted glass: `bg-card/80 backdrop-blur-xl border-t border-border/60`.
- Active item: gradient pill behind icon + label, soft elevation.
- (Read first to confirm structure; only restyle, don't change items.)

## 6. Utility additions

- In `styles.css`, add `.card-elevated` (rounded-2xl, border, `shadow-elevated`, `bg-card`) and `.surface-glass` (`bg-card/70 backdrop-blur-xl border border-border/60`) as opt-in classes for future cards — no sweeping rewrite of page-level cards in this pass.

## Out of scope

- No changes to page-level content (Admin tables, Dashboard widgets, Docs, Landing). The new tokens will automatically refresh their look; deeper per-page polish can follow in a separate pass.
- No business-logic, route, or auth changes.

## Technical notes

- Tailwind v4 (`@theme inline`) — tokens defined as CSS custom properties; classes like `bg-primary`, `text-primary-foreground`, `bg-sidebar-accent` resolve through the existing mapping.
- Avoid hardcoded color utilities in components; everything routes through semantic tokens.
- Fonts loaded via `@fontsource/*` (no Google CDN, no `index.html` edits).
- RTL preserved: Vazirmatn remains the active family under `html[dir="rtl"]`; Outfit/Figtree only apply to LTR.
