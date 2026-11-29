# Test report — HomeOps App Foundation & Tasks Module (PR 1)

- **Mode:** full test run (first test of the feature, after the UI/UX pass)
- **Branch:** `feature/homeops-foundation-tasks`
- **Commit under test:** `cbbc68e` (`style: polish the task sheet, filters and keyboard focus`, on top of `908e90e` and `27745e7`)
- **Spec:** `docs/specs/homeops-foundation-tasks.md` (approved by the product owner on 2026-11-29)
- **Test cases:** `docs/test-cases/homeops-foundation-tasks.md`
- **Date:** 2026-11-29
- **Verdict:** **FAIL** — every acceptance criterion is covered and passes, but four automated accessibility checks fail and one race condition was reproduced. All findings are `severity: minor` (no acceptance criterion fails); the suite must go green before the branch moves on.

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

Port `4545` (the hosted HomeOps instance) was not touched. The Playwright server and the QA container used their own ports and database.

## Results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **43 passed / 43** (5 files; the 42 developer tests + TC-21) |
| End-to-end | `npx playwright test` | **35 passed / 39** — 4 failed, all in `e2e/ui.spec.ts` |
| Build | `npm run build` (`prisma generate && next build`) | **Pass** (typecheck + static generation; 10 routes) |
| Docker build | `docker compose -p homeops-qa build` | **Pass** |
| Docker run | `HOMEOPS_PORT=3210 docker compose -p homeops-qa up -d` | **Pass** — healthy, `GET /inicio` → 200, restart policy `unless-stopped` |
| Restart persistence | `docker compose -p homeops-qa restart` | **Pass** — seeded task still present after restart |

No test needed the 2-retry allowance. The four failures reproduce on every run (they are product defects, not flakes). TC-37 is a probabilistic race check — see “Probabilistic test”.

