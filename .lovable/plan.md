# Consistent Wave Z branding and improved footer

## Goal
Use your latest Wave Z pool-platform logo throughout the platform and loading screens. Improve the footer and add ZSoft’s logo beside **Developed by zsoft.af**, linked to https://zsoft.af.

## Confirmed scope
- The existing Wave Z artwork is available in the project.
- The platform logo and loading screen currently render branding separately; their fallback displays differ.
- Several account-entry screens still use a generic wave symbol.
- The marketing footer already includes contact details, social links, navigation columns and copyright.
- The supplied https://zsoft.af/logo address resolves to a PNG image.
- Individual pools’ logos remain unchanged. ZSoft’s logo is used only for developer attribution.

## Implementation
1. Make Wave Z the consistent initial and fallback platform logo, so the old placeholder cannot flash while branding loads. Keep the platform’s existing branding controls working.
2. Reuse the same platform-logo presentation in the marketing header, account-entry screens, super-admin navigation and branded loading screen. Preserve the existing loading animation, respect reduced-motion preferences and show the artwork without cropping or distortion.
3. Check browser-tab and installed-app icons against Wave Z; correct only inconsistent artwork or references. Do not alter installation or offline behavior.
4. Refine the marketing footer with clearer section spacing, better link grouping, a balanced copyright row and comfortable mobile layout. Retain existing contact information, social links and editable footer content.
5. Add a reusable developer credit using the actual ZSoft logo and the linked text “Developed by zsoft.af.” Include it in the marketing footer and compact signed-in admin, staff and customer footer areas. Keep it clear of the mobile navigation. Do not change individual pool website content or receipt templates.
6. Localize footer headings and the developer-credit label in English, Dari and Pashto; retain zsoft.af as the brand/link text and preserve right-to-left layout.

## Technical details
- Consolidate platform-logo rendering around the existing branding hook and shared logo component; provide the existing Wave Z asset immediately and handle image errors safely.
- Preserve tenant-logo components and tenant-specific branding.
- Download the provided ZSoft PNG during implementation and store it through the project’s asset workflow; do not generate or redraw either logo.
- Reuse a shared developer-credit component in the existing marketing footer and application shells.
- Keep the change focused on visual presentation. No financial rules, permissions, database migrations, resets or deletions.

## Verification
- Check the marketing pages and account-entry screens on desktop and mobile in English and Dari, with a Pashto wording check.
- Exercise the loading state and failed-image fallback; confirm Wave Z appears immediately without a generic placeholder flash.
- Verify logos retain their aspect ratios, the footer has no horizontal overflow, the developer link opens https://zsoft.af, and keyboard focus remains visible.
- Check signed-in shells with controlled test responses where real account access is unavailable, and explicitly distinguish those checks from real-account verification.
- Read the final build check and run any existing tests affected by the shared branding changes.
