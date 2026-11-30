# Test report — HomeOps Couple Assistant ("Casal")

- **Mode:** full test run (first test of the Casal tab, after the UI pass)
- **Branch:** `feature/couple-assistant-chat`
- **Commit under test:** `67882dd` (`style: keep chat drafts and clear input errors while typing`), after `feb8b59`, `6d965f7`, `3ee7d1d`, `3d9f58a`, `f9bf473`, `39c2770`, `6454802`, `668aa47`, `a2c8ad4`
- **Spec:** `docs/specs/homeops-couple-assistant.md` (decisions approved by Herbert on 2026-11-29)
- **Test cases:** `docs/test-cases/homeops-couple-assistant.md`
- **Date:** 2026-11-30
- **Verdict:** **FAIL** — the chat behaviour is green (138 unit, 81/81 e2e in the full run, 360/412 layout, fake-Anthropic flows), but two real defects are open: **#19 (major)** the default model `claude-sonnet-4-5` reached end-of-life on 2026-11-30, so the documented key-only setup cannot generate replies; and **#20 (minor)** concurrent retries create duplicate assistant replies (new failing test TC-90).

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (win32), 12 GB RAM (shared with another project's test run) |
| Node / npm | v22.12.0 / 11.0.0 |
| Next.js | 15.5.29 (two dev servers: keyed `:3123`, no-key `:3124`, `NEXT_DIST_DIR`-separated) |
| Anthropic | fake Messages server on `:3900` (no real API calls, per spec) |
| SQLite | `data/e2e.db` (keyed), `data/e2e-no-key.db`, Docker volume for `:3001` |
| Playwright | 1.65.1, Pixel 7 profile, global setup warms both apps, 60 s test / 15 s expect |

Port `4545` (Lamp) was never touched.

## Results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **138 passed / 138** (13 files) |
| End-to-end (full run at the handoff) | `npx playwright test` | **81 passed / 81** (11.4 min) |
| Chat suite | `npx playwright test e2e/chat.spec.ts e2e/chat-no-key.spec.ts` | **11 passed / 11** before the added race test |
| Added race test | `npx playwright test e2e/chat.spec.ts` | **TC-90 fails** — 2 assistant replies (#20) |
| Build | `npm run build` + `docker compose -p homelab build` | **Pass** — 11 routes incl. `/casal` and the chat API; container image built (141 s Next build) |
| Mobile layout | TC-80 + QA screenshots | **Pass** — 6 tabs and the composer fit 360/412 |

The e2e total is now **82** (43 tasks + 18 bills + 9 balance + 12 chat): 81 pass, TC-90 fails. QA renumbered the developer's chat TCs from TC-64..TC-74 to **TC-79..TC-89** (they collided with the bills/balance ranges) and added TC-90.

## Traceability

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Navigation and tab | TC-79, TC-80 | Pass |
| AC-2 Happy path | TC-81, TC-86 | Pass |
| AC-3 Validation | TC-82 | Pass |
| AC-4 Missing key | TC-88 | Pass (key-restart half manual/ops) |
| AC-5 API failure | TC-83 | Pass |
| AC-6 Context window | TC-84 | Pass |
| AC-7 Attribution | TC-85, TC-90 | Pass, **Fail (#20)** |
| AC-8 Cross-device sync | TC-86 | Pass |
| AC-9 Delete safety | TC-87 | Pass |
| AC-10 Rate limit | TC-89 | Pass |
| AC-11 Regression | TC-80 + the tasks/bills/balance suites | Pass |
| AC-12 Persistence | TC-91 | Pass (Docker, below) |
| AC-13 Transparency/disclaimer | TC-79 | Pass |

### UI verification (handoff)

- **Six tabs at 360/412:** Início, Rotinas, Contas, Balança, Histórico, Casal; no horizontal overflow; each link > 24 px; the fixed composer sits above the bottom navigation and inside the viewport (TC-80). The Contas dot and Histórico badge still render.
- **Chat screen:** title "Casal"; author bubbles with blue H / purple J / emerald Assistente badges and timestamps; the empty state "Compartilhem algo bom ou frustrante do dia…" with three starters; the fixed input bar with the `2000` counter and both footer notes; the setup banner in no-key mode; the failed-reply block with `Tentar novamente`; the delete confirmation; the delete button only on own messages. The UI pass kept drafts on error and cleared the inline error while typing (TC-82/TC-83).
- **Composer geometry:** the composer top is 678 px and the nav starts at 829 px at 412×915 (gap); after a new message the auto-scroll reaches the document bottom and the newest reply is 51 px above the composer. On the initial load of a 30-message thread the smooth scroll settles ~62 px short of the bottom, so the oldest visible message can sit a few pixels under the composer top — cosmetic, scrollable, noted only.

## AC-12 — persistence across a container restart

The branch image was built and the `homelab` compose project recreated on host port `3001` with the existing `homeops-data` volume; the compose passthrough gave the container the (currently empty) `ANTHROPIC_API_KEY`/`ANTHROPIC_MODEL`, so the app runs in missing-key mode and no real Anthropic call was made.

1. `GET /api/chat/messages` returned 200 and the `ChatMessage` table existed (migration applied at start).
2. Seeded one `HERBERT` message and one `ASSISTANT` reply through the container's Prisma client (`docker exec homeops node -e <script>`), ids `qa-ac12-*`, created at `2026-11-30T11:35:23.238Z` and `2026-11-30T11:35:23.941Z`.
3. `docker restart homeops`; the healthcheck returned healthy.
4. `GET /api/chat/messages` returned both rows with the same author, content and timestamps (`USER OK` / `ASSISTANT OK`).
5. The QA rows were deleted afterwards; the table returned to empty.

The container runs in missing-key mode (`assistantConfigured: false`; the `ANTHROPIC_*` variables are present but empty), so no real Anthropic call was made during this check.

## Issues opened

| # | Severity | Title | Why |
| --- | --- | --- | --- |
| [#19](https://github.com/Herbertph/homelab/issues/19) | **major** | Default assistant model claude-sonnet-4-5 reached end-of-life on 2026-11-30 | `DEFAULT_ASSISTANT_MODEL` is retired today; with a key and no `ANTHROPIC_MODEL` (the documented setup, and the current `.env` has the variable empty) every reply request fails with 404 and no reply is stored. Anthropic recommends `claude-sonnet-5-5`. The fake-backed e2e cannot catch this. |
| [#20](https://github.com/Herbertph/homelab/issues/20) | minor | Two concurrent retries create duplicate assistant replies | The retry route has no in-flight/existing-reply guard; two concurrent retries produce `HERBERT, ASSISTANT, ASSISTANT` (AC-7 invariant), reproduced by TC-90. |

No duplicate issues; #6/#11 remain the previous backlog. #16 (cold-compile flake) is addressed by this branch's test-infra changes — see below.

## Flaky tests / infrastructure

- **TC-18 / cold-compile class (#16):** this branch's `scripts/e2e-server.mjs` now warms page routes **and** API GET/POST routes, and `playwright.config.ts` gives 60 s per test / 15 s per expect. The first full run after a production build passed **81/81**; the balance TC-77 polling assertion (the handoff's timing flake) was given a 12 s timeout by QA and passed. No retries were needed. Comment posted on #16 with the verification.
- **Memory:** the machine was shared with another project's Playwright run; orphaned headless browsers from earlier crashes were cleaned and the Docker app was stopped during the e2e run. No test failure was attributable to memory in the final runs.
- No other flakes observed.

## Spec notes (Analyst)

1. **EOL default model (#19):** assumption 5 says "the current stable Sonnet-class id"; the implementation chose a deprecated id that retired on 2026-11-30. The Analyst should confirm the replacement (`claude-sonnet-5-5`, Anthropic's recommendation) and whether Herbert's plan/keys cover it; the code change is one line.
2. **AC-4 second half is ops:** "after the key is configured and the container restarted, retry produces a normal reply" cannot be automated with the separate keyed/no-key databases; TC-88 covers the missing-key retry, TC-83 the single retry after an API failure. A manual post-deploy check is needed.
3. **Retry idempotency:** the spec does not state what a second retry should do; AC-7 implies one reply. #20 asks for a no-op/409 on a duplicate retry.
4. **Rate-limit semantics:** a 429 does not save the user message (the UI keeps the draft); AC-10 only requires "no assistant reply and no Anthropic call". The behaviour is reasonable but worth stating in the spec.

## Code review

**Correctness.** The pure helpers (`buildAnthropicMessages` cap/order/role mapping, `validateChatInput`, `trimAssistantReply`, `shouldTriggerReply`, the sliding-window limiter) are unit-tested. The API saves the user message before calling Anthropic; missing key and SDK errors return friendly states while preserving the message; the reply is trimmed to 4000 chars; the retry reuses the saved message; the delete route rejects assistant/other-author rows with 403; the rate limiter is a `globalThis` singleton so the POST/retry bundles share the 20/hour budget. Two real defects: the default model is retired (#19) and the retry route is not idempotent under concurrency (#20). Consecutive same-role turns (both residents) are combined by the Anthropic API, so the flat role mapping is valid; the assistant context always ends with the new user message.

**Readability / architecture.** Clean layering: pure `src/lib/chat.ts`, `assistant-*`, `rate-limit`, a `useChat` hook mirroring the other hooks, thin route handlers, small chat components. The e2e is well constructed: a real fake HTTP server (no SDK mock), two app servers for keyed/no-key, DB-level resets for undeletable assistant rows, global setup warming, and separate `NEXT_DIST_DIR`s. The `next.config` `distDir` env and the tsconfig include keep the two dev caches apart.

**Security / privacy.** The API key is read server-side only, never logged, stored or returned (the GET exposes only `assistantConfigured`); validation caps content at 2000/4000; the delete endpoint enforces ownership; no `dangerouslySetInnerHTML`; React escapes message text. No auth is by design (Tailscale household), so anyone on the tailnet can post/delete under either name — the accepted product decision. Messages are stored unencrypted in SQLite and sent to Anthropic on every reply; the UI discloses both (AC-13). The fake server and reset/seed scripts are test-only; the key is not in the image (`.env` is not copied; compose passes it at runtime).

**Performance.** The chat list is fetched whole every 5 s per device; a couple's thread is small, but it grows without pagination — note for the #11 hardening backlog. The Anthropic call is bounded by `max_tokens` 700 and the 30-message context.

**UI pass review.** Only `src/components/chat/*` changed; bubbles, author badges, timestamp, composer/footer alignment, empty/setup/failed states, delete confirmation, draft preservation. Testids and copy preserved (TC-79/80/81/85/87). No behavior change outside the chat components.

## Recommendation

**FAIL** until #19 (major) and #20 (minor, failing TC-90) are addressed. The rest of the feature is solid: 138 unit, 81/81 e2e, 360/412 layout and the restart persistence are green, and the cold-compile infrastructure improvements hold. Handing back to the Front-End Dev with the two issue numbers; the Analyst should confirm the model replacement in the spec (EOL warning).
