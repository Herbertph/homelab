# Test cases — HomeOps Workload Balance ("Balança")

Spec: `docs/specs/homeops-workload-balance.md`
Branch: `feature/workload-balance`
Environment under test: local Node 22 + Next.js dev server on port `3123` (`scripts/e2e-server.mjs`, SQLite `data/e2e.db`).
TC numbering continues the global sequence: tasks use TC-1..TC-48, bills TC-49..TC-68, balance TC-69 onward.

## Traceability summary

| Acceptance criterion | Test cases |
| --- | --- |
| AC-1 Navigation (5th tab) | TC-69 |
| AC-2 Percentages and verdict (imbalanced) | TC-70 |
| AC-3 Equilibrado boundary | TC-71 |
| AC-4 Strong tilt boundary | TC-72 |
| AC-5 Window edges and ownership | TC-78 |
| AC-6 Empty state | TC-73 |
| AC-7 Single-sided data | TC-74 |
| AC-8 Live sync | TC-75, TC-77 |
| AC-9 Regression and layout | TC-76 |

## Test cases

### TC-69: Balança is the 5th tab and opens the balance screen
- **Acceptance criterion:** AC-1
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active; task list empty.
- **Steps:**
  1. Open `/inicio` and read the nav links' hrefs.
  2. Tap `Balança`.
- **Expected result:** the nav order is `/inicio`, `/rotinas`, `/contas`, `/balanca`, `/historico`; tapping opens `/balanca` with the h1 "Alguém está sobrecarregado?" and the tab marked `aria-current="page"`.
- **Automated by:** `e2e/balance.spec.ts` › `TC-69 (AC-1): Balança is the 5th tab, between Contas and Histórico`
- **Status:** Pass

### TC-70: 12 × 8 shows 60,0% × 40,0% and tips towards Herbert
- **Acceptance criterion:** AC-2
- **Priority:** high
- **Type:** functional
- **Preconditions:** 12 open tasks assigned to Herbert, 8 to Jéssika.
- **Steps:**
  1. Seed the tasks through the API.
  2. Open `/balanca`.
  3. Read the percentages, counts, verdict and beam angle.
- **Expected result:** Herbert 60,0% (12 tarefas), Jéssika 40,0% (8 tarefas), verdict "A balança está pendendo para Herbert" (amber), footer "Considerando os últimos 30 dias", beam rotated counter-clockwise (Herbert on the left) by more than 2°.
- **Automated by:** `e2e/balance.spec.ts` › `TC-70 (AC-2): 12 x 8 shows 60,0% x 40,0% and tips towards Herbert`
- **Status:** Pass

### TC-71: an even 55/45 split is balanced and stays level
- **Acceptance criterion:** AC-3
- **Priority:** high
- **Type:** boundary
- **Preconditions:** 11 open tasks for Herbert, 9 for Jéssika (55,0% × 45,0%, diff 10 pp).
- **Steps:**
  1. Open `/balanca`.
  2. Read the verdict and the beam angle.
- **Expected result:** "Equilibrado" (emerald) and the beam level (|angle| < 1°); 10,1/10,2 pp tips (unit `verdictFor`) return "pendendo".
- **Automated by:** `e2e/balance.spec.ts` › `TC-71 (AC-3): an even 55/45 split is balanced and stays level`; boundaries in `src/lib/balance.test.ts` › `verdictFor (AC-3/AC-4 boundaries)`
- **Status:** Pass

### TC-72: above 25 pp asks for help with a stronger tilt
- **Acceptance criterion:** AC-4
- **Priority:** high
- **Type:** boundary
- **Preconditions:** 12×8 then 15×5 (75,0% × 25,0%, diff 50 pp).
- **Steps:**
  1. Measure the tilt at 20 pp.
  2. Reset, seed 15×5, reload and measure.
- **Expected result:** verdict "Jéssika precisa de uma ajuda" (red) and the 50 pp tilt is visibly stronger than the 20 pp one; the tilt is capped so the layout never breaks.
- **Automated by:** `e2e/balance.spec.ts` › `TC-72 (AC-4): above 25 pp the verdict asks for help with a stronger tilt`; `src/lib/balance.test.ts` › `tiltDegrees`
- **Status:** Pass

### TC-73: without counted tasks the friendly empty state replaces the numbers
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** functional
- **Preconditions:** no tasks; Herbert active.
- **Steps:**
  1. Open `/balanca`.
