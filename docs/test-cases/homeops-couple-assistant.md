# Test cases — HomeOps Couple Assistant ("Casal")

Spec: `docs/specs/homeops-couple-assistant.md`
Branch: `feature/couple-assistant-chat`
Environment under test: local Node 22 + two Next.js dev servers (keyed `:3123`, no-key `:3124`), a fake Anthropic Messages server on `:3900`, SQLite `data/e2e.db` / `data/e2e-no-key.db`, and the Docker image on host port `3001` for the persistence check.
TC numbering continues the global sequence: tasks TC-1..TC-48, bills TC-49..TC-68, balance TC-69..TC-78, chat TC-79 onward.

**Retest 2026-11-30 (`f9cc63d`):** issues #19 and #20 verified — the default model is now `claude-sonnet-5-5` (active per Anthropic) and concurrent retries are guarded with a 409 (TC-90 passes). Unit 140/140 and the full e2e suite 82/82. The real-key smoke test remains an ops step after Herbert configures `ANTHROPIC_API_KEY`.

**Retest 2026-11-30 (`94b6cbf`, #21):** the pending-reply state is now derived server-side (`GET /api/chat/messages` returns `pendingReplyIds`), so the "Tentar novamente" card survives a page reload/restart (TC-92), and a sequential retry of an already-answered message answers 409 instead of duplicating (TC-93). Unit 145/145 and the full e2e suite 84/84. The `.env` now has a real key/model and the deployed thread shows a completed exchange; the Analyst still confirms the model/cost.

## Traceability summary

| Acceptance criterion | Test cases |
| --- | --- |
| AC-1 Navigation and tab | TC-79, TC-80 |
| AC-2 Happy path | TC-81, TC-86 |
| AC-3 Validation | TC-82 |
| AC-4 Missing key | TC-88 (retry-with-key half is manual/ops, see Not covered) |
| AC-5 API failure | TC-83 |
| AC-6 Context window | TC-84 (plus `src/lib/chat.test.ts`) |
| AC-7 Attribution | TC-85, TC-90 |
| AC-8 Cross-device sync | TC-86 |
| AC-9 Delete safety | TC-87 |
| AC-10 Rate limit | TC-89 |
| AC-11 Regression | TC-80 and the tasks/bills/balance suites |
| AC-12 Persistence | TC-91 |
| AC-13 Transparency/disclaimer | TC-79 |
| FR-3/FR-7 pending retry (#21) | TC-92, TC-93 |

## Test cases

### TC-79: the 6th tab opens the chat with both footer notes
- **Acceptance criterion:** AC-1, AC-13
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active; no messages required.
- **Steps:**
  1. Open `/inicio` and read the nav hrefs.
  2. Tap `Casal`.
- **Expected result:** the nav order is `/inicio`, `/rotinas`, `/contas`, `/balanca`, `/historico`, `/casal`; the h1 "Casal" and the message input are visible; the tab is `aria-current="page"`; the footer shows both "O assistente oferece sugestões e não substitui terapia ou ajuda profissional." and "As mensagens são enviadas à Anthropic para gerar as respostas."
- **Automated by:** `e2e/chat.spec.ts` › `TC-79 (AC-1, AC-13): the 6th tab opens the chat with both footer notes`
- **Status:** Pass

### TC-80: six tabs and the composer fit 360/412 px
- **Acceptance criterion:** AC-1, AC-11
- **Priority:** high
- **Type:** functional (layout)
- **Preconditions:** chat open.
- **Steps:**
  1. Set the viewport to 360×800 and 412×915.
  2. Check the document width, the 6 link labels/bounding boxes and the composer vs the nav.
- **Expected result:** no horizontal overflow; six links inside the viewport, each wider than 24 px; the fixed input bar sits above the bottom navigation and inside the viewport.
- **Automated by:** `e2e/chat.spec.ts` › `TC-80 (AC-1, AC-11): six tabs stay inside the viewport at 360/412 px`
- **Status:** Pass

### TC-81: sending shows the waiting indicator then the assistant reply
- **Acceptance criterion:** AC-2
- **Priority:** high
- **Type:** functional
- **Preconditions:** chat open as Herbert; fake Anthropic in `ok` mode.
- **Test data:** "Hoje foi difícil conversarmos sobre dinheiro".
- **Steps:**
  1. Type the message and tap `Enviar`.
  2. Read the status indicator and the replies.
  3. Read the API.
- **Expected result:** the message renders with the blue "H" badge; the `role="status"` "Assistente está pensando" appears; the assistant reply appears as a distinct emerald bubble; the API order is `HERBERT`, `ASSISTANT`.
- **Automated by:** `e2e/chat.spec.ts` › `TC-81 (AC-2): sending a message shows the waiting indicator then the reply`
- **Status:** Pass

### TC-82: blank and oversized messages are blocked and not persisted
- **Acceptance criterion:** AC-3
- **Priority:** high
- **Type:** negative / boundary
- **Test data:** empty; `"   "`; 2001 `a` characters; 2000 accepted by the validator.
- **Steps:**
  1. Send empty and whitespace-only content.
  2. Type 2001 characters, read the counter and send.
  3. Read the API count.
- **Expected result:** inline "Escreva uma mensagem." for blank; the counter shows `2001/2000` and saving is blocked with the 2000-character message; nothing is persisted.
- **Automated by:** `e2e/chat.spec.ts` › `TC-82 (AC-3): blank and oversized messages are blocked and not persisted`; `src/lib/chat.test.ts` › `validateChatInput`
- **Status:** Pass

### TC-83: an Anthropic failure keeps the message and retry succeeds once
- **Acceptance criterion:** AC-5
- **Priority:** high
- **Type:** functional
- **Preconditions:** fake Anthropic in `auth` mode, then `ok`.
- **Steps:**
  1. Send a message; read the error state.
  2. Switch the fake to `ok` and tap `Tentar novamente`.
  3. Read the API.
- **Expected result:** the user message stays saved, a friendly auth error and `Tentar novamente` show; the retry appends exactly one assistant reply without duplicating the user message.
- **Automated by:** `e2e/chat.spec.ts` › `TC-83 (AC-5): an Anthropic failure keeps the message and the retry succeeds`
- **Status:** Pass

### TC-84: only the last 30 messages go to the assistant
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** boundary
- **Preconditions:** 40 seeded messages in the thread.
- **Steps:**
  1. Send a 41st message.
  2. Inspect the fake Anthropic request: message count, first/last content, roles, system prompt.
- **Expected result:** exactly 30 messages are sent, oldest first, ending with the new message; both residents map to the `user` role; the system prompt contains the pt-BR therapy disclaimer.
- **Automated by:** `e2e/chat.spec.ts` › `TC-84 (AC-6): only the last 30 messages go to the assistant`; `src/lib/chat.test.ts` › `buildAnthropicMessages`
- **Status:** Pass

### TC-85: each author renders with its badge and the assistant never repeats
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** functional
- **Preconditions:** messages from Herbert, Jéssika and the assistant.
- **Steps:**
  1. Seed/send one message from each side.
  2. Inspect the bubbles and the stored order.
- **Expected result:** "Herbert" (blue), "Jéssika" (purple) and "Assistente" (emerald) badges; no two consecutive `ASSISTANT` messages in the stored thread.
- **Automated by:** `e2e/chat.spec.ts` › `TC-85 (AC-7): each author renders with its own badge and the assistant never repeats`
- **Status:** Pass

### TC-86: a message sent on one phone reaches the other (with the reply)
- **Acceptance criterion:** AC-2, AC-8
- **Priority:** high
- **Type:** functional
- **Preconditions:** two contexts on the chat.
- **Steps:**
  1. B sends a message and waits for the reply.
  2. Focus A.
- **Expected result:** A shows the user message and the assistant reply without reload.
- **Automated by:** `e2e/chat.spec.ts` › `TC-86 (AC-8): a message sent on one phone reaches the other`
- **Status:** Pass

### TC-87: deleting is limited to your own messages, with a cancel path
- **Acceptance criterion:** AC-9
- **Priority:** high
- **Type:** negative
- **Preconditions:** one Herbert message and one Jéssika message (plus a reply), Herbert active.
- **Steps:**
  1. Confirm no delete button on Jéssika's bubble; delete Jéssika's and an assistant message via the API.
  2. Open Herbert's confirmation, tap `Cancelar`.
  3. Reopen it and confirm `Excluir`.
- **Expected result:** the API returns 403 for the other author and the assistant; cancel keeps Herbert's message; confirming removes it (also on the other device) and shows "Mensagem excluída.".
- **Automated by:** `e2e/chat.spec.ts` › `TC-87 (AC-9): deleting is limited to your own messages`
- **Status:** Pass

### TC-88: without a key the message is saved, the banner shows and nothing is sent
- **Acceptance criterion:** AC-4
- **Priority:** high
- **Type:** negative
- **Preconditions:** no-key server on `:3124`.
- **Steps:**
  1. Open the chat; read the setup banner.
  2. Send a message.
  3. Tap `Tentar novamente`; read the API and the fake request count.
- **Expected result:** the message is saved and visible; the setup banner explains `ANTHROPIC_API_KEY`; no external call is attempted; the failed reply offers retry; retry does not duplicate the message.
- **Automated by:** `e2e/chat-no-key.spec.ts` › `TC-88 (AC-4): without a key the message is saved, the banner shows and nothing is sent to Anthropic`
- **Status:** Pass

### TC-89: the hourly budget answers a friendly 429 without calling Anthropic
- **Acceptance criterion:** AC-10
- **Priority:** high
- **Type:** boundary
- **Preconditions:** no-key server with `CHAT_RATE_LIMIT_PER_HOUR=2`.
- **Steps:**
  1. POST up to 6 messages to `/api/chat/messages`.
- **Expected result:** the third request returns 429 with "Vamos respirar um pouco e conversamos mais em instantes 🙂"; the fake Anthropic request count is unchanged.
- **Automated by:** `e2e/chat-no-key.spec.ts` › `TC-89 (AC-10): the hourly budget answers a friendly 429 without calling Anthropic`
- **Status:** Pass

### TC-90: concurrent retries create a single assistant reply
- **Acceptance criterion:** AC-7 (robustness)
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** a saved user message whose reply failed (auth mode).
- **Steps:**
  1. Switch the fake back to `ok`.
  2. Fire two `POST /api/chat/messages/<id>/retry` requests concurrently.
  3. Read the API.
- **Expected result:** exactly one assistant reply; the second retry receives a friendly 409 and creates nothing.
- **Automated by:** `e2e/chat.spec.ts` › `TC-90 (AC-7): concurrent retries create a single assistant reply`
- **Status:** Pass

### TC-91: messages and replies survive a container restart
- **Acceptance criterion:** AC-12
- **Priority:** high
- **Type:** functional
- **Preconditions:** the branch image built and running on host port `3001` with the `homeops-data` volume (missing-key mode is fine).
- **Test data:** one user message and one assistant reply seeded in the `ChatMessage` table (no real Anthropic call).
- **Steps:**
  1. `docker compose up -d --build` (project `homelab`, `HOMEOPS_PORT=3001`); wait healthy.
  2. Seed the two messages through the container's Prisma client (`docker exec homeops node -e …`).
  3. `docker restart homeops`; wait for the healthcheck.
  4. `GET /api/chat/messages`.
- **Expected result:** both messages (author, content, createdAt) are unchanged after the restart; the chat migration is applied.
- **Automated by:** manual Docker check — evidence in `docs/test-reports/homeops-couple-assistant.md`
- **Status:** Pass

### TC-92: the retry affordance survives a page reload (#21)
- **Acceptance criterion:** FR-3 (server-derived pending state; AC-4 context)
- **Priority:** high
- **Type:** functional
- **Preconditions:** keyed app; fake Anthropic in `auth` mode; a user message whose reply failed.
- **Steps:**
  1. Send the message and confirm the failure card.
  2. Read `GET /api/chat/messages` → `pendingReplyIds` contains the message id.
  3. Reload the page (client `replyErrors` is lost).
  4. Switch the fake to `ok`, tap `Tentar novamente`.
- **Expected result:** after the reload the card still shows "O assistente não respondeu a esta mensagem." with `Tentar novamente`; the retry produces the reply, the card disappears and `pendingReplyIds` is empty.
- **Automated by:** `e2e/chat.spec.ts` › `TC-92 (FR-3, #21): the retry affordance survives a page reload`
- **Status:** Pass

### TC-93: retrying an already answered message answers 409 (#21)
- **Acceptance criterion:** FR-7 (idempotent retry; AC-5 context)
- **Priority:** high
- **Type:** boundary
- **Preconditions:** a saved message whose reply failed (auth mode), fake then in `ok`.
- **Steps:**
  1. Retry once (200, reply created).
  2. Retry the same message again.
  3. Count the assistant replies.
- **Expected result:** the second retry returns 409 with "O assistente já respondeu esta mensagem."; exactly one assistant reply exists; the client refreshes on 409.
- **Automated by:** `e2e/chat.spec.ts` › `TC-93 (FR-7, #21): retrying an already answered message answers 409`
- **Status:** Pass

## Not covered

- **AC-4 second half** ("after the key is configured and the container restarted, retry produces a normal reply without duplicating the user message"): the e2e has separate keyed/no-key servers with different databases, so the key-change-then-retry flow is a manual/ops step. The single retry path is covered by TC-83.
- **Real Anthropic API**: the e2e uses a fake server by spec (no cost); the model choice is validated against Anthropic's docs, see issue #19.
- **Streaming, attachments, multiple threads, notifications**: out of scope per spec.
- **Long-thread UI performance** (the whole thread is fetched on every poll): not load-tested; a couple's thread is small.