## Traceability

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Profile picker | TC-1, TC-2, TC-36 | Pass, Pass, **Fail (#1)** |
| AC-2 Profile switcher | TC-3, TC-4, TC-5 | Pass |
| AC-3 Create a task | TC-6 | Pass |
| AC-4 Create validation | TC-7, TC-8, TC-9, TC-10 | Pass |
| AC-5 Edit and delete | TC-11, TC-12 | Pass |
| AC-6 Urgent banner | TC-13, TC-14, TC-15 | Pass |
| AC-7 "Peguei" | TC-16, TC-17 | Pass |
| AC-8 "Concluir" one-off | TC-18 | Pass |
| AC-9 Recurring completion | TC-19, TC-37 | Pass, **Fail (#5)** (probabilistic) |
| AC-10 Recurring edge cases | TC-20, TC-21 | Pass |
| AC-11 Filters and empty states | TC-22, TC-23, TC-24 | Pass |
| AC-12 Navigation badge | TC-25, TC-26 | Pass |
| AC-13 Cross-device sync | TC-27, TC-28 | Pass |
| AC-14 Delete safety | TC-29 | Pass |
| AC-15 Persistence after restart | TC-30 | Pass (Docker, manual) |
| AC-16 PWA and Docker run | TC-31, TC-32 | Pass (manifest automated, container manual) |
| AC-17 Contas placeholder | TC-33 | Pass |
| Interface quality (mockups 01/02/04) | TC-34, TC-35, TC-38, TC-39, TC-40, TC-41, TC-42 | Pass, Pass, Pass, Pass, **Fail (#2)**, **Fail (#3)**, **Fail (#4)** |

### What was verified beyond the ACs

- **Three widths (360 × 800, 800 × 1024, 1400 × 900):** no horizontal overflow; header, urgent banner, cards, badge, bottom nav and FAB all visible and inside the viewport; the FAB never overlaps the nav; on tablet/desktop the app stays in the centred `max-w-md` column and the sheet fits the viewport. Screenshots captured for Início and the sheet at each width.
- **Keyboard:** the sheet opens from the FAB with `Enter`, starts on the title, keeps focus trapped through two full Tab cycles, shows the 2 px amber focus ring on buttons/links and closes with `Escape`. The Rotinas tablist supports arrows/Home/End.
- **Robustness:** 120-character titles with accents, emoji and an `<img onerror>` payload render as literal text, inject no element, trigger no dialog and cause no overflow.
- **Sync:** two isolated browser contexts converge on focus and through the 5 s poll in both directions (new task, claim).
- **Docker:** migrations run at start, the volume survives a restart, the healthcheck passes.

## Issues opened

| # | Severity | Title |
| --- | --- | --- |
| [#1](https://github.com/Herbertph/homelab/issues/1) | minor | Keyboard focus escapes the first-use profile dialog |
| [#2](https://github.com/Herbertph/homelab/issues/2) | minor | Closing a modal overlay loses keyboard focus and swallows the next Tab |
| [#3](https://github.com/Herbertph/homelab/issues/3) | minor | Secondary labels fall below WCAG AA contrast on the dark background |
| [#4](https://github.com/Herbertph/homelab/issues/4) | minor | Task list renders articles directly inside the `ul` instead of list items |
| [#5](https://github.com/Herbertph/homelab/issues/5) | minor | Simultaneous complete requests create duplicate next occurrences |

No critical or major issue was found. No existing issue was duplicated.

## Failure details

### #1 — profile gate leaks keyboard focus (TC-36)

`ProfileGate` renders `role="dialog" aria-modal="true"` but does not trap focus or make the background inert. On a fresh profile, the first `Tab` focuses the “HomeOps” header link behind the overlay; later presses reach the profile switcher, nav links and FAB. Pointer users are unaffected.

### #2 — focus is not restored when an overlay closes (TC-40)

After choosing a profile, `document.activeElement` is `BODY` and the first `Tab` is swallowed; after closing the sheet with `Escape`, focus is again on `BODY` instead of the FAB that opened it. The sheet has a working trap (`TC-35` passes) but no restore; the gate has neither.

### #3 — secondary labels fail WCAG AA (TC-41)

`text-zinc-500` on the `#09090b` background measures **4.12:1**, below the 4.5:1 minimum for normal-size text. Affected: the Rotinas/Histórico caption (“Recorrentes · n tarefas”, 11 px) and the recurrence prefix in cards (“SEMANAL ·”, 12 px), plus the sheet’s “Agora: …” line.

### #4 — invalid list markup (TC-42)

`src/components/task-list.tsx` renders `<TaskCard>` (a `motion.article`) directly inside `<ul>`; the browser reports 0 `<li>` items in the task list. The bottom navigation uses the correct `ul > li` pattern.

### #5 — duplicate next occurrence on concurrent completion (TC-37)

`POST /api/tasks/[id]/complete` reads the task with `findUnique` and then writes with `$transaction([update, create])`. Two simultaneous requests both pass the `status === 'CONCLUIDA'` guard and both insert an occurrence. Observed: 2 of 15 concurrent pairs across local runs produced two identical `PENDENTE` rows with the same `nextDueDate` (1 completed + 2 open instead of 1 + 1). Reachable when both phones tap “Concluir” on the same occurrence at the same moment.

## Probabilistic test

`TC-37` fires two concurrent `complete` requests, resets the data and repeats 10 times. It **passed in the final full run** because the race window did not open in any of the 10 pairs; it failed in earlier runs (once on the first pair, once at pair 4). It is not a flaky test in the usual sense — the product is nondeterministic; a green run does not prove the race is fixed. The defect is tracked as #5 with the observed duplicate rows. If a deterministic regression test is wanted, it needs a server-side hook (e.g. an injectable delay between read and write) rather than more client-side retries.

## Spec issues

1. **FR-7 vs AC-3 — undated tasks.** FR-7 says Início lists “open tasks due today or overdue”, but a one-off task created through the sheet has no `nextDueDate`, so by the letter of FR-7 it would never be listed; AC-3 requires the created task to appear in the lists. The implementation treats every undated open task as “today” (`isDueTodayOrOverdue`), which is consistent with AC-3 and documented in `CLAUDE.md`. **FR-7 should read “due today, overdue or undated”.** Behavior is accepted; wording needs analyst confirmation.
2. **AC-16 “the browser offers Install app”.** Not automatable in headless Chromium and depends on browser/OS installability rules (and whether a service worker is required on the target Android version, which the spec puts out of scope). The manifest contract and icons are verified; a real-device install remains a manual check.
3. **AC-10 second half (recurring task without `nextDueDate`).** The UI and API cannot create such a row (validation requires a due date when `isRecurring` is true), so the “legacy/imported data” case is only reachable through a direct DB write. It is covered at the unit level (TC-21 on `planCompletion`), not end-to-end.

None of these blocks the feature; item 1 should be folded into the spec before PR 2 touches the same filters.

## Code review

Reviewed `git diff main...HEAD` (73 files) with the five-axis checklist, focusing on the three UI/UX commits and the task/API paths.

**Correctness.** The pure modules (`recurrence`, `completion`, `filters`, `validation`, `dates`) are small, well-named and fully unit-tested; boundary cases (120/500 characters, monthly clamping, DST-free São Paulo day bounds, `previousDue == completedAt`) are covered. The API validates at the boundary and merges `PATCH` over the stored row, so unknown fields (e.g. `status`, `completedAt`) cannot be mass-assigned. Deletion of an absent task returns 404; completing an already-completed task returns the same row without creating anything. Issues #1–#5 are the defects found.

**Readability.** Clear naming, no dead conditionals, comments explain intent (e.g. why undated tasks belong to Início). `TaskSheet` is 471 lines and dense but cohesive; `ASSIGNEE_CHOICES` reorders `ASSIGNEES` for display only — acceptable, though a single exported `assigneeChoices` in `types.ts` would remove the chance of drift. `activeProfileLabel()` in `src/components/profile.tsx` is exported and unused — dead code, safe to delete.

**Architecture.** Business rules stay in `src/lib/*` with no Prisma/React imports, as `CLAUDE.md` requires. `useTasks` centralises polling and mutations; `TaskSheetProvider` owns the sheet. No circular imports. The shared-modal gap behind #1/#2 suggests extracting a small `useModalFocus`/`Modal` primitive so the gate and the sheet share trap + restore behavior instead of growing two implementations.

**Security.** No `innerHTML`/`eval`; all user text goes through React escaping (verified by TC-38). Prisma parameterises every query. Input is capped (title 120, description 500) and enum-checked; malformed JSON returns 400. `refetch`/mutation errors are mapped to generic pt-BR messages. Secrets are not in the repo (`.env` is gitignored, no keys in code). No auth is by design for a private Tailscale deployment — note that anyone on the tailnet can read and change the household data, which matches the product decision. **Hardening gaps to schedule, not defects:** no `headers()` in `next.config.ts` (CSP, `X-Content-Type-Options`, `X-Frame-Options`), no rate limiting, and no pagination on `GET /api/tasks`. `npm audit` reports 5 high + 1 moderate, all in build/dev tooling (`prisma` CLI → `deepmerge-ts`/`effect`; Next’s bundled `postcss`); none is reachable from request handling, and `npm audit fix --force` would jump Next 15→16 and Prisma 6→7 — do not apply it blindly; plan a reviewed upgrade.

**Performance.** The 5 s poll fetches the whole task list; at two-person scale this is fine, but it grows without bound (history rows are never archived). The mutation paths refetch instead of using the API response — acceptable and simple. No N+1 patterns. No unnecessary `useCallback`/`useMemo` issues.

**Tests.** The new suite maps every AC to at least one test and names tests with their TC/AC IDs. `docs/test-cases/` records preconditions, exact data and traceability. The E2E suite uses roles/labels rather than CSS. Deterministic seeds go through the public API; behaviour under test goes through the UI.

## Explorer notes

- Rapid repeat of `Concluir` from the UI is guarded by the `busy` state; the server-side race (#5) is the remaining exposure.
- Closing the sheet by the backdrop discards the draft without confirmation — standard bottom-sheet behaviour, not filed.
- A 120-character single-word title wraps with `break-words` instead of overflowing.
- The `×` dismissal is per mount, so a soft navigation back to Início within the session keeps it hidden — consistent with “current page session”, not filed.
- The empty states in pt-BR are present for all four Rotinas chips plus Início and Histórico.

## Recommendation

The task/routine feature itself meets the spec: all 17 acceptance criteria pass on the automated or scripted checks, the build and the container are healthy, and the UI holds at 360/800/1400. Before merge, fix **#1–#5** (all minor, but the suite is red) or explicitly defer #3–#5 with the product owner. Re-run this report after the fix.
