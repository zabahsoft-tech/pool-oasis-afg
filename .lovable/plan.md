## Goal
Give the public landing page a cohesive aquatic visual identity using inline SVG decorations (waves, bubbles, ripples, water droplets, pool-tile patterns) — no new dependencies, no behavioral changes.

## Approach
Add a small library of reusable aquatic SVG components and weave them into the existing landing sections (`Hero`, `FeatureGrid`, `Pricing`, `Testimonials`, `FAQ`, `Footer`) as decorative backgrounds and dividers. All visuals use design-system tokens (primary/accent/muted) so they respect light/dark themes — no hardcoded hex colors.

## Changes

### 1. New: `src/components/landing/aquatic/`
- `WaveDivider.tsx` — layered SVG wave for top/bottom section dividers, configurable flip + color stops via tokens.
- `BubbleField.tsx` — softly-floating bubble circles (CSS keyframes `@keyframes float`) as an absolute-positioned background layer.
- `Ripple.tsx` — concentric circles with subtle pulse for accent spots.
- `PoolTilePattern.tsx` — SVG `<pattern>` of diamond/tile mosaic for low-opacity backgrounds.
- `WaterDrop.tsx` — droplet shape for small decorative accents.

### 2. `src/index.css`
Add keyframes used by the aquatic components:
- `@keyframes float-bubble` (translateY + slight x-drift, opacity pulse)
- `@keyframes ripple-pulse` (scale + fade)
- `@keyframes wave-shift` (subtle horizontal drift for layered waves)
Plus utility classes `.animate-float-bubble`, `.animate-ripple`, `.animate-wave-shift`.

### 3. `src/components/landing/Hero.tsx`
- Wrap in `relative overflow-hidden`.
- Background layer: gradient using `--primary` → `--accent` tokens + `PoolTilePattern` at ~5% opacity + `BubbleField` floating behind text.
- Add `WaveDivider` at the bottom transitioning into the next section's background.

### 4. `src/components/landing/FeatureGrid.tsx`
- Add `WaveDivider` (flipped) at top.
- Decorate each feature card with a small `Ripple` or `WaterDrop` accent behind the icon.
- Subtle radial gradient background using tokens.

### 5. `src/components/landing/Pricing.tsx`
- Add aquatic bubble accents on highlighted plan card.
- Section background: faint `PoolTilePattern`.

### 6. `src/components/landing/Testimonials.tsx`
- Replace quote-mark decoration with a stylized water-drop quote.
- Add wave divider at top/bottom.

### 7. `src/components/landing/FAQ.tsx`
- Background bubbles drifting on the side.

### 8. `src/components/landing/Footer.tsx`
- Add `WaveDivider` at the very top of the footer so the section flows from page into footer.

## Out of scope
- Admin CMS schema, defaults, copy.
- Layout/structure changes beyond decoration wrappers.
- New libraries (no Three.js, Lottie, etc. — pure inline SVG + CSS).
- Color palette overhaul (uses existing design tokens).
