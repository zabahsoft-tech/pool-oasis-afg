# PWA + Fast Browser Cache

Goal: make AquaPool installable to the home screen (looks/feels like an app) and cache server data in the browser so every screen opens instantly from last‑seen data while fresh data loads in the background. No offline mode and no queued writes — internet is still required for actions.

## What changes for the user

- **Install button**: on phones, the browser will offer "Add to Home Screen". On desktop Chrome/Edge, an install icon appears in the address bar. Launching from the icon opens the app in its own window without browser chrome.
- **Custom app icon & splash** with the AquaPool brand color.
- **Instant navigation**: switching between Dashboard, Visits, POS, Customers, etc. shows the previous data immediately (no spinner) and silently refreshes in the background.
- **Cold start is fast**: after closing and reopening the app, lists, settings, products, packages, customers re-appear instantly from the last visit (up to 24 hours old) while a background fetch refreshes them.
- Sensitive flows (auth, payments, receipts) always re-fetch fresh — no stale risk.

## Out of scope (per your choice)

- No offline mode (app needs internet to load the first time and to perform actions).
- No queued POS sales / check-ins while offline.
- No background push (separate feature).

## Implementation

### 1. Manifest-only installability

- New `public/manifest.webmanifest` with `name`, `short_name: "AquaPool"`, `theme_color` (matches primary), `background_color`, `display: "standalone"`, `start_url: "/dashboard"`, `scope: "/"`, `lang: "fa-AF"`, `dir: "rtl"`, and icon entries (192, 512, plus a maskable 512).
- New icons under `public/`: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180), generated from the existing brand.
- `index.html` head additions: `<link rel="manifest">`, `<meta name="theme-color">`, `<link rel="apple-touch-icon">`, `<meta name="apple-mobile-web-app-capable" content="yes">`, `<meta name="apple-mobile-web-app-title" content="AquaPool">`.
- No service worker, no `vite-plugin-pwa`, no registration code (per PWA skill: manifest-only for "install on phone").

### 2. React Query persistence (the "browser storage" speed layer)

- Add deps: `@tanstack/react-query-persist-client`, `@tanstack/query-sync-storage-persister`, `idb-keyval` (small IndexedDB wrapper — faster and bigger than localStorage, survives quota pressure better).
- Wrap a tiny async-storage persister around `idb-keyval` (get/set/remove) and pass it to `persistQueryClient`.
- Tune `QueryClient` defaults: `staleTime: 60_000`, `gcTime: 24 * 60 * 60 * 1000` so cached entries are eligible for restoration for 24 h. `maxAge` on the persister also set to 24 h.
- `buster` = build version / app version string, so a new deploy invalidates the cache automatically (prevents schema-shape mismatches after updates).
- **Per-tenant + per-user isolation**: persister key is namespaced `aquapool:rq:{userId}:{tenantId}`. On `auth state change` / sign-out the persister is cleared and replaced — no leaking another user's data on shared cashier devices.
- **Dehydrate filter** so we don't persist anything risky:
  - exclude queries with keys containing `auth`, `session`, `impersonation`, `support-messages`, `push`, `wallet`, `receipt`, `shift-sales`
  - skip queries with errors and queries with no data
- The persisted cache is hydrated on app mount → first paint of any page already has previous data; React Query then refetches in the background (`refetchOnMount: "always"` for safety).

### 3. Light UX polish enabled by the cache

- Replace remaining "spinner-only" empty states on Dashboard/Customers/POS/Visits with a `previousData ?? cached` render path (no UI redesign — just show whatever Query gives us first).
- Mark a few hot lists (`pos-products`, `pos-packages`, `customers-light`, `entry-fees`, `settings`) with `staleTime: 5 * 60_000` since they rarely change inside a shift.

### 4. Build-time

- `vite.config.ts`: inject `__APP_VERSION__` from `package.json` version + commit short hash (fallback `Date.now()` in dev) → used as persister `buster`.

## Files touched

- new: `public/manifest.webmanifest`, `public/icon-192.png`, `public/icon-512.png`, `public/icon-maskable-512.png`, `public/apple-touch-icon.png`
- new: `src/lib/queryPersister.ts` (IndexedDB persister + dehydrate filter + namespaced keys + clear-on-signout helper)
- edit: `index.html` (head tags)
- edit: `src/main.tsx` or `src/App.tsx` (wrap `QueryClientProvider` with `PersistQueryClientProvider`, listen to auth changes to swap/clear persister)
- edit: `src/App.tsx` `QueryClient` defaults (`gcTime`, `staleTime`, `refetchOnMount`)
- edit: `vite.config.ts` (inject app version constant)

## Notes / caveats to flag after build

- Installed apps cache `start_url`, `id`, `scope`, `display` at install time — future changes to those fields may need a reinstall.
- Cache lives in IndexedDB; "Clear site data" in the browser wipes it (expected).
- Cache busts automatically on every new deploy via the version `buster`, so users won't get stuck on stale shapes after we ship updates.
