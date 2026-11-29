# Review: homeops-bills-module

- **Verdict:** APPROVED
- **Commit reviewed:** `0d95471` (branch `feature/homeops-bills-module`; code at `c19a7aa`, based on `main` at `e2a0c86`)
- **Spec:** docs/specs/homeops-bills-module.md (assumption amendments confirmed by the analyst, see below)
- **Build and tests (run by the reviewer, sequential clean runs):**
  - `npm test` -> 90/90 unit (9 files)
  - `npm run build` -> pass (10 routes)
  - `npx playwright test` -> 61/61 e2e (4.1m; 18 bills + 43 PR-1 regression)
- **QA report:** agrees with my run (unit, e2e, build; Docker container checks at `:3001` documented by QA and not re-run).

## Requirements coverage
| AC | Implemented in | Tested by | Status |
| --- | --- | --- | --- |
| AC-1 Month navigation + empty state | `month-switcher.tsx`, `bills-view.tsx` | TC-49, TC-61, TC-65 | Pass |
| AC-2 Summary math | `src/lib/summary.ts`, `summary-cards.tsx`, `payment-progress.tsx` | TC-50 + unit | Pass |
| AC-3 Pay one tap | `pay/route.ts` (conditional `updateMany`) + `bill-row.tsx` | TC-51 | Pass |
| AC-4 Undo | `unpay/route.ts` + toast action | TC-52 | Pass |
| AC-5 Idempotent pay | `changed: false` contract keeps original paidBy/paidAt | TC-53 | Pass |
| AC-6 Create validation | `validateBillInput` (shared sheet/API) + `currency.parseAmount` | TC-54 + unit | Pass |
| AC-7 Edit and delete | `bills/[id]/route.ts` + `bill-sheet.tsx` | TC-55 | Pass |
| AC-8 Alerts and clamping | `duedate.ts` (clamp, Sao Paulo day bounds) | TC-56, TC-62 + unit | Pass |
| AC-9 Copy fixed bills | `copy-fixed/route.ts` (interactive transaction) | TC-57 | Pass |
| AC-10 Copy edge cases | zero-bills visibility rule + "nada a copiar" toast | TC-58 | Pass |
| AC-11 Tab indicator | `hasDueSoonBills` + dot in `bottom-nav.tsx` | TC-59 + unit | Pass |
| AC-12 Cross-device sync | `useBills.tsx` (5 s poll + focus/visibility) | TC-60, TC-63 | Pass |
| AC-13 Persistence | same `/app/data` volume; QA restart check | TC-67 (QA, Docker) | Pass |
| AC-14 Tasks regression guard | `useTasks` refactor to shared `client.ts` only | TC-68 + full tasks suite green | Pass |
| Interface quality (mockup 03) | summary/progress/rows/FAB contexts | TC-66 (360/412/800/1400) | Pass |
| Copy concurrency (robustness) | transaction + 409 on second tap | TC-64 (1x201 + 1x409) | Pass |

Security posture matches PR 1 by design: boundary validation with allowlists and caps, no mass assignment (PATCH merges only known fields), Prisma parameterised queries, React-escaped user text, no new dependencies, no secrets. No auth remains the accepted product decision; hardening stays in #11.

## Spec ambiguities (implementation conforms; amendments decided by the analyst)
1. **AC-8 x assumption 7:** overdue alerts render by the bill's own `monthRef` in any viewed month; "vence hoje" only on the exact clamped date. TC-56 tests the past-month case. Amendment confirmed by the analyst.
2. **FR-6/AC-1 x AC-10:** the copy button shows whenever the viewed month is empty, even without fixed bills in the previous month, with the "Nada para copiar" feedback. TC-58 tests it. Amendment confirmed by the analyst.
3. **AC-17 of the foundation spec:** superseded by the bills module (TC-33 now asserts the real bills UI). Amendment confirmed by the analyst.

## Blockers
None.

## Should fix
None. Backlog accepted (minor, non-blocking): #6 (completion failure-path atomicity), #11 (hardening: headers, rate limiting, dependency upgrade, pagination), #16 (dev-server cold-compile flake in TC-18, test infrastructure only).

## Suggestions (for the product owner)
- S-1: `BILL_STATUS_LABELS` and `isBillStatus` in `src/lib/types.ts:118,151` are exported and unused (`bill-row.tsx` hard-codes "PAGO"/"PENDENTE") — use them or drop them.
- S-2: amounts live in SQLite `REAL`; parsing/aggregation round to cents, fine at household scale, but keep it in mind if data ever leaves this app.
- S-3: a `PAGO` bill with `paidBy=NINGUEM` (only reachable via manual data) renders "PAGO por Ninguém"; harmless, listed for awareness.

## Not reviewed
- Docker container run (AC-13/AC-16): QA verified with `docker restart` on the compose container (`:3001`); commits touch no infra, build passes.
- Real-device iOS behavior and the CI pipeline run of this branch (`ci.yml` read; gates executed locally).
- Note: my first build+e2e attempt ran as a background job that died silently; the reported results are from clean foreground runs.

## Process note
Spec amendment commit `653ab0a` (PR-1 R-3 items) is included in this branch and reviewed: `completedBy` and the undated-"Hoje" rule now match the shipped implementation.
