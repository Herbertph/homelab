# Test report — HomeOps Couple Assistant ("Casal")

- **Mode:** retest, round 2 (fixes for #19 and #20; the original full run is summarized in History)
- **Branch:** `feature/couple-assistant-chat`
- **Commit under test:** `f9cc63d` (`fix: guard retry generations against concurrent duplicates (#20)`), after `cf80621` (`fix: default to the current Sonnet model (#19)`) and the UI pass up to `67882dd`
- **Spec:** `docs/specs/homeops-couple-assistant.md` (decisions approved by Herbert on 2026-11-29)
- **Test cases:** `docs/test-cases/homeops-couple-assistant.md`
- **Date:** 2026-11-30
- **Verdict:** **PASS** — the two defects from round 1 are fixed and verified: the default model is now `claude-sonnet-5-5` (active) and concurrent retries are guarded (TC-90 passes). Unit 140/140, full e2e 82/82, build green, and the Docker persistence check from round 1 holds (the fixes change no schema). The only remaining item is the real-provider smoke test, which needs a valid `ANTHROPIC_API_KEY` — an ops step for Herbert/Analyst after they confirm the model and plan.

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (win32), 12 GB RAM |
| Node / npm | v22.12.0 / 11.0.0 |
| Next.js | 15.5.29 (two dev servers: keyed `:3123`, no-key `:3124`, `NEXT_DIST_DIR`-separated) |
| Anthropic | fake Messages server on `:3900` (no real API calls, per spec) |
| SQLite | `data/e2e.db` (keyed), `data/e2e-no-key.db`, Docker volume for `:3001` |
| Playwright | 1.65.1, Pixel 7 profile, global setup warms both apps, 60 s test / 15 s expect |

Port `4545` (Lamp) was never touched.

## Retest results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **140 passed / 140** (14 files; 138 + the 2 in-flight guard tests) |
| End-to-end | `npx playwright test` | **82 passed / 82** (8.3 min, no retries) |
| Chat suite | `npx playwright test e2e/chat.spec.ts e2e/chat-no-key.spec.ts` | **12 passed / 12**, including TC-90 |
| Build | `npm run build` | **Pass** (11 routes incl. `/casal` and the chat API) |
| Docker | `docker compose -p homelab build` + up on `:3001` | **Pass** — image rebuilt from `f9cc63d`, healthy; missing-key mode (no key in `.env`) |
| Persistence (AC-12) | round-1 check at `67882dd` | **Pass** — seeded user+assistant rows survived `docker restart` with identical timestamps; the fixes add no migration, so this still holds |

## Issue verification

| Issue | Fix | Verification | Comment |
| --- | --- | --- | --- |
| #19 default model EOL | `cf80621` | `DEFAULT_ASSISTANT_MODEL` is `claude-sonnet-5-5`; Anthropic lists it **Active** (retirement not sooner than 2027-09-28); `.env.example` documents the default. Unit suite passes. | [#19](https://github.com/Herbertph/homelab/issues/19#issuecomment-7279814100) |
| #20 duplicate replies on concurrent retry | `f9cc63d` | `beginChatReply`/`endChatReply` (globalThis Set) wraps the generation; the loser gets a friendly **409** and spends no budget; the rate-limit check runs only for the winner; `finally` releases the id. TC-90 passes (chat 12/12, full 82/82); 2 new unit tests. | [#20](https://github.com/Herbertph/homelab/issues/20#issuecomment-7279814769) |

The issues stay open; merging the pull request closes them.

### Real-provider caveat (ops, not code)

The e2e (by spec) uses the fake Anthropic server and `ANTHROPIC_MODEL=claude-e2e-fake`. The real call with `claude-sonnet-5-5` cannot be exercised here: the `.env` has **no `ANTHROPIC_API_KEY`** (and an empty `ANTHROPIC_MODEL`). After Herbert adds the key and the Analyst confirms the model/plan, rebuild/restart the container and send one message as a smoke test; the app will use `claude-sonnet-5-5` when `ANTHROPIC_MODEL` is empty.

## Traceability

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Navigation and tab | TC-79, TC-80 | Pass |
| AC-2 Happy path | TC-81, TC-86 | Pass |
| AC-3 Validation | TC-82 | Pass |
| AC-4 Missing key | TC-88 | Pass (key-restart half manual/ops) |
| AC-5 API failure | TC-83 | Pass |
| AC-6 Context window | TC-84 | Pass |
| AC-7 Attribution | TC-85, **TC-90** | Pass |
| AC-8 Cross-device sync | TC-86 | Pass |
| AC-9 Delete safety | TC-87 | Pass |
| AC-10 Rate limit | TC-89 | Pass |
| AC-11 Regression | TC-80 + tasks/bills/balance suites | Pass |
| AC-12 Persistence | TC-91 | Pass (Docker, round 1) |
| AC-13 Transparency/disclaimer | TC-79 | Pass |

## Review of the fixes

- **Model (#19):** a one-line constant plus the `.env.example` comment; `assistantConfig` already prefers `ANTHROPIC_MODEL` when set, so operators can pin another model without code changes. Verified against Anthropic's model-status table (`claude-sonnet-5-5` Active).
- **Retry guard (#20):** the guard is on `globalThis`, so the retry route bundle and dev hot reload share it (same pattern as the rate limiter). It is acquired **before** the rate-limit consumption, so a rejected duplicate costs no budget; `finally` releases it on success, API failure, missing key and rate-limited paths. The 409 body uses `errors.form`, which `useChat.retry` already surfaces. In-memory/globalThis means the guard resets on restart (fine, single container) and does not cover multiple containers — out of scope.
- No schema, API-shape or UI changes beyond the 409 handling; the previous round's security/privacy review still applies (key server-only, validation caps, delete ownership guard, no auth by design, disclosure in the footer).

## History — round 1 (`67882dd`, verdict FAIL)

- Full run: 138 unit, 81/81 e2e (before QA's TC-90); 360/412 layout; fake-Anthropic flows; Docker AC-12 passed.
- Findings: **#19 (major)** the default `claude-sonnet-4-5` reached end-of-life on 2026-11-30; **#20 (minor)** concurrent retries created two assistant replies (new TC-90 failing).
- QA renumbered the developer's chat TCs from TC-64..TC-74 to TC-79..TC-89 (range collisions with bills/balance) and added TC-90.
- #16 (cold-compile flake) was addressed by the branch's e2e-server warm-up (pages + API/POST routes) and 60 s/15 s timeouts; the first full run after a production build passed. The balance TC-77 timeout was raised to 12 s and passed.

## Spec notes (Analyst)

1. **Model confirmation:** `claude-sonnet-5-5` is the recommended replacement and is active; the Analyst should confirm cost/availability with Herbert. The real-key smoke test is the post-deploy check.
2. **AC-4 second half** ("key configured + container restarted → retry produces a reply") remains a manual/ops step; the single retry is covered by TC-83.
3. **AC-10 / rate-limit semantics:** a 429 does not save the user message (the UI keeps the draft); the spec only requires no assistant reply and no Anthropic call. The retry 409 is now a second, distinct friendly error.
4. **Retry idempotency:** the spec does not define a duplicate retry; the implementation answers 409. Worth stating in the spec.

## Flaky tests / infrastructure

No flakes in the retest: 82/82 in one run, no retries; the chat suite 12/12. The cold-compile class (#16) remains mitigated by the branch's warm-up and timeouts; the Docker image build completed in ~3 min on the retry (the first attempt was slow under another project's load). Nothing new to file.

## Recommendation

**PASS** for `feature/couple-assistant-chat` (code `f9cc63d`, tests/docs updated in this retest commit). Ready for the reviewer. Remaining work is operational: Herbert adds `ANTHROPIC_API_KEY`, the Analyst confirms `claude-sonnet-5-5` (cost/plan), then rebuild/restart the container and send one real smoke message. #6/#11 remain the minor backlog and #16 is resolved by this branch's e2e infrastructure.
