# Spec: HomeOps — Workload Balance Tab ("Balança")

Status: decisions approved by Herbert on 2026-11-29 (30-day window; count assignments in any form; new 5th tab).
Companion specs: `docs/specs/homeops-foundation-tasks.md`, `docs/specs/homeops-bills-module.md`.

## Context

HomeOps tracks who claims and completes household tasks (`assignedTo`, `completedBy` on `Task`). Herbert wants a dedicated tab answering "Alguém está sobrecarregado?": the share of claimed/assigned tasks each resident carries and whether the balance tips to one side by more than 10 percentage points. Purely informational — it changes no task behavior.

## Scope

### In scope
- New 5th bottom-navigation tab **"Balança"** (Lucide `Scale` icon) between Contas and Histórico.
- Balance screen: two-sided visualization (Herbert left / Jéssika right, reusing the profile colors from the header: blue "H", purple "J"), animated tilt toward the heavier side (Framer Motion), per-side percentage (one decimal, pt-BR) and task count, verdict banner, empty state.
- Pure computation in `src/lib/balance.ts` + `GET /api/balance` + `useBalance` hook following the existing 5 s poll + focus/visibility sync pattern.
- Unit + e2e tests; no schema changes (reads existing `Task` fields).

### Out of scope
- Any notification/alert delivery (the verdict is only shown on the tab); auto-rebalancing or task reassignment; historical charts over time; including bills in the balance; per-category breakdown.

## Definition of the metric

- **Window:** the last 30 days ending now (America/Sao_Paulo).
- **Counted tasks** ("tarefas assumidas"), each task counted at most once, per person:
  - Open tasks (`PENDENTE`/`EM_ANDAMENTO`) whose `assignedTo` is `HERBERT` or `JESSIKA` — counted now, regardless of when they were created or assigned (an old open task is current overload until it leaves the person).
  - Completed tasks (`CONCLUIDA`) whose `completedBy` is `HERBERT` or `JESSIKA` and whose `completedAt` falls inside the window.
  - Tasks assigned to `NINGUEM`, and completed tasks with `completedBy = NINGUEM` (manual/legacy data), are not counted.
- **Percentages:** `pct(person) = count(person) / totalCounted × 100`, formatted with one decimal and pt-BR comma ("60,0%").
- **Verdict**, based on `diff = |pct(herbert) − pct(jessika)|` in percentage points:
  - `diff ≤ 10` → **"Equilibrado"** (emerald).
  - `10 < diff ≤ 25` → **"A balança está pendendo para \<name\>"** (amber), tilt toward that side.
  - `diff > 25` → **"\<name\> precisa de uma ajuda"** (red), stronger tilt.

## Functional requirements

