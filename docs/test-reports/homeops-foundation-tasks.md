# Test report — HomeOps App Foundation & Tasks Module (PR 1)

- **Mode:** retest, round 4 (review suggestions #13–#14)
- **Branch:** `fix/review-suggestions`
- **Commit under test:** `f63d062` (`fix: allow pinch-zoom by dropping viewport maximumScale (#14)`), after `528982f` (#13), based on `main` at `8a8fc31`
- **Spec:** `docs/specs/homeops-foundation-tasks.md` (approved by the product owner on 2026-11-29)
- **Test cases:** `docs/test-cases/homeops-foundation-tasks.md`
- **History:** full run 2026-11-29 at `cbbc68e` (FAIL) → retest at `eb2b430` (PASS, #1–#5) → retest at `ac692c7` (PASS, #8–#10, merged as PR #12) → this round at `f63d062` (#13–#14)
- **Verdict:** **PASS** — all 17 acceptance criteria pass, 43 unit and 43 e2e tests are green, the build passes, and the mobile layout holds at 360/412 with pinch-zoom enabled. Only minor backlog remains open (#6 failure-path atomicity, #11 hardening); no critical or major issue.

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (win32) |
| Node | v22.12.0 |
| npm | 11.0.0 |
| Next.js | 15.5.29 (App Router) |
| SQLite | local `data/e2e.db` for Playwright, `/app/data/homeops.db` in Docker |
| Playwright | 1.65.1, Pixel 7 profile, own dev server on `127.0.0.1:3123` |
| Docker | 29.0.1, isolated compose project `homeops-qa`, host port `3210` |

Port `4545` (the hosted HomeOps instance) was never touched.

## Round 4 results (`f63d062`)

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **43 passed / 43** |
| End-to-end | `npx playwright test` | **43 passed / 43** (42 previous + TC-47) |
| Focused e2e | `npx playwright test e2e/ui.spec.ts e2e/metadata.spec.ts` | **10 passed / 10** |
| Mobile widths | TC-34 at 360/412/800/1400 | **Pass** — no horizontal overflow; fresh screenshots for 412 and 360 |
| Viewport meta | rendered `<meta name="viewport">` | `width=device-width, initial-scale=1, viewport-fit=cover` — no `maximum-scale`, no `user-scalable=no` |
| Pinch-zoom | CDP pinch, scale factor 2.4 | `visualViewport.scale` 1 → **2.4**; shell still reachable |
| Dead code | `grep activeProfileLabel` + build | **No matches**; `PROFILE_LABELS` still used by avatar/header/gate/card |
| Build | `npm run build` | **Pass** (typecheck + static generation, 10 routes) |

The Docker image, container health, `restart: unless-stopped` and restart persistence (AC-15/AC-16) were verified in the full run at `cbbc68e`; the commits since touch UI metadata and dead code only — no Dockerfile, dependency or migration changes — and the build passes, so the deploy checks were not re-run.

### iOS Safari auto-zoom trade-off (non-blocking)

Removing `maximum-scale` re-enables iOS Safari's input auto-zoom: the sheet's fields use `text-sm` (14 px), so focusing Título/Descrição on an iPhone zooms the page until the field is blurred. This is the accepted accessibility trade-off of #14 — blocking pinch-zoom for everyone is worse than a transient zoom on focus. If it becomes annoying, set the form controls to 16 px (`text-base`) in `task-sheet.tsx`; no spec change or blocker.

## Round 4 issue verification

| Issue | Fix commit | Test / check | Verification |
| --- | --- | --- | --- |
| #13 remove dead `activeProfileLabel` | `528982f` | TC-48 | The export and its `PROFILE_LABELS` import are gone; no reference remains anywhere in `src/`; unit and build pass. |
| #14 allow pinch-zoom | `f63d062` | TC-47 | `maximumScale` removed from `layout.tsx`; the rendered meta has no `maximum-scale`/`user-scalable=no`; a synthesized pinch raises `visualViewport.scale` from 1 to 2.4; 360/412 layouts unchanged. |

The issues stay open; merging the pull request closes them.

## Round 3 results (`ac692c7`)

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **43 passed / 43** |
| End-to-end | `npx playwright test` | **42 passed / 42** (39 previous + TC-43/44/45; TC-45 added by QA) |
| Claim guards | `npx playwright test e2e/api-guards.spec.ts --repeat-each=3` | **9 passed / 9** (3 repetitions; 30 concurrent claim/complete pairs, no resurrection) |
| Build | `npm run build` | **Pass** (typecheck + static generation, 10 routes) |
| Clean clone | `git clone --branch fix/review-should-fixes` + `cp .env.example .env` | **Pass** — template present/tracked, copy succeeds, `.env` stays ignored |
| `.gitignore` | `git check-ignore -v .env.example` / `.env` | `.env.example` not ignored; `.env` ignored by line 23 |

The Docker image, container health, `restart: unless-stopped` and restart persistence (AC-15/AC-16) were verified in the full run at `cbbc68e`; the commits since then touch UI/API, tests and repo setup only — no Dockerfile, dependency or migration changes — and the build passes, so the deploy checks were not re-run.

## Round 3 issue verification

| Issue | Fix commit | Test / check | Verification |
| --- | --- | --- | --- |
| #8 TC-19 hard-codes dates | `ac692c7` | TC-19 | The due date is now `now + 3 days` (minute-aligned, São Paulo) and the assertion is `previous due + 7 days`; the test no longer rots after 2026-12-07. TC-19 passes. |
| #9 `.env.example` missing | `b72bd6f` | TC-46 | `!.env.example` added after `.env.*`; the file is tracked and a clean clone contains it, `cp .env.example .env` works, and the copied `.env` stays ignored. Template holds `DATABASE_URL` and `TZ`. |
| #10 claim race can resurrect | `2c5e095` | TC-43, TC-44, TC-45 | The claim is now a conditional `updateMany({ where: { id, status: { in: [PENDENTE, EM_ANDAMENTO] } } })`; a completed task gets 409 and stays completed, a nonexistent id gets 404, and 30 concurrent claim/complete pairs never left a resurrected task. |

The #8–#10 issues were closed by the merge of PR #12.

## Round 2 results (`eb2b430`)

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **43 passed / 43** |
| End-to-end | `npx playwright test` | **39 passed / 39** |
| Focused e2e | `npx playwright test e2e/ui.spec.ts` | **9 passed / 9** |
| Race stress | `npx playwright test -g TC-37 --repeat-each=3` | **3 passed** (30 concurrent pairs, 0 duplicates) |
| Build | `npm run build` | **Pass** (typecheck + static generation, 10 routes) |

The Docker image, container health, `restart: unless-stopped`, port `3210` and restart persistence (AC-15/AC-16) were verified in the full run at `cbbc68e`. No test needed a retry in either round.

## Round 2 issue verification

| Issue | Fix commit | Test | Verification | Comment |
| --- | --- | --- | --- | --- |
| #1 focus escapes the profile dialog | `cfade73` | TC-36 | 6 consecutive `Tab` presses all stay inside the picker; the background is no longer reachable. New shared `useFocusTrap` hook. | [#1](https://github.com/Herbertph/homelab/issues/1#issuecomment-7260337970) |
| #2 focus lost when a modal closes | `cd3619b` | TC-40 | After choosing Herbert the active element is the header profile button and the first `Tab` lands on a control; `Escape` on the sheet returns focus to the FAB. Deleted-card triggers fall back to the FAB. | [#2](https://github.com/Herbertph/homelab/issues/2#issuecomment-7260338278) |
| #3 WCAG AA contrast | `6bdaa22` | TC-41 | `oklch(0.66 0.015 286)` on `#09090b` = **6.37:1** for the 11 px caption and the 12 px “SEMANAL ·” prefix (was 4.12:1). | [#3](https://github.com/Herbertph/homelab/issues/3#issuecomment-7260338596) |
| #4 invalid list markup | `ae7a96b` | TC-42 | Task list is `ul > li > article`; animation moved to the `li`, spacing unchanged. | [#4](https://github.com/Herbertph/homelab/issues/4#issuecomment-7260338902) |
| #5 duplicate next occurrence | `eb2b430` | TC-37 | Conditional `updateMany` claim; **40 concurrent pairs** (4 runs × 10) produced exactly one next occurrence each. Server logs show one `POST …/complete` pair and one created occurrence per pair. | [#5](https://github.com/Herbertph/homelab/issues/5#issuecomment-7260339251) |

The round-2 issues (#1–#5) were closed by the merge of PR #7.

## Open issues after round 4

| # | Severity | Title | Why |
| --- | --- | --- | --- |
| [#6](https://github.com/Herbertph/homelab/issues/6) | minor | Completion writes are no longer atomic with recurrence generation | The #5 fix replaced `$transaction([update, create])` with a conditional `updateMany` plus a separate `create`. The race is fixed, but a failure between the two writes now leaves a completed task without its next occurrence. Failure-path only; no normal-path impact. Suggested fix: keep the conditional claim and the create inside one interactive `$transaction` (SQLite serialises writers, so the second request still sees `count = 0`). |
| [#11](https://github.com/Herbertph/homelab/issues/11) | minor | Hardening backlog: security headers, rate limiting and reviewed dependency upgrade | Carried from the review (S-4) and unchanged by this branch: no security headers, no rate limiting, unpaginated `GET /api/tasks`, and `npm audit` findings confined to build/dev tooling. Track, do not block. |

No regression was found in the rest of the app.

## Traceability (current state)

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Profile picker | TC-1, TC-2, TC-36 | Pass |
| AC-2 Profile switcher | TC-3, TC-4, TC-5 | Pass |
| AC-3 Create a task | TC-6 | Pass |
| AC-4 Create validation | TC-7..TC-10 | Pass |
| AC-5 Edit and delete | TC-11, TC-12 | Pass |
| AC-6 Urgent banner | TC-13..TC-15 | Pass |
| AC-7 "Peguei" | TC-16, TC-17, TC-43, TC-44, TC-45 | Pass |
| AC-8 "Concluir" one-off | TC-18 | Pass |
| AC-9 Recurring completion | TC-19, TC-37 | Pass |
| AC-10 Recurring edge cases | TC-20, TC-21 | Pass |
| AC-11 Filters and empty states | TC-22..TC-24 | Pass |
| AC-12 Navigation badge | TC-25, TC-26 | Pass |
| AC-13 Cross-device sync | TC-27, TC-28 | Pass |
| AC-14 Delete safety | TC-29 | Pass |
| AC-15 Persistence after restart | TC-30 | Pass (Docker, full run) |
| AC-16 PWA and Docker run | TC-31, TC-32 | Pass (manifest automated, container full run) |
| AC-17 Contas placeholder | TC-33 | Pass |
| Interface quality (mockups 01/02/04) | TC-34, TC-35, TC-38..TC-42 | Pass |
| Repository setup (review S-2) | TC-46 | Pass (clean clone) |
| Accessibility (review R-2) | TC-47 | Pass |
| Review cleanup (review R-1) | TC-48 | Pass |

### Interface verification after the fixes

- **360 × 800 / 800 × 1024 / 1400 × 900:** no horizontal overflow; header, banner, cards, badge, nav and FAB inside the viewport; FAB above the nav; desktop column stays at `max-w-md`; sheet fits the viewport. Fresh screenshots taken at all three widths.
- **Sheet:** fully opaque at rest (the earlier ghosting was a screenshot taken mid-animation), title autofocused with the amber ring, focus trapped, `Escape` closes and restores focus.
- **Keyboard:** the focus ring is the 2 px amber outline; after choosing a profile with the **mouse**, the header profile chip receives programmatic focus and Chrome paints the amber ring. This is a visual side effect of the #2 fix, not a defect — noted for the designer.
- **Rotinas:** the brighter `zinc-500` also affects the active filter border and placeholders; both look intentional and remain legible.

## Review of the fixes

**Round 2 (`eb2b430`):**

- **`src/hooks/useFocusTrap.ts`** (new): one hook for modal containment; capture-phase `keydown`, Escape routed through a ref so the caller's callback stays current, focusable list filtered by `tabindex >= 0` and visibility. The sheet keeps its `autoFocus` on the title; the hook only focuses the first control when focus is outside. The profile gate uses the same hook, so #1 and the sheet share one implementation instead of two traps.
- **`src/components/task-sheet.tsx`**: the manual `handleKeyDown` trap is gone; the provider remembers the trigger and restores it in `AnimatePresence onExitComplete`, with a FAB fallback when the trigger was deleted (e.g. closing after a delete). Correct and simpler than before.
- **`src/components/profile-gate.tsx`**: the cleanup effect focuses the active profile button on close. Reasonable, since the gate has no trigger of its own.
- **`src/components/task-list.tsx` / `task-card.tsx`**: `li` now owns the layout animation; `TaskCard` is a plain `article`. No prop or role changes; `getByRole('button', …)` locators still work.
- **`src/app/globals.css`**: a single token override lifts every `zinc-500` use. Verified that the change only affects text/placeholder/icon/border uses listed in `src/`, not layout.
- **`src/app/api/tasks/[id]/complete/route.ts`**: the conditional claim is the right concurrency primitive; the remaining gap is the transaction split (#6). The response contract is unchanged (`{ task, next }`), so the client and AC-9/AC-10 are unaffected.

**Round 3 (`ac692c7`):**

- **`src/app/api/tasks/[id]/claim/route.ts`** (#10): a single conditional `updateMany({ where: { id, status: { in: [PENDENTE, EM_ANDAMENTO] } } })` replaces the check-then-update. A completion landing in the window leaves `claimed.count = 0`, so the route answers 409 and never overwrites `CONCLUIDA`. The 404 path is preserved by the follow-up `findUnique`. The route returns 200 with the stored row even if a completion lands between the write and the read — a harmless narrow case; the 5 s poll corrects the UI.
- **`e2e/api-guards.spec.ts`** (new): the sequential 409 guard and the 10-attempt claim/complete race. QA added TC-45 (404 for a nonexistent id) because the refactor touched that path; all three run in the full suite and the file passed three consecutive repetitions.
- **`.gitignore` / `.env.example`** (#9): `!.env.example` is ordered after `.env.*`, the template contains exactly `DATABASE_URL` and `TZ`, and the clean-clone check confirms the README step works while the real `.env` stays ignored.
- **`e2e/tasks.spec.ts` TC-19** (#8): the due date is computed as `now + 3 days`, minute-aligned via `setSeconds(0, 0)`, formatted with the shared `toDateTimeLocalValue` and asserted as `previous due + 7 days`. Time-zone independent (both sides are absolute instants) and no longer rots after 2026-12-07. Reusing the production formatter keeps the input format in sync with the component.

**Round 4 (`f63d062`):**

- **`src/components/profile.tsx`** (#13): `activeProfileLabel` and the then-unused `PROFILE_LABELS` import are removed; `PROFILE_LABELS` remains the single source for the components that render names. No behavior change and no test relied on the export.
- **`src/app/layout.tsx`** (#14): `maximumScale: 1` is dropped, leaving `width`, `initialScale` and `viewportFit` intact. The new `e2e/metadata.spec.ts` asserts the rendered meta and performs a real synthesized pinch (CDP, `gestureSourceType: "default"`), which is what distinguishes "the attribute is gone" from "the page actually zooms"; `visualViewport.scale` went from 1 to 2.4. `TC-34` now also checks 412 px, the Pixel 7 width used by the rest of the suite.

Security and performance are unchanged by the fixes: no new dependencies, no new input surface, no new queries in a hot path.

## Remaining notes

1. **#6** (minor, backlog): completion and recurrence generation should commit atomically again.
2. **#11** (minor, backlog): security headers, rate limiting, paginated `GET /api/tasks`, and a reviewed Next/Prisma upgrade for the build-tooling audit findings.
3. **Spec issues** carried from the full run: FR-7 should say “due today, overdue or undated”; AC-16's browser install prompt is not automatable; AC-10's legacy row without `nextDueDate` is only reachable through a direct DB write (covered by unit test TC-21).
4. **iOS Safari auto-zoom trade-off** (non-blocking): 14 px sheet fields zoom on focus now that `maximum-scale` is gone; see the round 4 note.
5. **PR closing keywords:** there is no pull request for `fix/review-suggestions` yet. The PR **must** contain `Closes #13` and `Closes #14` — the repo uses squash merges, so GitHub closes issues from the PR body, not from the per-commit `(#n)` references.

## History — full run at `cbbc68e` (verdict FAIL)

The first full test run covered all 17 ACs with 43 unit tests and 39 e2e tests. It found five minor defects, all since fixed and re-verified:

| # | Defect | Found by | Fixed in |
| --- | --- | --- | --- |
| 1 | Keyboard focus escaped the first-use profile dialog | TC-36 | `cfade73` |
| 2 | Closing a modal lost focus and swallowed the next `Tab` | TC-40 | `cd3619b` |
| 3 | Secondary labels at 4.12:1, below WCAG AA | TC-41 | `6bdaa22` |
| 4 | Task cards were direct children of the `ul` | TC-42 | `ae7a96b` |
| 5 | Simultaneous completions created duplicate occurrences | TC-37 | `eb2b430` |

No acceptance criterion failed in the full run either; the FAIL verdict came from the red suite. The failures were deterministic except TC-37, whose race fired in 2 of 15 concurrent pairs across runs.

## Recommendation

**PASS** for `fix/review-suggestions`. Every acceptance criterion has a passing test, 43 unit and 43 e2e tests pass, the build is green, and the mobile layout holds at 360/412/800/1400 with pinch-zoom enabled. The only open items are minor backlog (#6, #11) and the iOS auto-zoom trade-off; none blocks the merge.

**PR checklist (required before opening):**

- [ ] Open the pull request from `fix/review-suggestions` into `main`.
- [ ] The PR body contains `Closes #13` and `Closes #14` — the repo uses squash merges, so GitHub closes issues from the PR body, not from the per-commit `(#n)` references.
- [ ] The branch carries this round's report and test-case update (included in this retest commit).