- **Expected result:** the text "Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️" is shown, no "0,0%" numbers appear and the beam is level.
- **Automated by:** `e2e/balance.spec.ts` › `TC-73 (AC-6): without counted tasks it shows the friendly empty state`
- **Status:** Pass

### TC-74: a single-sided workload is 100,0% × 0,0% without division errors
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** boundary
- **Preconditions:** 5 open tasks for Herbert, none for Jéssika.
- **Steps:**
  1. Open `/balanca`.
- **Expected result:** Herbert 100,0% (5 tarefas), Jéssika 0,0% (0 tarefas), verdict "Jéssika precisa de uma ajuda" (red).
- **Automated by:** `e2e/balance.spec.ts` › `TC-74 (AC-7): a single-sided month is 100,0% x 0,0%`
- **Status:** Pass

### TC-75: a claim on the other phone reaches the balance after refocus
- **Acceptance criterion:** AC-8
- **Priority:** high
- **Type:** functional
- **Preconditions:** two contexts; one unassigned task; A on `/balanca` with the empty state.
- **Steps:**
  1. B opens Início and taps `Peguei` on the task.
  2. A dispatches `focus`.
- **Expected result:** A shows Jéssika 100,0% and "Herbert precisa de uma ajuda" without manual reload.
- **Automated by:** `e2e/balance.spec.ts` › `TC-75 (AC-8): a claim on the other phone reaches the balance screen`
- **Status:** Pass

### TC-76: the 5-tab bar fits 360/412 px with every label and badge intact
- **Acceptance criterion:** AC-9
- **Priority:** high
- **Type:** functional (visual/layout)
- **Preconditions:** Balança open; one bill due (Contas dot) and open tasks (Histórico badge).
- **Steps:**
  1. Set the viewport to 360×800 and 412×915.
  2. Check the document width, the 5 link labels, each link's box and the nav box.
- **Expected result:** no horizontal overflow; five links ("Início", "Rotinas", "Contas", "Balança", "Histórico") inside the viewport, each wider than 30 px; the nav fits. The tasks and bills suites stay green in the full run (TC-68 of the bills module).
- **Automated by:** `e2e/balance.spec.ts` › `TC-76 (AC-9): the 5-tab bar keeps its labels and fits 360/412 px`
- **Status:** Pass

### TC-77: an untouched balance screen updates through polling
- **Acceptance criterion:** AC-8
- **Priority:** medium
- **Type:** functional
- **Preconditions:** two contexts; A untouched on `/balanca`; one unassigned task.
- **Steps:**
  1. B claims the task.
  2. Do not focus, click or reload A; wait up to 5 s.
- **Expected result:** A shows Jéssika 100,0% through the 5 s poll and the verdict for Herbert.
- **Automated by:** `e2e/balance.spec.ts` › `TC-77 (AC-8): an untouched balance screen updates through polling`
- **Status:** Pass

### TC-78: window edges, ownership and dedupe (pure metric)
- **Acceptance criterion:** AC-5
- **Priority:** high
- **Type:** boundary
- **Preconditions:** pure `computeBalance` with a fixed `now` (2026-11-29T15:00Z, São Paulo noon).
- **Steps:**
  1. Complete tasks 29, 30 and 31 days ago; complete one with `completedBy = null`; keep an open task assigned to Jéssika; add a task assigned to NINGUEM; repeat one task id.
  2. Compute the summary.
- **Expected result:** only the 29/30-day completions count (31 excluded); the open task counts for Jéssika; NINGUEM and person-less completions are ignored; a repeated id counts once; missing/unparseable `completedAt` is ignored; `windowStart` is exactly 30 days before `now`.
- **Automated by:** `src/lib/balance.test.ts` › `AC-5: counts completed tasks inside the 30-day window only`, `AC-5: counts an old open task for whoever holds it now`, `AC-5: ignores tasks assigned to Ninguém and completions without a person`, `counts each task at most once…`, `ignores completed tasks whose date is missing or unparseable`, `windowStart`
- **Status:** Pass

## Not covered

- **Real-device animation quality**: only the beam angle is measured; the spring feel is a visual judgement.
- **Historical charts / notifications / auto-rebalancing / bills in the balance**: explicitly out of scope.
- **Large datasets**: the API scans open tasks and the 30-day completions on every poll; a household has few hundred rows, so no load test was run (same growth note as #11).
- **Screen-reader narration of the decorative beam**: it is `aria-hidden`; only the text percentages are asserted.
