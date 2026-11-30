# Move to external Supabase
- [x] Inventory six Edge Functions, five private storage buckets, email/password sign-in, and configuration; no scheduled jobs found.
- [ ] Export the current database and download all storage files; requires the user to use the export and storage pages.
- [ ] Restore and test the database in the ready destination before connecting it.
- [ ] Move storage files separately and recreate secrets and email/password sign-in settings.
- [ ] Deploy the six Edge Functions and verify sign-in, data, storage, and notifications.
- [ ] Connect through Settings → General → External Supabase only after verification; keep Lovable Cloud intact until then.

# Selected security fixes
- [x] Protect full platform settings; retain public visual branding.
- [x] Scope tenant-logo reads to the current tenant or super admin.
- [x] Scope landing-media reads to super admins; preserve existing published links.
- [x] Verify access rules and update only the three selected findings.