- **FR-1 Balance tab.** The bottom navigation gains a 5th tab "Balança" (order: Início, Rotinas, Contas, Balança, Histórico) with the same styling and accessibility (roles/labels) as the existing tabs; no numeric badge on it.
- **FR-2 Balance screen.** Title "Alguém está sobrecarregado?"; the two sides show the person's name, share percentage and task count; an animated balance graphic tilts toward the heavier side (subtle, dark-theme consistent); the verdict banner sits above the graphic per the thresholds above; a footer note states "Considerando os últimos 30 dias".
- **FR-3 Computation.** All metric logic is pure and lives in `src/lib/balance.ts` (no Prisma/React imports); `GET /api/balance` applies the window filter server-side and returns the computed summary; the client `useBalance` hook mirrors `useTasks`/`useBills` (5 s polling + refetch on focus/`visibilitychange`) — *(amended after review: no direct cross-hook mutation observation; the 5 s polling already guarantees AC-8's ≤ 5 s convergence).*
- **FR-4 UI language.** pt-BR everywhere user-facing.

## Acceptance criteria

- **AC-1 Navigation.**
  Given the app on any screen, then the bottom navigation shows 5 tabs with "Balança" between Contas and Histórico (Lucide `Scale` icon); tapping it opens the balance screen with the title "Alguém está sobrecarregado?".
- **AC-2 Percentages and verdict (imbalanced).**
  Given, in the window, 12 tasks counted for Herbert and 8 for Jéssika, then the screen shows Herbert 60,0% (12 tarefas) and Jéssika 40,0% (8 tarefas), the graphic tilts toward Herbert and the verdict reads "A balança está pendendo para Herbert" (amber), because the diff is 20 pp (> 10).
- **AC-3 Equilibrado boundary.**
  Given shares of 55,0% × 45,0% (diff exactly 10 pp), then the verdict is "Equilibrado" (emerald) with a level graphic; given 55,1% × 44,9% (diff 10,2 pp), then the verdict is "pendendo".
- **AC-4 Strong tilt boundary.**
  Given shares of 75,0% × 25,0% (diff 50 pp), then the verdict reads "\<name\> precisa de uma ajuda" (red) and the tilt is stronger than the 10–25 pp case.
- **AC-5 Window edges and ownership.**
  Given a task completed 31 days ago, then it is excluded; given one completed 29 days ago, it is included. Given an open task assigned to Jéssika and created 3 months ago, it still counts for Jéssika while it remains open. Given a completed task with `completedBy = NINGUEM` or an open task assigned to `NINGUEM`, neither is counted.
- **AC-6 Empty state.**
  Given no counted tasks in the window (fresh install or quiet month), then the screen shows the friendly empty state "Marquem 'Peguei' nas tarefas para eu medir a balança ⚖️" instead of 0% × 0% numbers, and the graphic stays level.
- **AC-7 Single-sided data.**
  Given only Herbert has counted tasks (e.g. 5 × 0), then the screen shows 100,0% × 0,0% and the verdict "Jéssika precisa de uma ajuda" (red), without division errors.
- **AC-8 Live sync.**
  Given the balance screen open on one phone, when someone taps "Peguei" on a task on the other phone, then the balance updates within 5 seconds (or immediately after the screen is refocused) without manual reload.
- **AC-9 Regression and layout.**
  Given the new tab added, then the Tasks and Bills suites stay green, the 5-tab bar keeps accessible roles/labels and does not overflow or misalign at 360/412 px viewports, and the existing tabs' badges behave as before.

## Assumptions to confirm in review

1. Open tasks count while they stay open, regardless of when they were assigned (their weight is current, not historical). Approved implicitly with the 30-day window decision; stated explicitly here.
2. A task that is completed counts once via `completedBy` (the assignment at creation is ignored once completed).
3. The graphic tilts but never breaks layout at small widths; animation is subtle (no motion sickness risk).
4. No badge/dot on the Balança tab in this iteration; can be added later if Herbert wants a nudge.

## Technical notes

- **Reuse:** `useBalance` clones the `useTasks`/`useBills` hook shape; verdict colors reuse the existing emerald/amber/red tokens; profile colors reuse the header pill tokens (Herbert blue, Jéssika purple). Server route follows `src/app/api/*` conventions with the shared client from `src/lib/client.ts` (introduced in PR #17).
- **Pure logic:** `computeBalance(tasks: TaskLike[], now: Date, windowDays = 30)` returning counts, percentages (rounded to one decimal), diff and verdict enum — unit-test boundaries at 10/25 pp, window edges, dedupe and empty inputs.
- **Testing:** Vitest for `computeBalance` (empty, single-sided, boundaries, window edges); Playwright e2e for AC-1, AC-2, AC-6, AC-8 and the 5-tab layout (mobile viewport, own dev server on :3123).

### Ordered task list (vertical slices)

1. **Balance logic:** `src/lib/balance.ts` + Vitest boundaries (AC-2..AC-5, AC-7) — small.
2. **API & hook:** `GET /api/balance` + `useBalance` with the sync pattern (FR-3) — small.
3. **Balance screen:** view with sides, tilt animation, verdict banner, empty state, window note (FR-2, AC-2/3/4/6) — medium.
4. **Bottom nav:** 5th tab + accessibility/layout regression pass (FR-1, AC-1, AC-9) — small.
5. **E2E & report:** Playwright suites per ACs, final mockup-consistency pass, test report — small.

Checkpoint: after tasks 1–2 the build and unit suite must be green; after task 5 every AC has at least one test.
