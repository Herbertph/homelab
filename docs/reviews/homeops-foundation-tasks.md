# Review: homeops-foundation-tasks

- **Verdict:** APPROVED
- **Commit reviewed (round 2 / re-review):** `71803a1` (branch `fix/review-should-fixes`, code at `ac692c7`, based on `main` at `26271f0`)
- **Round 1:** approved `6e18722` on `feature/homeops-foundation-tasks` (merged as PR #7); the four should-fixes became issues #8–#11.
- **Spec:** docs/specs/homeops-foundation-tasks.md
- **Build and tests (run by the reviewer, sequential clean runs):**
  - Round 2: `npm test` -> 43/43 · `npm run build` -> pass (10 routes) · `npx playwright test` -> 42/42 (2.7m)
  - Round 1: `npm test` -> 43/43 · `npm run build` -> pass · `npx playwright test` -> 39/39
- **QA report:** agrees with my run in both rounds (unit, e2e, build, clean-clone, claim-guard repetitions).

## Requirements coverage
All 17 ACs remain implemented and tested as reviewed in round 1 (table unchanged; see history below). Round 2 adds negative/guard coverage: TC-43 (claim on completed -> 409, stays completed), TC-44 (claim/complete race x10, no resurrection), TC-45 (claim nonexistent -> 404). AC-15/AC-16 container evidence still carries from the QA full run at `cbbc68e`: commits since then touch UI/API, tests and repo setup only.

## Re-review round 2 — should-fix verification
| Issue | Fix commit | Root cause addressed? | Test |
| --- | --- | --- | --- |
| #8 TC-19 time bomb (was S-1) | `ac692c7` | Yes — due date derived from `now + 3d` (minute-aligned, Sao Paulo via `toDateTimeLocalValue`), assertion `previous due + 7d`; no clock dependence left | TC-19 |
| #9 `.env.example` untracked (was S-2) | `b72bd6f` | Yes — `!.env.example` negation after `.env.*`, template committed with `DATABASE_URL` + `TZ`; clean clone copies it and `.env` stays ignored | TC-46 + QA clean-clone check |
| #10 claim check-then-update race (was S-3) | `2c5e095` | Yes — conditional `updateMany` claim (same primitive as complete); 404 for nonexistent (checked before the 409), 409 + state unchanged for completed | TC-43, TC-44, TC-45 |
| #11 hardening backlog (was S-4) | — | Intentionally open as backlog (minor, enhancement); does not block | — |

New code in this round introduces no new modules, no behavior change beyond the claim guard, and no client-visible contract change (the sheet surfaces `errors.form` as before).

## Blockers
None.

## Should fix
None open that block. Backlog accepted: #6 (failure-path atomicity of completion, minor) and #11 (hardening: security headers, rate limiting, reviewed Next/Prisma upgrade for the 5 high + 1 moderate build-tooling audit findings, unpaginated `GET /api/tasks`).

## Suggestions (for the product owner to schedule)
- R-1: `activeProfileLabel()` in `src/components/profile.tsx:45` is exported and unused (dead code).
- R-2: `viewport.maximumScale: 1` in `src/app/layout.tsx:28` blocks pinch-zoom on some mobile browsers; consider removing for accessibility.
- R-3: Spec amendments for the next revision: the data model omits `completedBy` (required by FR-5, in the schema, documented in `CLAUDE.md`); FR-7's "Hoje" also includes undated open tasks (documented in `CLAUDE.md`).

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
- Real-device PWA install prompt: not automatable.
- CI pipeline run of this branch: `ci.yml` read; gates executed locally instead.
