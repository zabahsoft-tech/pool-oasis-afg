## Goal

Remove the global HTML top progress bar (`TopProgress` / `nprogress`) and rely on **skeleton placeholders** inside each page/section while data is loading. This gives a calmer, modern "content-shaped" loading feel instead of a browser-style bar.

## Changes

### 1. Remove the global top progress loader
- Delete `src/components/TopProgress.tsx`.
- Remove its import + `<TopProgress />` usage from `src/App.tsx`.
- Remove the NProgress styles block from `src/styles.css`.
- Drop the `nprogress` dependency from `package.json`.
- Keep route-level `<Suspense>` working with a lightweight skeleton fallback (full-page skeleton) instead of a spinner.

### 2. Add reusable skeleton building blocks
New file `src/components/skeletons/Skeletons.tsx` exporting small composable pieces built on the existing shadcn `Skeleton`:
- `PageSkeleton` — header + a few content blocks (used as Suspense fallback).
- `TableSkeleton({ rows, cols })` — skeleton rows for data tables / lists.
- `CardGridSkeleton({ count })` — grid of card placeholders (dashboards, product/package grids).
- `StatsSkeleton` — KPI tiles row.
- `FormSkeleton` — labeled input rows (drawers/dialogs).
- `ListSkeleton` — avatar + two-line rows (customers, sessions).

All use `bg-muted` via the existing `Skeleton` component so they inherit branding-aware colors.

### 3. Wire skeletons into pages with loading state
For each page already exposing `isLoading` / `isPending` from React Query (Customers, Products, Packages, Sessions, Visits, Wallet, Keys, Memberships, POS, Lockers, Announcements, CustomerBook, admin/Branding, and the listed admin/components tabs), replace any current "Loading…" text or empty state-while-loading with the most appropriate skeleton:
- Tables/lists → `TableSkeleton` or `ListSkeleton`.
- Card grids → `CardGridSkeleton`.
- Dashboards with KPIs → `StatsSkeleton` + `CardGridSkeleton`.
- Drawers/dialog forms → `FormSkeleton`.

No business logic changes — purely swapping the loading branch's JSX.

### 4. Suspense fallback
Update the top-level `<Suspense fallback=…>` in `src/App.tsx` to render `<PageSkeleton />` instead of the current fallback, so lazy route transitions feel consistent with in-page loading.

## Out of scope
- No backend, query, or routing logic changes.
- No new dependencies (uses existing `@/components/ui/skeleton`).
- Branding, i18n, and scrollbar styling untouched.
