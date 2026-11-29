# Review: homeops-foundation-tasks

- **Verdict:** APPROVED
- **Commit reviewed:** `6e18722` (branch `feature/homeops-foundation-tasks`)
- **Spec:** docs/specs/homeops-foundation-tasks.md
- **Build and tests (run by the reviewer):**
  - `npm test` -> 43/43 unit tests pass
  - `npm run build` -> pass (clean run, 10 routes incl. `/_not-found`)
  - `npx playwright test` -> 39/39 e2e pass (2.6m, own dev server on :3123)
- **QA report:** agrees with my run. Unit, e2e and build numbers match exactly; the retest commit `6e18722` only touches docs, so the tested code is `eb2b430`. Note: my first build/e2e attempts ran concurrently and corrupted each other (my process error, not the branch); a clean sequential run is what is reported above.

## Requirements coverage
| AC | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| AC-1 Profile picker | `src/components/profile-gate.tsx`, `src/components/profile.tsx` | TC-1, TC-2, TC-36 | Pass |
| AC-2 Profile switcher | `src/components/header.tsx` | TC-3, TC-4, TC-5 | Pass |
| AC-3 Create task | `src/components/task-sheet.tsx`, `POST /api/tasks` | TC-6 | Pass |
| AC-4 Create validation | `src/lib/validation.ts` (shared by sheet and API) | TC-7..TC-10 | Pass |
| AC-5 Edit and delete | `PATCH/DELETE /api/tasks/[id]`, confirm UI | TC-11, TC-12 | Pass |
| AC-6 Urgent banner | `src/components/urgent-banner.tsx`, `isUrgent` | TC-13..TC-15 | Pass |
| AC-7 "Peguei" | `POST /api/tasks/[id]/claim` | TC-16, TC-17 | Pass |
| AC-8 Complete one-off | `POST /api/tasks/[id]/complete` + `planCompletion` | TC-18 | Pass |
| AC-9 Recurring completion | `src/lib/recurrence.ts`, `src/lib/completion.ts` | TC-19, TC-37 | Pass |
| AC-10 Recurrence edge cases | `nextOccurrence` (past/missing due) | TC-20 (e2e), TC-21 (unit) | Pass |
| AC-11 Filters + empty states | `src/lib/filters.ts`, `routines-view.tsx` | TC-22, TC-23, TC-24 | Pass |
| AC-12 Histórico badge | `src/components/bottom-nav.tsx` + `countOpen` | TC-25, TC-26 | Pass |
| AC-13 Cross-device sync | `src/hooks/useTasks.tsx` (5s poll + focus/visibility) | TC-27, TC-28 | Pass |
| AC-14 Delete safety | `DELETE` does not regenerate | TC-29 | Pass |
| AC-15 Persistence | Docker named volume at `/app/data` | TC-30 (QA, manual, full run) | Pass |
| AC-16 PWA + Docker | `public/manifest.json`, `Dockerfile`, `docker-compose.yml` | TC-31 (automated), TC-32 (QA, manual) | Pass |
| AC-17 Contas placeholder | `src/app/contas/page.tsx` | TC-33 | Pass |

FR-12 (pt-BR UI, English repo) holds across the codebase. Unauthenticated API and no security headers are accepted by spec (Tailscale-only, no auth by design, assumptions approved).

## Blockers
None.

## Should fix
- S-1: TC-19 hard-codes the future due date `2026-12-07T09:00` and asserts `2026-12-14T12:00Z`; once that instant passes, `nextOccurrence` takes the `completedAt + interval` branch and the test fails on its own. Compute the due date relative to `now` as TC-20/TC-37/TC-41 already do. `e2e/tasks.spec.ts:209,235`.
- S-2: `.env.example` is matched by `.gitignore`'s `.env.*` and is not tracked, so fresh clones break the README step `cp .env.example .env` (the app still boots via the `DEFAULT_DATABASE_URL` fallback in `src/lib/prisma.ts:5`). Add `!.env.example`.
- S-3: `POST /api/tasks/[id]/claim` checks `status !== 'CONCLUIDA'` then updates unconditionally; a concurrent completion claim landing between the check and the update can flip a completed task back to `EM_ANDAMENTO` (resurrection, no occurrence). Same failure-path class as #6; a conditional `updateMany` like the complete route closes it. `src/app/api/tasks/[id]/claim/route.ts:25-34`.
- S-4: Hardening backlog (confirmed, not reachable now): no security headers, no rate limiting, `npm audit` 5 high + 1 moderate in build tooling only (Prisma CLI, Next's bundled postcss), unpaginated `GET /api/tasks`. Plan a reviewed Next/Prisma upgrade; do not run `npm audit fix --force`.

## Suggestions
- R-1: `activeProfileLabel()` in `src/components/profile.tsx:45` is exported and unused (dead code).
- R-2: `viewport.maximumScale: 1` in `src/app/layout.tsx:28` blocks pinch-zoom on some mobile browsers; consider removing for accessibility.
- R-3: Spec amendments for the next revision: the data model omits `completedBy` (required by FR-5, already in the schema and documented in `CLAUDE.md`), and FR-7's "Hoje" also includes undated open tasks (documented in `CLAUDE.md` data notes).

## Issue status
- #1 fixed in `cfade73` — verified (useFocusTrap shared hook; TC-36).
- #2 fixed in `cd3619b` — verified (trigger restore + FAB fallback; TC-40).
- #3 fixed in `6bdaa22` — verified (zinc-500 token lifted; TC-41).
- #4 fixed in `ae7a96b` — verified (`ul > li > article`; TC-42).
- #5 fixed in `eb2b430` — verified (conditional `updateMany` claim; TC-37 x10).
- #6 not fixed by `eb2b430`: that commit is the #5 fix and the origin of the #6 trade-off (claim and recurrence create are separate writes). Remains open as agreed backlog (minor, failure-path only); does not block.

## Not reviewed
- Docker container run (AC-15 and the container half of AC-16): not re-run by the reviewer; QA verified it at `cbbc68e` in an isolated compose project, and the fixes after that commit touch only UI/API code (`git log --stat`), so the evidence carries.
- Real-device PWA install prompt: not automatable.
- CI run of this branch: `ci.yml` read but no pipeline run observed; all gates were executed locally instead.
- Mutation testing of suite strength: not performed (would require temporarily editing production code, outside the reviewer's boundaries).
