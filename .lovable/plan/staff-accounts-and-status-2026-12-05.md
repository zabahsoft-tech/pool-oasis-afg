# Staff accounts and status

- Add an **Add staff** form to the Staff page for pool owners, with name, email, phone, role, and a strong generated-password option.
- Let pool owners use the existing secure account service for their own pool only; keep super-admin management unchanged.
- Make **Active / Inactive** a real account control: inactive staff cannot sign in, and reactivating restores access.
- Protect against self-suspension, self-removal, and removing, demoting, or deactivating the last active pool owner.
- Use the same account service for staff removal and password resets, with clear pending states and English, Dari, and Pashto messages.
- Add focused tests for account-status and last-owner rules, then verify the staff flow and application build.

## Technical notes

- Extend `admin-users` authorization to tenant admins of the requested tenant and use Supabase's account ban control together with `profiles.active`.
- Reuse the existing localized add-user dialog rather than creating a second staff-creation implementation.
- Harden the existing staff-status database functions with the same self and last-owner safeguards.
