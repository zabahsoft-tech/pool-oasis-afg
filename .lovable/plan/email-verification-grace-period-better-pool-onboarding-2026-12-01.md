# Email verification grace period + better pool onboarding

## 1. Use the app for 3 days before verifying email
- New users can sign in and use the app right away, without clicking the email link first.
- A banner at the top of the app shows "Verify your email — X days left" with a **Resend email** button.
- After 3 days without verifying, the app shows a "Please verify your email" screen (resend button, change email, sign out) instead of the pages. Verifying unlocks everything at once.
- Super admins and users created by a super admin are not blocked.
- Fully translated (English, Dari, Pashto).

**Your step:** in Supabase, Authentication → Providers → Email, turn **off** "Confirm email". Otherwise Supabase itself blocks sign-in until the link is clicked, and the 3 days can't start.

## 2. Better onboarding for new pools
- **Sign-up page:** split into 2 short steps (Your pool → Your account), password strength hint, show/hide password, Google sign-in option, clear errors.
- **Welcome setup wizard** after first sign-in (can be skipped and reopened):
  1. Pool details: logo, city, phone, currency
  2. Opening hours and first package (e.g. single entry / monthly)
  3. Invite staff (optional)
  4. Connect Telegram alerts (optional)
  5. Done — go to dashboard
- **Getting started checklist** card on the dashboard with progress (verify email, add logo, create package, add first customer, make first sale), hides when finished.

## Technical details
- `useEmailGrace` hook: reads `user.email_confirmed_at` and `user.created_at`; deadline = created_at + 3 days. Gate component wraps staff/customer shells; `supabase.auth.resend({ type: 'signup' })` for resend.
- Server-side enforcement: `is_email_verified_or_in_grace()` SQL function (checks `auth.users`), used in a restrictive RLS check on tenant-scoped write paths so the block isn't only in the browser.
- Add `onboarding_completed_at` + `onboarding_step` to `tenants` (migration); wizard at `/app/onboarding`, redirect there when null.
- Checklist computed from existing tables (packages, customers, sales, tenant logo).
- Tests: grace logic (day 0, 2.9, 3.1, verified) in a unit test.
