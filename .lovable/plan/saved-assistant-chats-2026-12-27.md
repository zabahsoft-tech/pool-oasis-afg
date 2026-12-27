# Saved assistant chats

## Goal and decisions
Keep assistant conversations after refreshes, navigating away and returning later. Save them until their owner or a super admin deletes them. Super admins can read saved chats to improve the guides. Continue supporting English, Dari and Pashto.

The assistant currently keeps messages in page state, clears them with New chat, and accepts at most 12 messages as model context. The current help tables store guides and assistant settings, not conversation history.

## 1. Private saved history
- Add separate assistant conversation and message tables in the connected Supabase project. Do not reuse the tenant-to-support messaging tables.
- Store questions, answers, guide references, language, timestamps and answer status. Save the question before starting an answer and save the answer before reporting completion.
- Signed-in people get account-owned history, available when they sign in again. Visitors get private same-browser history, protected by a server-issued secret credential. Store only this credential locally, not the chat itself; store its hash on the server.
- Check ownership on every list, read, send and delete. Do not allow public table access or expose another visitor's history using a conversation ID alone. Never store visitor credentials in URLs or logs.
- Do not automatically merge visitor chats into an account on sign-in. Keep visitor and account history isolated, especially on shared devices.
- Visitor recovery depends on the same browser retaining its credential. Clearing browser data or using another device cannot recover anonymous chats.

## 2. Restore and manage chats
- Restore the latest conversation when the assistant opens, including after refresh or a later visit. Add a paged History list to reopen older chats.
- New chat creates a separate conversation without deleting the previous one. Add a confirmed Delete chat action.
- Show loading, saving and retry states; do not report a question as saved if storage failed. Keep existing history readable when AI is disabled or credits are unavailable, while blocking new AI requests.
- Explain before sending that chats are saved until deleted and super admins can read them. Warn people not to share passwords or sensitive information.
- Preserve cited guide links and RTL layouts. Localize all history, privacy, deletion and error text in all three languages.

## 3. Reliable answers and follow-ups
- Read model context from authorized saved messages, not a browser-submitted transcript. Retain full readable history but send only a bounded recent context to the model; indicate that very old details may need repeating.
- Use request IDs and an atomic per-conversation generation lock to prevent double submissions, duplicate messages and conflicting answers from multiple tabs.
- Track pending, complete, interrupted and failed answers. Save partial output at bounded checkpoints and on failure where possible.
- If refresh or leaving interrupts generation, restore the saved question and any saved partial answer, clearly marked incomplete, with Retry. Do not promise an answer keeps generating after the page closes.
- Ensure deletion cannot race generation and recreate deleted messages. Failed generation must not erase earlier questions or answers.
- Keep published-guide grounding and platform-guide authorization unchanged. Filter privileged saved context when the current caller no longer has permission to use it.

## 4. Super-admin chat review
- Add an Assistant chats area within Super Admin → Help center, separate from the guide editor and human-support inbox.
- Show paged chats with their first question, language, latest activity and visitor/account label. Add text search and language filters; open a chat to read its messages, answer status and guide links.
- Allow confirmed deletion of a chat and its messages. Record the administrative deletion without retaining the deleted transcript in the audit entry.
- Enforce super-admin access on the server, not only by hiding the interface. Do not give pool owners or staff access to other people's chats.

## 5. Checks before completion
- Add focused tests for visitor isolation, account ownership, admin authorization, deletion, duplicate requests, bounded context and interrupted-answer recovery.
- Check refresh, navigation away and return, separate chat creation, history selection and deletion in English, Dari and Pashto on desktop and phone layouts.
- Test failed saves, AI errors, the disabled switch, expired visitor credentials and multiple-tab submissions without losing earlier history.
- Verify anonymous callers cannot enumerate chats, forge ownership, read another visitor's chat or request privileged guide content. Verify authenticated users cannot read another account's history.
- Exercise super-admin review and deletion with an authorized session if available; clearly report any fixture-only testing.

## Technical details
- Use Supabase migrations for new tables, explicit grants, RLS, indexes and atomic authorized functions. No anonymous direct transcript access.
- Extend the existing help-assistant Edge Function to authorize and persist turns. Add an authenticated/credential-verified history endpoint for conversation management and super-admin review.
- Keep using the existing AI Gateway SDK and guide retrieval. Consult its current guidance before changing model calls.
- Use server-side transcript pagination and bounded model inputs. Add no retention cron because chats remain until deleted. Public visitor endpoints verify their private credential for saved-history operations.
- Keep durable content in Supabase; local browser storage holds only the visitor access credential and optional selected-conversation ID.

## Scope
No unrelated page, guide-content, tenant billing or human-support changes. No automatic chat expiration, account linking, exports or background generation service. Existing AI usage still consumes credits; saved history adds storage usage.
