# Test report — HomeOps App Foundation & Tasks Module (PR 1)

- **Mode:** retest (after the fixes for #1–#5; the full run of this feature is below)
- **Branch:** `feature/homeops-foundation-tasks`
- **Commit under test:** `eb2b430` (`fix: claim task completion atomically…`), after `cd3619b`, `cfade73`, `ae7a96b`, `6bdaa22`
- **Spec:** `docs/specs/homeops-foundation-tasks.md` (approved by the product owner on 2026-11-29)
- **Test cases:** `docs/test-cases/homeops-foundation-tasks.md`
- **First run:** 2026-11-29 at `cbbc68e` (verdict FAIL) — history at the end of this document
- **Retest:** 2026-11-29 at `eb2b430`
- **Verdict:** **PASS** — all 17 acceptance criteria pass, the full suite is green, build and container are healthy. One minor issue (#6, failure-path only) is open as backlog; no critical or major issue.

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

## Retest results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **43 passed / 43** |
| End-to-end | `npx playwright test` | **39 passed / 39** |
| Focused e2e | `npx playwright test e2e/ui.spec.ts` | **9 passed / 9** |
| Race stress | `npx playwright test -g TC-37 --repeat-each=3` | **3 passed** (30 concurrent pairs, 0 duplicates) |
| Build | `npm run build` | **Pass** (typecheck + static generation, 10 routes) |

The Docker image, container health, `restart: unless-stopped`, port `3210` and restart persistence (AC-15/AC-16) were verified in the full run at `cbbc68e`. The fixes changed only UI/API code — no Dockerfile, dependency or migration changes — and `npm run build` passes on the current commit, so the deploy checks were not re-run.

No test needed a retry. The 39-test suite ran twice at this commit (focused `ui.spec.ts` and the full suite) with the same result.

## Issue verification

| Issue | Fix commit | Test | Verification | Comment |
| --- | --- | --- | --- | --- |
| #1 focus escapes the profile dialog | `cfade73` | TC-36 | 6 consecutive `Tab` presses all stay inside the picker; the background is no longer reachable. New shared `useFocusTrap` hook. | [#1](https://github.com/Herbertph/homelab/issues/1#issuecomment-7260337970) |
| #2 focus lost when a modal closes | `cd3619b` | TC-40 | After choosing Herbert the active element is the header profile button and the first `Tab` lands on a control; `Escape` on the sheet returns focus to the FAB. Deleted-card triggers fall back to the FAB. | [#2](https://github.com/Herbertph/homelab/issues/2#issuecomment-7260338278) |
| #3 WCAG AA contrast | `6bdaa22` | TC-41 | `oklch(0.66 0.015 286)` on `#09090b` = **6.37:1** for the 11 px caption and the 12 px “SEMANAL ·” prefix (was 4.12:1). | [#3](https://github.com/Herbertph/homelab/issues/3#issuecomment-7260338596) |
| #4 invalid list markup | `ae7a96b` | TC-42 | Task list is `ul > li > article`; animation moved to the `li`, spacing unchanged. | [#4](https://github.com/Herbertph/homelab/issues/4#issuecomment-7260338902) |
| #5 duplicate next occurrence | `eb2b430` | TC-37 | Conditional `updateMany` claim; **40 concurrent pairs** (4 runs × 10) produced exactly one next occurrence each. Server logs show one `POST …/complete` pair and one created occurrence per pair. | [#5](https://github.com/Herbertph/homelab/issues/5#issuecomment-7260339251) |

The issues stay open; merging the pull request closes them, as agreed with the developer.

## New issue opened in the retest

| # | Severity | Title | Why |
| --- | --- | --- | --- |
| [#6](https://github.com/Herbertph/homelab/issues/6) | minor | Completion writes are no longer atomic with recurrence generation | The #5 fix replaced `$transaction([update, create])` with a conditional `updateMany` plus a separate `create`. The race is fixed, but a failure between the two writes now leaves a completed task without its next occurrence. Failure-path only; no normal-path impact. Suggested fix: keep the conditional claim and the create inside one interactive `$transaction` (SQLite serialises writers, so the second request still sees `count = 0`). |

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
| AC-7 "Peguei" | TC-16, TC-17 | Pass |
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

### Interface verification after the fixes

- **360 × 800 / 800 × 1024 / 1400 × 900:** no horizontal overflow; header, banner, cards, badge, nav and FAB inside the viewport; FAB above the nav; desktop column stays at `max-w-md`; sheet fits the viewport. Fresh screenshots taken at all three widths.
- **Sheet:** fully opaque at rest (the earlier ghosting was a screenshot taken mid-animation), title autofocused with the amber ring, focus trapped, `Escape` closes and restores focus.
- **Keyboard:** the focus ring is the 2 px amber outline; after choosing a profile with the **mouse**, the header profile chip receives programmatic focus and Chrome paints the amber ring. This is a visual side effect of the #2 fix, not a defect — noted for the designer.
- **Rotinas:** the brighter `zinc-500` also affects the active filter border and placeholders; both look intentional and remain legible.

## Review of the fixes

- **`src/hooks/useFocusTrap.ts`** (new): one hook for modal containment; capture-phase `keydown`, Escape routed through a ref so the caller's callback stays current, focusable list filtered by `tabindex >= 0` and visibility. The sheet keeps its `autoFocus` on the title; the hook only focuses the first control when focus is outside. The profile gate uses the same hook, so #1 and the sheet share one implementation instead of two traps.
- **`src/components/task-sheet.tsx`**: the manual `handleKeyDown` trap is gone; the provider remembers the trigger and restores it in `AnimatePresence onExitComplete`, with a FAB fallback when the trigger was deleted (e.g. closing after a delete). Correct and simpler than before.
- **`src/components/profile-gate.tsx`**: the cleanup effect focuses the active profile button on close. Reasonable, since the gate has no trigger of its own.
- **`src/components/task-list.tsx` / `task-card.tsx`**: `li` now owns the layout animation; `TaskCard` is a plain `article`. No prop or role changes; `getByRole('button', …)` locators still work.
- **`src/app/globals.css`**: a single token override lifts every `zinc-500` use. Verified that the change only affects text/placeholder/icon/border uses listed in `src/`, not layout.
- **`src/app/api/tasks/[id]/complete/route.ts`**: the conditional claim is the right concurrency primitive; the remaining gap is the transaction split (#6). The response contract is unchanged (`{ task, next }`), so the client and AC-9/AC-10 are unaffected.

Security and performance are unchanged by the fixes: no new dependencies, no new input surface, no new queries in a hot path.

## Remaining notes

1. **#6** (minor, backlog): completion and recurrence generation should commit atomically again.
2. **Spec issues** carried from the full run: FR-7 should say “due today, overdue or undated”; AC-16's browser install prompt is not automatable; AC-10's legacy row without `nextDueDate` is only reachable through a direct DB write (covered by unit test TC-21).
3. **Hardening backlog** (not defects): no security headers in `next.config.ts`, no rate limiting, no pagination on `GET /api/tasks`, and `npm audit` still reports 5 high + 1 moderate in build/dev tooling (Prisma CLI and Next's bundled PostCSS) — none reachable at runtime; plan a reviewed Next/Prisma upgrade instead of `npm audit fix --force`.
4. **Dead code**: `activeProfileLabel()` in `src/components/profile.tsx` is exported and unused.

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

Ready to move on: every acceptance criterion has a passing test, the suite and build are green, and the deploy path is verified. The only open item is the failure-path atomicity in #6 (minor backlog); it does not block the feature. Merge closes #1–#5.
