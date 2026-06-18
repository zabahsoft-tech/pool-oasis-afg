## Goal
Translate all hardcoded English strings in the admin Landing Page CMS editor (`src/pages/admin/LandingEditor.tsx`) into English, Farsi, and Pashto, using the existing `react-i18next` setup.

## Scope
Only translates editor chrome (labels, buttons, placeholders, toasts, confirm dialog). User-entered content (hero text, features, etc.) remains localized through `LocalizedField` as today. Frontend-only change.

## Changes

### 1. `src/i18n/locales/en.json`, `fa.json`, `ps.json`
Add a new `landingEditor` namespace with keys for:
- Header: `title` ("Landing Page CMS"), `description`, `previewDraft`, `revert`, `saveDraft`, `publish`
- Toasts/dialogs: `draftSaved`, `published`, `reverted`, `confirmRevert`
- Section titles: `hero`, `features`, `pricing`, `testimonials`, `logos` ("Partner logos"), `faq`, `footer`
- Common field labels: `eyebrow`, `title`, `subtitle`, `heroImage`, `primaryCta`, `secondaryCta`, `label`, `link`, `icon`, `description`, `sectionTitle`, `sectionSubtitle`, `quote`, `author`, `avatar`, `role`, `altText`, `question`, `answer`, `tagline`, `email`, `phone`, `whatsapp`, `mapUrl`, `address`, `businessHours`, `linkColumns`, `columnTitle`, `url`, `socialLinks`, `platform`, `copyright`
- Pricing helpers: `visiblePlansHelp`, `highlightedPlan`, `none`
- Buttons: `addFeature`, `addTestimonial`, `addLogo`, `addQuestion`, `addLink`, `addColumn`, `addSocial`
- Placeholders: `platformPlaceholder` ("e.g. Twitter"), `urlPlaceholder`, `phonePlaceholder`, `emailPlaceholder`, `mapUrlPlaceholder`

### 2. `src/pages/admin/LandingEditor.tsx`
- Import `useTranslation` from `react-i18next`.
- Replace every hardcoded English string (labels, placeholders, button text, `toast.success/error` messages, `confirm()` text, section CardTitles) with `t('landingEditor.<key>')`.
- No structural/logic changes.

## Out of scope
- The `LocalizedField` and `ImagePicker` components (already handle their own UI; if they contain English strings, they'll be addressed separately).
- Schema, defaults, or rendering of the public landing page.
