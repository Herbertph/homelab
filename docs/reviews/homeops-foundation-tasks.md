# Review: homeops-foundation-tasks

- **Verdict:** APPROVED
- **Commit reviewed (round 3 / re-review):** `d55b477` (branch `fix/review-suggestions`, code at `f63d062`, based on `main` at `8a8fc31`)
- **Round 2:** approved `71803a1` on `fix/review-should-fixes` (merged as PR #12); its should-fixes #8–#10 are closed. **Round 1:** approved `6e18722` on `feature/homeops-foundation-tasks` (merged as PR #7).
- **Spec:** docs/specs/homeops-foundation-tasks.md
- **Build and tests (run by the reviewer, sequential clean runs):**
  - Round 3: `npm test` -> 43/43 · `npm run build` -> pass (10 routes) · `npx playwright test` -> 43/43 (2.7m)
  - Round 2: 43/43 · pass · 42/42 — Round 1: 43/43 · pass · 39/39
- **QA report:** agrees with my run in all three rounds.

## Requirements coverage
All 17 ACs remain implemented and tested as reviewed in round 1. Round 3 strengthens coverage: TC-34 now also checks 412 px, and TC-47 proves pinch-zoom works (synthesized CDP pinch raises `visualViewport.scale` 1 -> 2.4) while the shell stays reachable. AC-15/AC-16 container evidence still carries from the QA full run at `cbbc68e` (commits since touch UI metadata, dead code and tests only).

## Re-review round 3 — suggestion verification
| Issue | Fix commit | Root cause addressed? | Test |
| --- | --- | --- | --- |
| #13 dead export `activeProfileLabel` (was R-1) | `528982f` | Yes — export and the orphaned `PROFILE_LABELS` import removed; zero references left in `src/` (reviewer grep + passing typecheck) | TC-48, build |
| #14 pinch-zoom blocked by `maximumScale: 1` (was R-2) | `f63d062` | Yes — property removed from the viewport export; rendered meta has no `maximum-scale`/`user-scalable=no` | TC-47 (synthesized pinch) |
| R-3 spec amendments (completedBy in data model; Hoje includes undated tasks) | — | Not filed as an issue; left to the analyst for the next spec revision | — |

Non-blocking trade-off accepted and documented by QA: without `maximum-scale`, iOS Safari auto-zooms 14 px inputs on focus until blurred; fixing it later means 16 px form controls in `task-sheet.tsx`. Reviewer concurs — blocking pinch-zoom for everyone is worse.

New code in this round: none beyond the two removals and the added e2e coverage. No behavior, contract or dependency changes.

## Blockers
None.

## Should fix
None open that block. Backlog accepted (minor, not blocking): #6 (failure-path atomicity of completion) and #11 (hardening: security headers, rate limiting, reviewed Next/Prisma upgrade for build-tooling audit findings, unpaginated `GET /api/tasks`).

## Suggestions
- R-3: Spec amendments for the next revision: the data model omits `completedBy` (required by FR-5, in the schema, documented in `CLAUDE.md`); FR-7's "Hoje" also includes undated open tasks (documented in `CLAUDE.md`).

## Round 2 record (review of `71803a1` on `fix/review-should-fixes`)
- Verdict: APPROVED. #8 fixed in `ac692c7` (TC-19 dates derived from now), #9 in `b72bd6f` (`!.env.example` tracked), #10 in `2c5e095` (conditional `updateMany` claim, 404/409 semantics preserved); #11 left as backlog (#11). Coverage: TC-43 (claim completed -> 409), TC-44 (claim/complete race x10), TC-45 (claim nonexistent -> 404), TC-46 (env template).

## Round 1 record (review of `6e18722` on `feature/homeops-foundation-tasks`)
- Verdict: APPROVED, no blockers. Issues #1–#5 verified fixed (`cfade73`, `cd3619b`, `6bdaa22`, `ae7a96b`, `eb2b430`); #6 opened by QA as the accepted trade-off of the #5 fix.
- AC coverage (all Pass):
  | AC | Implemented in | Tested by |
  | --- | --- | --- |
  | AC-1 | `profile-gate.tsx`, `profile.tsx` | TC-1, TC-2, TC-36 |
  | AC-2 | `header.tsx` | TC-3, TC-4, TC-5 |
  | AC-3 | `task-sheet.tsx`, `POST /api/tasks` | TC-6 |
  | AC-4 | `src/lib/validation.ts` | TC-7..TC-10 |
  | AC-5 | `PATCH/DELETE /api/tasks/[id]` | TC-11, TC-12 |
  | AC-6 | `urgent-banner.tsx`, `isUrgent` | TC-13..TC-15 |
  | AC-7 | `POST /api/tasks/[id]/claim` | TC-16, TC-17 |
  | AC-8 | `complete` route + `planCompletion` | TC-18 |
  | AC-9 | `recurrence.ts`, `completion.ts` | TC-19, TC-37 |
  | AC-10 | `nextOccurrence` edge cases | TC-20, TC-21 |
  | AC-11 | `filters.ts`, `routines-view.tsx` | TC-22..TC-24 |
  | AC-12 | `bottom-nav.tsx` + `countOpen` | TC-25, TC-26 |
  | AC-13 | `useTasks.tsx` | TC-27, TC-28 |
  | AC-14 | DELETE does not regenerate | TC-29 |
  | AC-15 | Docker volume `/app/data` | TC-30 (QA, manual) |
  | AC-16 | `manifest.json`, `Dockerfile`, compose | TC-31 (auto), TC-32 (QA, manual) |
  | AC-17 | `contas/page.tsx` | TC-33 |
- Process note: my first build/e2e attempts in round 1 ran concurrently and corrupted each other; the reported results are from clean sequential runs.

## Not reviewed
- Docker container run (AC-15, container half of AC-16): evidence carries from QA's full run at `cbbc68e` (no infra changes since, verified via `git log --stat`).
- Real-device iOS Safari behavior (auto-zoom on focus, install prompt): not automatable here.
- CI pipeline run of this branch: `ci.yml` read; gates executed locally instead.
