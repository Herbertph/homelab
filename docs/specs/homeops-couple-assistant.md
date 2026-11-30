# Spec: HomeOps — Couple Assistant Chat ("Casal")

Status: decisions approved by Herbert on 2026-11-29 (shared chat; 6th tab "Casal" after Histórico; key in local `.env`; model configurable via `ANTHROPIC_MODEL`, Sonnet-class default).
Companion specs: `docs/specs/homeops-foundation-tasks.md`, `docs/specs/homeops-bills-module.md`, `docs/specs/homeops-workload-balance.md`.

## Context

Herbert wants an AI assistant that works as a couples counselor inside HomeOps. A new tab hosts a shared chat where he and Jéssika post good things or frustrations from their day, and the assistant replies with practical, kind advice in pt-BR. Both partners see the same thread; the assistant mediates. Authentication uses his personal Anthropic API key, provided by Herbert and stored only on the server (local `.env`, never committed, never rendered in the UI).

**Honesty requirements baked into the product:** the UI must state that messages are sent to Anthropic to generate replies, and that the assistant does not replace therapy or professional help. For serious topics (violence, crises, mental-health emergencies) the assistant must point to professional help.

## Scope

### In scope
- `ChatMessage` Prisma model (SQLite, same `/app/data` volume) + migration.
- New 6th bottom-nav tab "Casal" (after Histórico) with a chat screen.
- Server route that stores user messages and generates assistant replies via the Anthropic Messages API (`@anthropic-ai/sdk`), system prompt in pt-BR.
- Message attribution (Herbert / Jéssika / assistant), caps, rate limiting, missing-key and API-failure states, delete-own-message, 5 s polling sync.
- `.env.example` gains `ANTHROPIC_API_KEY=` and `ANTHROPIC_MODEL=` placeholders; `docker-compose.yml` passes both through from the environment.

### Out of scope
- Streaming/typewriter responses, voice, image/audio attachments.
- Private 1:1 chats, multiple conversation threads (single shared thread in this MVP).
- Account/billing dashboards for API usage, content moderation beyond the system prompt, memory beyond the context window.
- Any other AI provider.

## Data model (Prisma)

`ChatMessage`:
- `id`: String (cuid)
- `author`: Enum `HERBERT | JESSIKA | ASSISTANT`
- `content`: String (user messages 1–2000 chars; assistant replies stored up to 4000 chars)
- `createdAt`: DateTime (default now)

No other model changes. One shared thread = the whole table, ordered by `createdAt`.

## Functional requirements

