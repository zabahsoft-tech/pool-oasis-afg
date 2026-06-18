## Goal

Add a **Users** tab in the super-admin Tenant drawer to manage that tenant's staff accounts: list, create, assign/change role, remove, send password reset email, and set a new password directly.

Scope: staff roles only — `tenant_admin`, `receptionist`, `shopkeeper`. Customer accounts are not touched here.

## Backend

### Edge function `admin-users` (new, super-admin only)

A single function with an `action` field, called from the drawer. Uses `SUPABASE_SERVICE_ROLE_KEY` to reach `auth.admin.*` and respects existing role/RLS via the caller's JWT for the authorization check.

Auth check on every call:
1. Read caller JWT, get user.
2. Confirm `has_role(user.id, 'super_admin')` via the user-scoped client.
3. Reject otherwise.

Actions:

| action | input | behavior |
|---|---|---|
| `list` | `{ tenant_id }` | Returns staff users: `{ user_id, email, full_name, phone, active, role, created_at }`. Built from `user_roles` joined to `profiles` for that tenant where role in staff set, then enriched with `email` via `auth.admin.getUserById` (batched). |
| `create` | `{ tenant_id, email, password, full_name, phone, role }` | `auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name, phone } })`, then insert `user_roles(user_id, tenant_id, role)`. Returns the new row. Tenant `staff_cap` is already enforced by `enforce_staff_cap` trigger. |
| `set_role` | `{ tenant_id, user_id, role }` | Delete existing staff roles for that user in that tenant, insert the new one (single staff role per user per tenant). |
| `remove` | `{ tenant_id, user_id }` | Delete that user's staff role rows in that tenant (auth user kept — they may belong to other tenants). |
| `reset_password_email` | `{ tenant_id, user_id }` | Look up email, call `auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: SITE_URL + '/reset-password' } })`. Email is sent automatically by Supabase Auth. |
| `set_password` | `{ tenant_id, user_id, password }` | `auth.admin.updateUserById(user_id, { password })`. Server-side zod validation (min 8 chars). |

All actions verify the target user actually has a staff role in the given tenant (except `create`) so a super admin can't accidentally touch a user via a tenant they don't belong to.

`SITE_URL` is read from env (fallback to request origin); `reset-password` route already exists in the app.

### No DB migration

`user_roles` and `profiles` already cover what's needed. `enforce_staff_cap` already blocks over-limit creates. No schema changes.

## Frontend

### `src/components/admin/TenantUsersTab.tsx` (new)

- Lists staff with email, full name, role badge, "active" toggle (calls existing `admin_set_staff_active` via the function as super admin is not the tenant admin — alternative: include it as another action in the edge function).
- Row actions: **Change role** (inline `<Select>`), **Send reset email**, **Set password** (dialog with new-password input + show/hide), **Remove** (confirm).
- Header: **Add user** button → dialog with email / password / full name / phone / role.
- Translated strings under `superAdmin.users.*`; existing translation files (`en/fa/ps`) get new keys.
- Uses `supabase.functions.invoke('admin-users', { body: { action, ... } })`.

### Wire into drawer

In `TenantDetailDrawer.tsx`:
- Add a new tab `users` between `plan` and `activity`. `<TabsList>` switches from `grid-cols-5` to `grid-cols-6`.
- Render `<TenantUsersTab tenantId={tenantId!} />` inside the tab.

## Out of scope

- Customer accounts.
- Inviting via magic link / email-only signup (we create with password directly).
- Bulk operations, audit-log UI for these actions (DB triggers already log).
- Editing a user's email (Supabase requires confirmation flow; can be added later).
- Cross-tenant role view.

## Files

- **New**: `supabase/functions/admin-users/index.ts`
- **New**: `src/components/admin/TenantUsersTab.tsx`
- **Edit**: `src/components/admin/TenantDetailDrawer.tsx` (add tab)
- **Edit**: `src/i18n/locales/en.json`, `fa.json`, `ps.json` (new `superAdmin.users.*` keys)
