## Goal

Replace the bare 404 page, add a global error boundary, a network/chunk-load error screen, and an auto-retry mechanism for transient failures — all fully localized (en/fa/ps) with RTL support.

## Changes

### 1. New `src/components/errors/ErrorScreen.tsx`
Reusable, branded error view used by every error surface.
- Props: `variant` (`"404" | "500" | "offline" | "chunk" | "generic"`), `title?`, `description?`, `error?`, `onRetry?`, `autoRetry?`.
- Layout: large icon (lucide: `Compass` / `AlertTriangle` / `WifiOff` / `RefreshCw`), localized title + description, primary "Try again" and secondary "Go home" / "Go back" buttons.
- Shows a small countdown ("Retrying in Ns…") and a manual "Retry now" link when `autoRetry` is on.
- Collapsible "Technical details" with `error.message` (dev only via `import.meta.env.DEV`).
- Uses semantic tokens only (no hardcoded colors), respects `dir="rtl"` from i18n.

### 2. New `src/components/errors/RootErrorBoundary.tsx`
Class component wrapping the app inside `BrowserRouter`.
- Catches render errors → renders `<ErrorScreen variant="500" />`.
- Detects chunk-load failures (`/Loading chunk|Failed to fetch dynamically imported module|ChunkLoadError/`) → renders `variant="chunk"` and auto-reloads once after 3s (guarded by `sessionStorage` key to avoid reload loops).
- "Try again" resets boundary state.

### 3. New `src/components/errors/OfflineBanner.tsx` (lightweight)
Listens to `window.online/offline`. When offline, shows a slim top banner ("You're offline — retrying…"). When back online, invalidates React Query cache so queries refetch.

### 4. Auto-retry mechanism
- `src/lib/queryRetry.ts`: shared `retry` function for React Query — retry up to 3× with exponential backoff (500ms, 1.5s, 4s) on network/5xx errors; do **not** retry on 4xx (except 408/429). Skip retry when `navigator.onLine === false` and resume on `online` event.
- Wire into `queryClient` defaults in `src/App.tsx` (replace `retry: 1`).
- `src/lib/fetchWithRetry.ts`: small wrapper for direct fetch/edge-function calls used in non-Query code paths (optional, only where already failing).

### 5. Rewrite `src/pages/NotFound.tsx`
Use `<ErrorScreen variant="404" />`. Logs the bad path once via `console.warn`.

### 6. Wire into `src/App.tsx`
- Wrap `<AppShell>` tree (and customer tree) with `<RootErrorBoundary>`.
- Mount `<OfflineBanner />` near `<Toaster />`.
- Add a catch-all route `errorElement`-style fallback already covered by `*` → `NotFound`; add `/error` route rendering `<ErrorScreen variant="generic" />` for redirects.

### 7. Localization
Add an `errors` namespace to `src/i18n/locales/{en,fa,ps}.json`:
```
errors: {
  notFound: { title, description, goHome, goBack },
  serverError: { title, description, retry, details },
  offline: { title, description, banner },
  chunk: { title, description, reloading },
  generic: { title, description },
  retryingIn: "Retrying in {{seconds}}s…",
  retryNow: "Retry now",
  technicalDetails: "Technical details"
}
```
Translations provided for English, Dari (fa), and Pashto (ps).

## Technical notes

- Error boundary must live **inside** `BrowserRouter` so "Go home" `<Link>` works.
- Chunk-error auto-reload uses `sessionStorage.setItem("chunk-reload-attempt", "1")`, cleared on next successful mount.
- React Query retry function signature: `(failureCount, error) => boolean` plus `retryDelay: attempt => Math.min(4000, 500 * 3 ** attempt)`.
- No backend or schema changes.

## Files

**New**
- `src/components/errors/ErrorScreen.tsx`
- `src/components/errors/RootErrorBoundary.tsx`
- `src/components/errors/OfflineBanner.tsx`
- `src/lib/queryRetry.ts`

**Edited**
- `src/App.tsx` (wrap with boundary, mount banner, use shared retry config, add `/error` route)
- `src/pages/NotFound.tsx`
- `src/i18n/locales/en.json`, `fa.json`, `ps.json`
