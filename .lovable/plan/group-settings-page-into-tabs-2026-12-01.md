# Group Settings page into tabs

The Settings page (`/app/settings`) is currently one long column of cards. Reorganize it into tabs, keeping all existing fields and the Save behavior unchanged.

## Tabs
- **Branding** — Branding & receipt logo/colors
- **Contact** — Contact information
- **Receipts** — Receipt text & format
- **Customers** — Customer signup + Reminders
- **General** — Language + Profile
- **More** — link cards to Notifications settings (`/app/settings/notifications`) and Documents kit (`/app/settings/documents`)

## Behavior
- Active tab synced to URL (`?tab=contact`) so it can be linked and survives refresh.
- Horizontal scrollable tab bar on mobile, RTL-aware for Dari/Pashto.
- One shared Save button stays visible in a sticky header across tabs.
- Tab labels localized in EN/FA/PS.

## Technical
- Use shadcn `Tabs` in `src/pages/Settings.tsx`; move existing Card blocks into `TabsContent` without changing state or save logic.
- Add `settings.tabs.*` keys to the three locale files.
