# Test report — HomeOps Workload Balance ("Balança")

- **Mode:** full test run (first test of the Balança tab, after the UI pass)
- **Branch:** `feature/workload-balance`
- **Commit under test:** `4b826ac` (`style: strengthen the balance verdict, scale and empty state`), after `fa7a1f3`, `d8e6ac7`, `8d3ce01`, `9755b47`, `60f7ee4`
- **Spec:** `docs/specs/homeops-workload-balance.md` (Herbert approved the 30-day window and the 5th tab on 2026-11-29)
- **Test cases:** `docs/test-cases/homeops-workload-balance.md`
- **Date:** 2026-11-29
- **Verdict:** **PASS** — all 9 acceptance criteria pass, 111 unit and 70 e2e tests are green, the build passes, and the 5-tab layout holds at 360/412. The only open item is the dev-server cold-compile flake (#16, test infrastructure) plus the existing minor backlog (#6, #11).

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (win32), 12 GB RAM |
| Node / npm | v22.12.0 / 11.0.0 |
| Next.js | 15.5.29 (App Router) |
| SQLite | `data/e2e.db` for Playwright; Docker volume for the app on `:3001` |
| Playwright | 1.65.1, Pixel 7 profile, own dev server on `127.0.0.1:3123` |

Port `4545` (Lamp) was never touched.

## Results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **111 passed / 111** (10 files) |
| End-to-end (warm server) | `npx playwright test` | **70 passed / 70** (3.9 min) |
| Balance suite | `npx playwright test e2e/balance.spec.ts` | **9 passed / 9** |
| Build | `npm run build` | **Pass** (typecheck + static generation, 11 routes) |
| Mobile widths (360 / 412) | TC-76 + QA screenshots | **Pass** — 5 links of 61 / 72 px, no overflow; nav 360×86 / 412×86 |
| First run after a production build | `npx playwright test` (cold, polluted `.next`) | **5 failures** — dev-compile flake, see #16 |

The e2e suite grew from 69 to 70: QA renumbered the developer's balance TCs from TC-56..TC-63 to **TC-69..TC-76** (avoiding a collision with the bills module, which owns TC-49..TC-68) and added TC-77 (polling without refocus). The total is now 111 unit + 70 e2e.

## Traceability

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Navigation (5th tab) | TC-69 | Pass |
| AC-2 Percentages and verdict | TC-70 | Pass |
| AC-3 Equilibrado boundary | TC-71 | Pass |
| AC-4 Strong tilt boundary | TC-72 | Pass |
| AC-5 Window edges and ownership | TC-78 | Pass (unit) |
| AC-6 Empty state | TC-73 | Pass |
| AC-7 Single-sided data | TC-74 | Pass |
| AC-8 Live sync | TC-75, TC-77 | Pass |
| AC-9 Regression and layout | TC-76 | Pass (tasks/bills suites also green) |

### UI verification (mockups / handoff)

- **5-tab bar:** Início, Rotinas, Contas, Balança, Histórico; the Balança tab uses the Lucide `Scale` icon, takes the violet active pill, and has no badge. At 360 px the five links are 61 px wide each; at 412 px, 72 px — no overflow, all labels visible, tap height 56 px. The Contas green dot and the Histórico numeric badge still render.
- **Balance screen at 360/412:** title "Alguém está sobrecarregado?" (wraps to two lines at 360), amber verdict banner, Herbert 60,0% / Jéssika 40,0% with 12/8 tarefas, a beam that visibly tips down on Herbert's (left) side, footer "Considerando os últimos 30 dias". At 360 everything stays inside the viewport.
- **Testids/texts preserved** after the UI pass: `balance-herbert-pct`, `balance-jessika-pct`, `balance-beam`, `balance-graphic`, the verdict strings, the empty-state sentence (including ⚖️) and the window note — all asserted by the suite.

## Flaky test / infrastructure

The first full-suite run **after `npm run build`** (the CI order: build, then e2e in the same workspace) failed 5 tests: TC-43/44/45 timeouts, the balance TC-56 `page.goto('/inicio')` 30 s timeout, and the bills TC-52 unpay. The dev server logged `/api/tasks` compiling in **73 s**, `/rotinas` in **81 s**, and `SyntaxError: Unexpected end of JSON input` for `/contas` and `/api/bills/[id]/unpay`, which returned **500**. After removing `.next` and warming the server, the same suite passed **70/70** (TC-52 in 9.5 s) — the failures were the dev-compile flake, already tracked as **#16**, now commented with this broader evidence and a recommendation (separate dist dir or production server for e2e, or clean `.next` before `next dev`, plus API-route warm-up).

A later cold run also hit `FATAL: low_level_alloc.cc … VirtualAlloc failed` (Chromium OOM) while Docker Desktop and the dev server were up; stopping the app container and restarting the dev server freed memory and the run passed 70/70. That is environment, not product.

No new issue was opened (a `flaky-test` issue for the same root cause already exists: #16).

## Spec notes

1. **FR-3 wording.** "refetch after task mutations it observes" — `useBalance` (like `useTasks`/`useBills`) polls every 5 s and refetches on focus/visibility; it does not observe task mutations directly. AC-8 ("within 5 s or after refocus") is satisfied, so this is a wording clarification, not a failure.
2. **AC-3's 55,1% × 44,9% case** cannot be produced with small task counts; the 10 pp boundary is covered end-to-end (55/45 → Equilibrado) and the just-above boundary at the pure-function level (`verdictFor(10.1)` / `(10.2)`). No spec change needed.
3. The spec's testing note asks for e2e on AC-1/2/6/8 and the 5-tab layout; QA also covered AC-3/4/7 end-to-end. AC-5 remains unit-tested by design.

## Code review

**Correctness.** `computeBalance` implements the metric exactly: the 30-day rolling window is inclusive at the edge (`windowStart` = now − 30 days; 29/30 included, 31 excluded); open tasks count for `assignedTo` regardless of age; completions count for `completedBy` inside the window; `NINGUEM` and person-less completions are ignored; ids dedupe; missing/unparseable dates are skipped; zero total avoids division by zero. Percentages round to one decimal, the diff is computed on the rounded shares, and the verdict boundaries are `≤10` / `≤25` / `>25`. The API filters completions server-side with the status+completedAt index, and the beam direction/magnitude match `heaviest`/`tiltDegrees`. The UI pass only changed `balance-view.tsx`: verdict tones, stronger beam and empty state; no behavior or contract change.

**Readability / architecture.** One pure module (154 lines) with a matching 245-line unit suite; `useBalance` mirrors the existing hooks; `GET /api/balance` follows the route conventions. The 5th nav item is a two-line data addition. Nit: the poll/focus/visibility block is now duplicated for the third time (`useTasks`, `useBills`, `useBalance`) — a shared `usePolledResource` hook would remove the copy, worth doing when next touched.

**Security.** Read-only endpoint, no user input, no Prisma string building, no new dependencies; auth is by design absent (Tailscale household).

**Performance.** Two indexed queries per poll per device (`status in (open)` and `status=CONCLUIDA + completedAt ≥ start`). At household scale this is negligible; the open-task scan grows with open tasks only (bounded by the household). No pagination needed here (see #11).

**UI pass review.** `BalanceBeam` is decorative (`aria-hidden`), tilt capped at 14°, reduced motion handled by `MotionConfig`; percentages/counts are real text; the verdict is `role="status"`; the empty state hides the 0% numbers and keeps the beam level. At 360 the heading wraps cleanly. No `data-testid` or copy changes.

## Recommendation

**PASS.** Every acceptance criterion has a passing test, the suite and build are green, and the 5-tab layout holds at both mobile widths. Ready for the reviewer. #16 (cold-compile flake) and #6/#11 remain minor backlog and do not block this feature.
