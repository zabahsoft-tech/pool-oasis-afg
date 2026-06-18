## Goal

Stop blocking pages behind a full-page loader. Render the page chrome (header, tabs, action buttons) immediately and only show skeletons in the **sections that actually depend on the pending data**.

## Files & changes

1. **`src/pages/admin/Branding.tsx`** — remove the `if (isLoading) return <FormSkeleton />` early-return. Render the page shell (sticky header with title + Save button) always; in the body, when `isLoading` is true, render `<FormSkeleton rows={6} />` in place of the identity card and a small skeleton block for the logo/preview card. Disable the Save button while loading.

2. **`src/pages/admin/LandingEditor.tsx`** — remove the `if (!content) return <Loader2 …/>` early-return. Render the header and tabs immediately; show inline skeletons inside the editor body until `content` is ready. Disable Save/Publish buttons while `!content`.

3. **`src/components/profile/ProfileForm.tsx`** — replace `if (loading) return <div>Loading…</div>` with the form rendered and a `<FormSkeleton rows={4} />` inline where the fields go (or skeleton inputs), so the surrounding page doesn't collapse.

4. **`src/components/profile/CustomerProfileForm.tsx`** — same treatment as `ProfileForm`.

5. **`src/components/FeatureGate.tsx`** — keep the inline `<Skeleton />` (already inline, not a page block). No change.

No skeleton component changes; reuse `FormSkeleton`, `ListSkeleton`, and `Skeleton` from `src/components/skeletons/Skeletons.tsx` and `src/components/ui/skeleton`.

## Out of scope
- No changes to query logic, routing, or business logic.
- No new skeleton variants.
- Other pages that already render inline skeletons (Customers, Products, Packages, Memberships) are unchanged.
