# Pool websites: more sections, stronger calls to action, social links, three languages

## What you get

### 1. Visitor language switcher (EN / FA / PS)
- Each pool site gets a language menu in its top bar. Choosing Dari or Pashto turns the whole page right-to-left.
- In the website editor, every text field has English / دری / پښتو tabs, so owners can write each section in all three languages. If a translation is missing, the site falls back to the main language.
- New sections start with ready-made text in all three languages.
- Site settings: main language and which languages are switched on.
- The site's built-in labels (buttons, form labels, "no packages", dates) follow the visitor's language.

### 2. Site-wide social links
- One place in Website settings for Instagram, Facebook, TikTok, YouTube, Telegram, WhatsApp, X and website/email links.
- They show up automatically in navigation, footers, contact sections and a new "Follow us" bar. Owners don't re-enter them in every section.
- An optional floating WhatsApp / call button on every page.

### 3. More calls to action
New sections:
- Sticky bottom action bar for mobile (Call, WhatsApp, Join).
- Countdown offer banner (offer ends on a date).
- Free trial / booking card with a quick request form.
- Package highlight ("Most popular") with a join button.
- Exit/thank-you style "Visit us today" with directions and call.
- Gift card / family offer promo.
- App/member portal invite (sign up or log in).

### 4. More content sections
- Social feed grid (links to posts) and a social proof row (followers, ratings).
- Rules & safety (pool rules list with icons).
- Coaches spotlight with social links per coach.
- Before/after progress story, events/news cards, partners/sponsors.
- Location + hours combo card, comparison table (single vs monthly vs family).
- Ratings summary (stars + count).

### 5. Polish
- Each new section has a few style variants and follows the pool's brand colour and logo, in light and dark.
- The editor gains a "Conversion" filter and a "Recommended layout" button that adds a high-converting page in one click.

## Technical details
- Block props gain optional localized values: a text field may be `string` or `{ en, fa, ps }`. A `tr(value, lang, fallback)` helper resolves them, so existing sites keep working unchanged.
- Site settings (`tenant_sites` settings JSON) store `default_lang`, `languages[]` and `socials{}`. Read and write stay through the existing `public-site` Edge Function and CMS. Visitors get no new direct database access.
- The `?lang=` query and a saved choice set the language. The `dir` is applied to the site root only.
- Block defaults move to a localized defaults map (EN/FA/PS), and public labels go into `siteTranslations`.
- `FieldEditor` adds language tabs for text/textarea fields.
- Tests: translation fallback, social link URL normalisation (e.g. `@handle` to a full Instagram URL, WhatsApp number to a `wa.me` link).
