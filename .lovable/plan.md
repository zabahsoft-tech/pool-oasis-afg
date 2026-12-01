# Help signed-in users who don't belong to any pool

Today, someone who signs in without a pool (for example a new Google sign-in) lands on an empty dashboard. Instead they will see a clear choice screen.

## What users see
A "You're not part of a pool yet" page with two options:

1. **Create my pool** — a short form (pool name, city, phone). It creates the pool, makes them the owner, and opens the setup wizard.
2. **Join an existing pool** — they pick or type the pool name and add an optional note. This sends a request to the super admin. The page then shows "Request sent — waiting for assignment" with a cancel button, and checks again automatically.

There's also a sign-out button. Everything is in English, Dari and Pashto.

## What the super admin sees
- A new **Join requests** list in the super admin area, with a count badge. It shows each person's name, email, the pool they asked for, their note and the date.
- **Assign**: pick a pool and a role (owner, receptionist, shopkeeper). The person gets access right away.
- **Decline**: with an optional reason that the person sees.
- An in-app and Telegram alert when a new request arrives.

## Technical details
- `ProtectedRoute`: when signed in, not a super admin, no roles and no tenant, redirect to `/welcome` (a new protected route outside the shell).
- New table `tenant_join_requests` (user_id, requested_tenant_id nullable, requested_name, note, status pending/approved/declined, decline_reason, reviewed_by/at). GRANTs to authenticated/service_role, RLS: users manage their own pending request, super admins read and update all. One pending request per user (partial unique index).
- RPCs (security definer): `create_own_tenant(name, city, phone)` creates the tenant and a tenant_admin role in one step, only for users with no roles. `approve_join_request(id, tenant_id, role)` and `decline_join_request(id, reason)` are super-admin only.
- Pool search on the join form uses a limited lookup that returns only active pool id and name.
- Trigger notifies super admins through the existing notification dispatch.
- Tests: users who already have a role can't create a second pool, and non-admins can't approve requests.
