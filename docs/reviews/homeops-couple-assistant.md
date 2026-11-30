# Review: homeops-couple-assistant

- **Verdict:** APPROVED
- **Commit reviewed:** `ab2d2e9` (branch `feature/couple-assistant-chat`; code at `f9cc63d`, based on `main` at `53ee5a2`)
- **Spec:** docs/specs/homeops-couple-assistant.md (decisions approved by the product owner)
- **Build and tests (run by the reviewer, sequential clean runs):**
  - `npm test` -> 140/140 unit (14 files)
  - `npm run build` -> pass (11 routes incl. /casal + chat API)
  - `npx playwright test` -> 82/82 e2e (7.2m; two dev servers + fake Anthropic on :3900, no real API calls)
- **QA report:** agrees with my run. #19 (default model EOL -> `claude-sonnet-5-5`, Active) and #20 (concurrent retry duplicates -> inflight guard, TC-90) verified fixed; both stay open until the merge closes them.

## Requirements coverage
| AC | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| AC-1 6th tab + layout | `bottom-nav.tsx`, `chat-view.tsx` | TC-79, TC-80 (360/412) | Pass |
| AC-2 Send + reply flow | `POST /api/chat/messages` + `useChat` | TC-81, TC-86 | Pass |
| AC-3 Validation | `validateChatInput` (blank, 2000) + counter | TC-82 | Pass |
| AC-4 Missing key | `assistantConfig` null -> banner, no external call, retry reuses message | TC-88 (session half); key-configured + container-restart half is manual/ops (QA note) | Pass (partial by design) |
| AC-5 API failure mapping | `assistantErrorMessage`/`errorStatus` (never reads error.message) | TC-83 | Pass |
| AC-6 Context window | `buildAnthropicMessages` (30, oldest-first, role mapping) | TC-84 (server-side request assertion) + unit | Pass |
| AC-7 Attribution | author badges; assistant never self-replies | TC-85, TC-90 | Pass |
| AC-8 Cross-device sync | `useChat` 5 s poll + focus/visibility | TC-86 | Pass |
| AC-9 Delete own only | `DELETE /api/chat/messages/[id]` (403 assistant/other) | TC-87 | Pass |
| AC-10 Rate limit | sliding-window in-memory limiter, 429 without Anthropic call | TC-89 (no-key server, CHAT_RATE_LIMIT_PER_HOUR=2) | Pass |
| AC-11 Regression | nav addition only; shared client untouched | full prior suites green | Pass |
| AC-12 Persistence | `ChatMessage` table on the same volume | TC-91 (QA, Docker, round 1; no migration change since) | Pass |
| AC-13 Transparency + disclaimer | `ChatFooter` two lines | TC-79 | Pass |

## Security / LLM review (security-and-hardening applied)
- **Secrets:** `ANTHROPIC_API_KEY` server-only; `errorStatus()` reads only the numeric `status` — SDK error messages (which can carry auth context) are never surfaced; unit tests assert no key material in user-facing copy; `.env.example` has empty placeholders; compose passes the key through the environment, never baked into the image. Nothing in logs or the DB.
- **Model output handling:** reply is plain text, stored capped (4000) and rendered through React text interpolation (auto-escaped, no `dangerouslySetInnerHTML`); `max_tokens: 700` bounds cost; empty replies get a fallback string.
- **Prompt injection:** the model gets the couple's own messages plus a fixed pt-BR system prompt (no tools, no side effects); the worst case is text rendered as escaped text. No eval/SQL/shell anywhere.
- **Abuse control:** in-memory 20/h limiter covers both new sends and retries (and even the missing-key path), with an env override; delete is ownership-guarded; no auth remains the accepted household design (assumption 7/9).
- **Dependency:** `@anthropic-ai/sdk@1.14.0` (Apache-2.0, official client, ask-first satisfied by the spec decision); `npm audit` unchanged from PR 1 (1 moderate + 5 high in build tooling only, #11 backlog).

## Blockers
None.

## Should fix
- SF-1: the retry affordance is client-only state (`replyErrors` in `src/hooks/useChat.ts:56,112-119`); after a page reload or the container restart that AC-4 itself prescribes, a user message without a reply shows no "Tentar novamente" and stays orphaned. Derive the pending-reply state server-side (e.g. GET returns user-message ids with no later ASSISTANT message) and render `FailedReply` from it, or amend the spec to session-only retry with the "send a new message" alternative. Documented as a conscious decision in commit `3ee7d1d`; TC-83/TC-88 pass because they retry without reloading.

## Suggestions
- S-1: the retry API has no idempotency for sequential calls (the #20 guard covers concurrent only); two direct sequential retries create two replies for one message. The UI never exposes this; spec note 4 of QA.
- S-2: near-simultaneous sends from both devices can produce two consecutive ASSISTANT messages (U1, U2, R1, R2), reading AC-7 strictly. Rare in a two-person household; the inflight guard could be extended to new sends if it ever bothers.
- S-3: history reads use `orderBy: { createdAt: 'asc' }` with no tie-breaker; same-millisecond messages can order nondeterministically. Add `id` as a secondary key when next touched.
- S-4: `GET /api/chat/messages` returns the whole thread every 5 s per device with no pagination; the chat grows without bound (extends #11).

## Backlog (not blocking)
- #6 (completion failure-path atomicity), #11 (hardening), #16 (cold-compile flake — effectively mitigated by this branch's warm-up, separated `NEXT_DIST_DIR`s, global setup and raised timeouts; QA reports the first full run after a production build now passes).

## Spec notes for the analyst
1. Confirm `claude-sonnet-5-5` cost/plan with the product owner; the real-key smoke test (add key -> rebuild/restart -> one real send) is the post-deploy step.
2. AC-4's "configured + restarted -> retry" half is manual/ops.
3. AC-10 semantics: a 429 does not save the user message (UI keeps the draft).
4. Retry idempotency: the spec does not define sequential duplicate retries; the implementation answers 409. Also decide SF-1 (implement server-derived pending replies vs amend to session-only retry).

## Not reviewed
- Real Anthropic API call (`claude-sonnet-5-5`) — impossible without the key; post-deploy smoke test per plan.
- Docker image build/persistence re-run (QA verified at `f9cc63d`; fixes add no migration or infra change).
- Multiple-container deployments (guards are per-process by design, single-container scope).
