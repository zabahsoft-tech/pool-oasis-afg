# AI help assistant for the help center

## What you get

A chat assistant on the help center that answers questions about ZPool using your own published guides and FAQs, in English, Dari and Pashto. Anyone can use it, including website visitors who are not signed in.

## How it works for a visitor

- A "Ask the assistant" button appears on every help center page (home, guide, FAQ) and opens a chat panel; on phones it opens full screen.
- The visitor types a question in any of the three languages. The assistant replies in the language of the question, falling back to the language the page is shown in.
- The answer appears word by word as it is written, with a Stop button.
- Under each answer the assistant lists the guides it used as links ("Read more: Suppliers, Receive stock"), so the visitor can open the full guide.
- If the guides do not cover the question, the assistant says so plainly and offers the existing "Contact us" link (and "Open support" for signed-in pool staff). It does not invent steps, prices or features.
- A few suggested starter questions are shown when the chat is empty, based on the guide the visitor is currently reading.
- Follow-up questions keep the earlier conversation in mind. The conversation is kept only while the page is open; nothing is stored.
- Dari and Pashto are shown right-to-left, with the chat panel mirrored.

## What the assistant knows

- Only published help content: the 85 guides and 24 FAQs currently live.
- Visitors and pool staff get answers from public guides only. The platform-only guides are used only when a signed-in super admin asks.
- When you publish, hide or change a guide in Super Admin → Help center, the assistant's knowledge updates automatically; drafts are never used.

## Control for the super admin

- A switch in Super Admin → Help center: "AI assistant on the help center" (on/off). When off, the button disappears for everyone.
- A "Refresh assistant knowledge" button with a status line (number of guides indexed, last updated), for the rare case an update did not go through.

## About cost

Because visitors can ask without signing in, every question uses your AI credits. To keep this bounded the plan limits question length (1,000 characters), conversation length sent per request (last 12 messages) and answer length, and only answers about ZPool. There is no built-in way yet to limit how many questions one visitor may send per hour; the on/off switch is your control if usage grows unexpectedly.

## Build order

1. Storage for the assistant's knowledge and the on/off setting.
2. Indexing of published guides and FAQs in all three languages, re-run on every publish, unpublish or delete.
3. The answering function: finds the most relevant guide passages for the question, then writes the answer from them.
4. Chat panel on the help center, with the three languages and source links.
5. Super-admin switch and refresh button.
6. Checks: real questions in English, Dari and Pashto against the live guides; a question outside the guides; a platform-only question as a visitor (must not leak); phone layout; switch off hides the button.

## Technical details

- Database: enable `vector`; new `help_chunks` (source kind/id, slug path, lang, audience, title, chunk text, content hash, embedding) with RLS and no anon/authenticated grants (service role only); `platform_settings.help_assistant_enabled`; a `private.match_help_chunks(embedding, lang, include_admin, k)` function callable only by service role. Chunks split on `##` headings; one chunk per FAQ.
- Embeddings: `google/gemini-embedding-2` at native size via `generateEmbeddings`, for both stored chunks and questions.
- Edge function `help-index` (super-admin JWT required): re-embeds only chunks whose hash changed, removes stale ones. Called by the help editor after publish/unpublish/discard/delete and by the refresh button; run once after deploy to build the initial index.
- Edge function `help-assistant` (`verify_jwt = false`, public): Zod-validated body (messages, lang), size caps, checks the enabled setting, optional JWT to detect super admin, embeds the latest question (with prior turn for follow-ups), retrieves top passages in the question's language with English fallback, streams with `streamResponse` on `openai/gpt-6-astra`, emits sources then text. System prompt restricts answers to supplied passages and ZPool topics; retrieved text is treated as reference, not instructions. `GatewayError` mapped to friendly messages (credits exhausted, busy, generic).
- Upgrade `@lovable.dev/ai-gateway` to latest and regenerate types for the Deno shared folder including the two models; the existing `docs-ai` function and its model stay unchanged.
- Frontend: `src/components/docs/HelpAssistant.tsx` (panel, streaming reader, stop, markdown rendering via `react-markdown`, source links to `/docs/:section/:topic`), `src/lib/help/assistant.ts` (request/stream parsing, input schema), strings in `helpTranslations.ts` for en/fa-AF/ps, wired into `Docs.tsx`; switch and refresh in `HelpEditor.tsx`.
- Tests: input validation and stream parsing unit tests; Deno test for request validation and audience filtering.

## Optional ideas (not included)

- Show the assistant inside the signed-in app, not only on the help center.
- Save questions the assistant could not answer so you can see which guides are missing.
- Thumbs up/down on answers.
