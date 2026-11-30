# Review: homeops-workload-balance

- **Verdict:** APPROVED
- **Commit reviewed:** `8d37335` (branch `feature/workload-balance`; code at `4b826ac`, based on `main` at `c6fe317`)
- **Spec:** docs/specs/homeops-workload-balance.md (window and 5th tab approved by the product owner)
- **Build and tests (run by the reviewer, sequential clean runs):**
  - `npm test` -> 111/111 unit (10 files)
  - `npm run build` -> pass (11 routes)
  - `npx playwright test` -> 70/70 e2e (4.4m; 9 balance + 61 prior)
- **QA report:** agrees with my run. The cold-compile flake evidence in the report (#16: 73-81 s route compiles, JSON parse 500s, 5 failures after a production build left a polluted `.next`) explains infrastructure behavior, not product defects; the suite is green on a clean workspace, which is what CI and my run exercised.

## Requirements coverage
| AC | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| AC-1 5th tab navigation | `bottom-nav.tsx` (Balança between Contas and Histórico) | TC-69 | Pass |
| AC-2 Percentages and verdict | `src/lib/balance.ts` + `balance-view.tsx` | TC-70 + unit | Pass |
| AC-3 Equilibrado boundary | `verdictFor` (diff <= 10) | TC-71 + `verdictFor(10/10.1/10.2)` unit | Pass |
| AC-4 Strong tilt boundary | `verdictFor` (diff > 25) + `tiltDegrees` cap | TC-72 + unit | Pass |
| AC-5 Window edges and ownership | `countedPerson` (30-day window, dedupe, NINGUEM ignored) | TC-78 (unit: 29/30/31-day edges, old open task, person-less completions) | Pass |
| AC-6 Empty state | `BalanceView` hides percentages, beam stays level | TC-73 | Pass |
| AC-7 Single-sided data | zero-total guard + `needsHelp` | TC-74 + unit | Pass |
| AC-8 Live sync | `useBalance` (5 s poll + focus/visibility) | TC-75 (refocus), TC-77 (untouched polling) | Pass |
| AC-9 Regression and layout | nav additions only; no behavior change elsewhere | TC-76 (360/412) + full tasks/bills suites green | Pass |

Metric verified against the spec: open tasks count for `assignedTo` regardless of age; completions count for `completedBy` within the inclusive 30-day window; `NINGUEM` and person-less completions ignored; ids deduped; missing/unparseable dates skipped; no division by zero. The server filters completions with the existing `@@index([status, completedAt])`; open-task fetch is unfiltered by design (their weight is current).

## Spec note for the analyst (no code change recommended)
- FR-3 includes "refetch after task mutations it observes": `useBalance` polls and refetches on focus/visibility but does not observe mutations directly (no cross-hook channel). AC-8 — the testable user-facing criterion — passes (<= 5 s convergence, verified in TC-75/TC-77). Implementing cross-hook observation would couple three independent hooks for no UX gain; emending FR-3 wording is the better path.

## Blockers
None.

## Should fix
None. Backlog accepted (minor, non-blocking): #6, #11 and #16 (dev-server cold-compile flake; this branch already adds partial mitigation — page-route warm-up in `scripts/e2e-server.mjs` plus in-test warm requests — and documents harder evidence for the remaining options).

## Suggestions (for the product owner)
- S-1: the poll/focus/visibility effect block is now copy-pasted in `useTasks`, `useBills` and `useBalance` — extract a shared `usePolledResource(fetcher)` hook next time this code is touched.
- S-2: `/api/balance` recomputes the full metric per request per device every 5 s; trivial at household scale, worth a cached/cron recompute only if usage patterns change.

## Not reviewed
- Docker container run: no infra changes in this branch (read-only API + UI); build passes.
- Real devices, motion-sickness feel of the tilt (mitigated by `MotionConfig reducedMotion` and the 14° cap), and the CI pipeline run of this branch.
