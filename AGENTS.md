# Architecture rules
- Public branding must use an explicit visual-field projection, while full platform settings remain super-admin-only, to avoid leaking operational and contact details.
- Private branding storage reads must be tenant-scoped or super-admin-scoped; published landing images continue using existing signed links so public pages do not require storage enumeration.