## Live Support Chat — Tenant Admin ↔ Super Admin

A built-in support inbox so each pool's tenant_admin can chat 1:1 with the platform's super admins. Supports images, files, voice messages, realtime updates, browser push notifications, and admin-controlled archiving.

### What you'll see in the app

**Tenant admin (`/app`)**
- New "Support" item in the sidebar with an unread badge.
- One conversation per tenant, pinned to super admin support.
- Composer with: text, image upload, file upload (PDF/doc), and a record-voice button (hold to record, preview, send).
- Realtime incoming messages, typing indicator, read receipts.

**Super admin (`/admin`)**
- New "Support Inbox" page listing every tenant thread, sorted by latest activity, with unread counts and search.
- Open a thread → same composer/features as tenant side.
- Per-thread actions: **Archive**, **Unarchive**, **Clear history** (deletes messages + storage files for that thread). Archived threads hidden by default with a toggle.

**Notifications**
- In-app toast + sidebar badge via Supabase Realtime.
- Browser Web Push: a one-time "Enable notifications" prompt in the chat header. Tenant admins get pushes when super admin replies, and vice-versa, even with the tab closed.

### Technical changes

**Database (migration)**
- `support_threads` — one row per tenant: `tenant_id` (unique), `status` ('open'|'archived'), `last_message_at`, `last_message_preview`, unread counters per side.
- `support_messages` — `thread_id`, `sender_user_id`, `sender_role` ('tenant_admin'|'super_admin'), `body` (text, nullable), `attachment_url`, `attachment_type` ('image'|'file'|'voice'), `attachment_name`, `attachment_size`, `duration_ms`, `read_by_tenant_at`, `read_by_super_at`.
- `push_subscriptions` — `user_id`, `endpoint`, `p256dh`, `auth`, `user_agent`.
- RLS: tenant_admin can read/write only their tenant's thread; super_admin full access. GRANTs to authenticated + service_role.
- Triggers: bump `last_message_at`/preview/unread on insert; auto-create thread on first message.
- Add `support_threads` and `support_messages` to `supabase_realtime` publication.

**Storage**
- New private bucket `support-attachments` with path `{tenant_id}/{thread_id}/{message_id}.{ext}`.
- RLS on `storage.objects`: same access rules as the thread.

**Edge functions**
- `send-push` — called by a DB trigger via `pg_net` after `INSERT` on `support_messages`; sends Web Push to the other party using VAPID keys (stored as secrets `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). Uses the `web-push` npm module via Deno.
- `clear-thread` — super-admin only; deletes messages + storage files for a thread.

**Frontend (React)**
- `src/lib/chat/useSupportThread.ts` — fetch + realtime subscription + mark-as-read.
- `src/components/chat/ChatWindow.tsx` — message list, day separators, image lightbox, voice bubble with waveform/play button.
- `src/components/chat/ChatComposer.tsx` — textarea, attach button (image/file), voice recorder using `MediaRecorder` (webm/opus), preview before send.
- `src/components/chat/PushPrompt.tsx` — registers service worker, subscribes with VAPID public key, stores subscription.
- `public/push-sw.js` — minimal service worker for `push` + `notificationclick` (separate from any app-shell SW; preview-safe).
- Pages: `src/pages/Support.tsx` (tenant side), `src/pages/admin/SupportInbox.tsx` (super admin).
- Sidebar entries in `AppLayout` and `AdminLayout` with unread badges driven by realtime.
- i18n keys for en/fa/ps: support, newMessage, recordVoice, attach, archive, clearHistory, enableNotifications, etc.

**Out of scope (per your answers)**
- No live WebRTC voice/video calls — voice is recorded clips only.
- No receptionist/shopkeeper access — only tenant_admin and super_admin.
- No email digest.

### Setup you'll do once
- Approve the migration.
- I'll generate VAPID keys and add them as secrets (you'll just click approve on the secret prompts).
- Click "Enable notifications" the first time you open Support in each browser.