- **FR-1 Balance-of-nav tab.** The bottom navigation gains a 6th tab "Casal" (Lucide `MessageCircleHeart` or similar) after Histórico, with the existing styling and accessibility; the bar must not overflow at 360/412 px.
- **FR-2 Chat screen.** Title "Casal"; chronological message list with author badges (Herbert blue "H", Jéssika purple "J", assistant distinct neutral style with an icon); fixed input bar at the bottom; footer with two lines: the therapy disclaimer and the transparency note ("As mensagens são enviadas à Anthropic para gerar as respostas.").
- **FR-3 Sending and replying.** Sending a message saves it with `author` = active profile, shows a waiting indicator, then appends the assistant reply as an `ASSISTANT` message. Only a user message triggers a reply (the assistant never replies to itself). *(Amended + fixed after review, #21: pending = a user message with no later ASSISTANT reply, derived server-side so the "Tentar novamente" affordance survives page reloads and container restarts. Decision 2026-11-30: positional rule accepted — a retry generates one reply for the thread tail and one reply clears all pending cards; no strict 1:1 pairing between user messages and replies.)*
- **FR-4 Assistant behavior (system prompt, pt-BR):** warm, non-judgmental couples counselor; never takes sides; gives concrete, actionable suggestions; encourages the couple to talk to each other; answers in pt-BR; keeps replies concise (target ≤ ~250 words); never claims to be a licensed therapist; for serious topics directs to professional help (in Brazil: CAPS, CRP, emergência 188/192 conforme o caso). Prompt stored as a constant in `src/lib/assistant-prompt.ts`.
- **FR-5 Context window.** Each reply is generated from the system prompt plus the **last 30 messages** (user + assistant) as conversation history — pure function `buildAnthropicMessages`, unit-tested. Older messages stay in the local history but are not sent to the API.
- **FR-6 Missing key (graceful).** Without `ANTHROPIC_API_KEY` set: user messages still save and display, a setup banner explains how to configure the key on the server (no key material shown), and the assistant reply is marked failed with a visible "Tentar novamente" affordance; no external call is made.
- **FR-7 API failures.** Anthropic errors (auth, rate limit, overloaded, network) map to friendly pt-BR messages; the user message always remains saved; retry reuses the saved message and does not duplicate it. *(Amended + fixed after review (#21): retry is idempotent — if an assistant reply already exists for the pending message, the retry answers 409 "O assistente já respondeu esta mensagem." and the UI refreshes instead of generating a duplicate.)*
- **FR-8 Caps and validation.** Blank/whitespace messages blocked with an inline error; > 2000 chars blocked (visible counter); assistant replies truncated politely at 4000 chars; server-side in-memory rate limit of 20 assistant generations per hour (resets on restart) returning a friendly 429 ("Vamos respirar um pouco e conversamos mais em instantes 🙂") — *(amended per review note: a 429 does NOT save the user message; the draft stays in the input for a later try)*.
- **FR-9 Delete own message.** A user can delete **only their own** user messages (confirmation required); the API rejects deleting other people's or assistant messages (403). Deleting a message that was already used as context does not regenerate past replies.
- **FR-10 Sync.** `useChat` mirrors `useTasks`/`useBills`/`useBalance`: 5 s polling + refetch on focus/`visibilitychange` + refetch after each mutation, so both phones converge.
- **FR-11 Empty state.** "Compartilhem algo bom ou frustrante do dia…" with 2–3 example starters.
- **FR-12 UI language.** pt-BR everywhere user-facing; repo artifacts in English.

## Acceptance criteria

- **AC-1 Navigation.**
  Given the app, then the bottom navigation shows 6 tabs with "Casal" after Histórico; tapping opens the chat with the title, input bar and both footer notes (AC-13); the bar renders without overflow at 360/412 px.
- **AC-2 Happy path.**
  Given Herbert is active, when he sends "Hoje foi difícil conversarmos sobre dinheiro", then his message appears with the blue "H" badge, a waiting indicator shows, and an assistant reply (pt-BR, advice-style) appears as a distinct message within ~15 s; Jéssika's phone shows both messages within 5 s without reload.
- **AC-3 Validation (unhappy paths).**
  Given the input is blank/whitespace, sending is blocked with an inline error; given 2001+ characters, sending is blocked and a counter shows the limit; nothing is persisted in either case.
- **AC-4 Missing key.** *(Review note: the "configured + restarted → retry" half is verified as a manual/ops step in the post-deploy smoke test.)*
  Given no `ANTHROPIC_API_KEY` in the environment, when a user message is sent, then it is saved and displayed, the setup banner appears, no external request is made, and the failed reply offers "Tentar novamente"; after the key is configured and the container restarted, retry produces a normal reply without duplicating the user message.
- **AC-5 API failure.**
  Given the Anthropic call fails (e.g. wrong key → auth error, or network down), then the user message stays saved, a friendly pt-BR error is shown, existing conversation is intact, and retry works once the cause is fixed.
- **AC-6 Context window.**
  Given 40 prior messages, the assistant reply correctly references an event told within the last 30 messages and cannot reference the 31st-back message; `buildAnthropicMessages` is unit-tested for the 30-message cap, ordering (oldest→newest) and author→role mapping.
- **AC-7 Attribution.**
  Given messages sent by Herbert, Jéssika and the assistant, each renders with its own badge/style; the assistant never sends two consecutive replies without a user message in between.
- **AC-8 Cross-device sync.**
  Given both phones on the Casal tab, messages from either side (and assistant replies) appear on the other within 5 s or on refocus.
- **AC-9 Delete safety.**
  Given Herbert deletes one of his own messages with confirmation, it disappears for both devices; given any client attempts to delete Jéssika's or an assistant message, the API returns 403 and nothing changes.
- **AC-10 Rate limit.**
  Given 20 assistant generations already happened in the last hour, the 21st request returns a friendly 429 message, creates no assistant reply and makes no Anthropic call.
- **AC-11 Regression.**
  Given the 6th tab added, all Tasks/Bills/Balance suites stay green; the other 5 tabs' badges and layout are unchanged; the nav remains accessible (roles/labels) at small viewports.
- **AC-12 Persistence.**
  Given messages exchanged, after `docker compose restart` the full thread (including assistant replies) is still present.
- **AC-13 Transparency and disclaimer.**
  Given the Casal tab, the footer shows both lines: "O assistente oferece sugestões e não substitui terapia ou ajuda profissional." and "As mensagens são enviadas à Anthropic para gerar as respostas."

## Assumptions to confirm in review

1. Single shared thread, no threads/sessions in this MVP.
2. Non-streaming replies (message appears complete); streaming can come later.
3. No message editing; delete-own only (assistant messages are permanent).
4. Rate limit is in-memory and resets on container restart (good enough for a household).
5. Default model: `claude-sonnet-5-5` (Active at implementation time; cost per reply is bounded by `max_tokens: 700` plus the ≤ 30-message context). Herbert can override via `ANTHROPIC_MODEL` in `.env` — *(updated after review: concrete model id confirmed; cost/plan confirmation with the product owner is part of the post-deploy smoke test)*.
6. User messages ≤ 2000 chars; assistant replies ≤ 4000 chars; context = last 30 messages.
7. The API key lives only in the server environment (`.env`, gitignored, compose passthrough); it is never committed, logged, or sent to the browser.
8. Conversation content is stored locally in SQLite but leaves the homelab to Anthropic on every reply generation (disclosed in the UI).
9. Herbert pastes the key into `C:\Users\herbe\projects\homelab\.env` himself; the repo only receives `.env.example` placeholders.

## Technical notes

- **Dependency (ask-first satisfied):** `@anthropic-ai/sdk` — approved by Herbert's decision to use his Anthropic key. No other new dependencies.
- **Server flow:** `GET /api/chat/messages` (list) and `POST /api/chat/messages` (save user message → generate reply → save assistant message). The SDK client is constructed lazily from `process.env.ANTHROPIC_API_KEY`; the key is never logged or returned. Error mapping: 401 → setup banner state; 429/overloaded → "tentar mais tarde"; network → retryable.
- **Pure logic (Vitest):** `buildAnthropicMessages` (cap/order/role mapping), `validateChatInput` (blank, length), `trimAssistantReply`, `shouldTriggerReply` (assistant never self-replies).
- **UI:** `src/app/casal/` with `chat-view.tsx`, `chat-bubble.tsx`, `chat-input.tsx`, `setup-banner.tsx` and a `useChat` hook following the existing poll/focus/visibility pattern; author badge colors reuse the header profile tokens; assistant style is neutral (emerald-tinted).
- **Docker:** `docker-compose.yml` gains `ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY:-}` and `ANTHROPIC_MODEL: ${ANTHROPIC_MODEL:-}` passthrough from `.env`; nothing secret enters the image or the repo.

### Ordered task list (vertical slices)

1. **Schema & storage:** `ChatMessage` model + migration, `GET/POST /api/chat/messages` with shared validation (pure validators + unit tests, AC-3) — medium.
2. **Anthropic integration:** lazy SDK client from env, system prompt constant, `buildAnthropicMessages` + unit edges (AC-6), reply persistence, error mapping and missing-key state (FR-4/5/6/7, AC-4/5) — medium.
3. **Chat UI:** view, bubbles/badges, input with counter, waiting indicator, empty state, footer notes (FR-2/FR-10/FR-11, AC-13) — medium.
4. **Tab & regression:** 6th tab in bottom nav, layout/accessibility pass at 360/412 px, full existing suites green (FR-1, AC-1, AC-11) — small.
5. **Safety rails:** delete-own with confirmation and 403 guard (FR-9, AC-9), in-memory rate limit (FR-8, AC-10) — small.
6. **Sync, e2e & report:** `useChat` polling/focus (FR-10, AC-8), Playwright suites per ACs (mock SDK in e2e to avoid real API cost), persistence check via compose restart (AC-12), test report — medium.

Checkpoints: after tasks 1–2 build + unit green; after task 6 every AC has at least one test. E2E must not call the real Anthropic API (mock the SDK / inject a fake server route) so the suite stays free and deterministic.
