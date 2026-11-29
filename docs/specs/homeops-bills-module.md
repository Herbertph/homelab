# Spec: HomeOps — Bills Module (PR 2 of 2)

Status: based on the approved PRD; assumptions listed for Herbert to confirm in review.
Companion spec: `docs/specs/homeops-foundation-tasks.md` (PR 1, merged as PR #7; amended by R-3).
Reference mockups: `docs/prototype/03-contas-do-mes.jpg` (Contas) and `04-historico-nova-tarefa.jpg` (bottom-sheet pattern).

## Context

PR 1 delivered the HomeOps foundation and the Tasks/Routines module; the Contas tab is currently a placeholder (AC-17). This PR completes the product vision: the monthly bill flow for Herbert and Jéssika — what is due, what is paid, who paid, and one-tap payment — with the same dark mobile-first UI, no-auth profiles, 5 s cross-device polling sync and Docker/SQLite deployment already in place.

## Scope

### In scope
- `Bill` Prisma model and migration (SQLite, same `/app/data` volume).
- Contas tab: month navigation, summary cards, payment progress bar, bill list, one-tap pay with undo, CRUD via bottom sheet, "copy fixed bills from previous month", due-today/overdue alerts, green-dot tab indicator.
- pt-BR currency parsing/formatting (`R$ 1.240,00`), pure and unit-tested.
- API endpoints for bills + pay/unpay + copy-fixed, following the existing route patterns (including the atomic conditional-update pattern from issue #10).
- PWA/Docker: no infra changes expected; container already runs the stack.

### Out of scope
- Payment integrations (Pix automation, bank APIs), receipts/attachments.
- Bill edit history/audit log; bill reminders/notifications (PRD leaves notifications out).
- Splitting bills between the couple, categories customization, CSV export.
- Any auth or multi-household support.

## Data model (Prisma)

`Bill`:
- `id`: String (UUID/cuid)
- `title`: String (required, trimmed, 1–120 chars)
- `amount`: Float (R$; stored positive; 0 < amount ≤ 999999.99)
- `category`: Enum `MORADIA | UTILIDADES | ASSINATURAS | CARTAO | EDUCACAO | OUTROS`
- `monthRef`: String `YYYY-MM` (the month the bill belongs to)
- `dueDay`: Int 1–31 (day of the month; if the month has no such day, due date clamps to the month's last day)
- `isFixed`: Boolean (default false — eligible for "copy from previous month")
- `status`: Enum `PENDENTE | PAGO`
- `paidBy`: Enum `NINGUEM | HERBERT | JESSIKA`
- `paidAt`: DateTime?
- `notes`: String? (≤ 500 chars; Pix key or invoice link)
- `createdAt`: DateTime (default now)

No other model changes (the `completedBy` amendment to `Task` is already merged).

## Functional requirements

- **FR-1 Month navigation.** A `< Mês Ano >` switcher at the top of the Contas tab (mockup 03). Arrows move one month at a time, into the past and the future; the current month is highlighted when first opening the tab. The selected month drives the list, the summary cards and the FAB context.
- **FR-2 Summary cards + progress bar.** Three cards computed in real time from the selected month's bills: **Total do Mês** (sum of all), **Já Pago** (sum of `PAGO`, emerald), **Falta Pagar** (sum of `PENDENTE`, amber) — all formatted `R$ 1.240,00` (pt-BR). Below them, "Progresso do pagamento" bar: `percent = pago/total`, emerald fill, label "X% pago"; 0% when there are bills but none paid; when the month has no bills, cards show `R$ 0,00` and the bar section is hidden.
- **FR-3 Bill list.** Rows per mockup 03: category icon (Lucide), title, `R$ <amount> • vence dia <dueDay> • <status>`; badge `PAGO` (emerald, with "PAGO por <name>") or `PENDENTE` (amber). When the due date (month+dueDay clamped, America/Sao_Paulo) is today, the row shows a "vence hoje" alert (amber); when it is past and still `PENDENTE`, an "atrasada" alert (red).
- **FR-4 One-tap pay + undo.** "Marcar como Pago" sets `status=PAGO`, `paidBy` = active profile, `paidAt` = now, with brief visual feedback and an **Undo** affordance (toast/action) for accidental taps. Undo reverts to `PENDENTE`, clears `paidBy`/`paidAt`. Paying an already-paid bill is a no-op (idempotent, no duplicate state change).
- **FR-5 CRUD via bottom sheet.** The FAB on the Contas tab opens the bill sheet (create/edit): Título, Valor (BRL input accepting `245,90` and `245.90`, normalized on blur), Categoria (chips, default OUTROS), Dia de vencimento (1–31), flag "Conta fixa mensal", Observações/Pix. Editing reuses the sheet pre-filled; delete requires confirmation (same pattern as tasks). Unpay/edit remains allowed on paid bills (see assumptions).
- **FR-6 Copy fixed bills.** *(Amended after review: the button shows whenever the selected month has zero bills, even without fixed bills in the previous month.)* Show "Copiar contas fixas do mês anterior" while the selected month has no bills (mockup 03). Tapping copies every `isFixed` bill from the immediately previous `monthRef` into the selected month: same title, category, dueDay, notes and amount, `status=PENDENTE`, `paidBy=NINGUEM`, `paidAt=null`. Feedback confirms how many were copied; the button disappears as soon as the month has any bills. If the previous month has no fixed bills, a toast says there was nothing to copy.
- **FR-7 Tab indicator.** The Contas tab shows a small green dot when the **current** month has any `PENDENTE` bill that is overdue or due today (mockup 03 shows a dot on the Contas icon); hidden otherwise.
- **FR-8 Sync.** Bills reuse the PR-1 sync pattern: poll every 5 s + refetch on focus/`visibilitychange` + refetch after each mutation, so both phones converge.
- **FR-9 UI language.** All user-facing text in pt-BR; code/comments/docs in English.

## Acceptance criteria

- **AC-1 Month navigation and empty state.**
  Given the Contas tab, when the user opens it, then the current month ("Novembro 2026" style) is selected; when `<`/`>` is tapped, the list, cards and progress update to that month; when a month has no bills, then cards show `R$ 0,00`, the progress section is hidden, an empty-state message is shown and the copy button is shown *(amended: always on empty months)*.
- **AC-2 Summary math.**
  Given a month with bills totaling R$ 1.240,00 where R$ 850,00 are paid, then the cards show Total R$ 1.240,00, Já Pago R$ 850,00 (emerald), Falta Pagar R$ 390,00 (amber) and the progress bar reads "68,5% pago" with a proportionally filled bar.
- **AC-3 Pay with one tap.**
  Given a PENDENTE bill and active profile Herbert, when "Marcar como Pago" is tapped, then the row becomes PAGO with badge "PAGO por Herbert", `paidAt` is set to now, a brief confirmation with **Undo** appears; the summary cards and progress bar update immediately.
- **AC-4 Undo.**
  Given a bill paid in AC-3, when Undo is tapped before it expires, then the bill returns to PENDENTE with `paidBy=NINGUEM` and `paidAt` cleared, and the cards update. Given no undo is taken, the paid state persists after reload.
- **AC-5 Idempotent pay.**
  Given a bill already PAGO, when a second pay request for the same bill arrives (e.g. from the other phone), then the API keeps the original state and values (no error surfaced that breaks the UI, no duplicate rows or state churn).
- **AC-6 Create validation (unhappy paths).**
  Given the bill sheet is open: a blank/whitespace title blocks saving with an inline error; amount `0`, negative or unparseable blocks saving; `dueDay` outside 1–31 blocks saving; description/notes over 500 characters block saving. Valid input `245,90` is stored as `245.9` and displayed as `R$ 245,90`.
- **AC-7 Edit and delete.**
  Given an existing bill, tapping its row opens the sheet pre-filled; changing the amount and saving updates the row and cards immediately. Delete requires confirmation; confirmed delete removes the row and updates the cards; cancel changes nothing.
- **AC-8 Due-date alerts and clamping.**
  Given today is Nov 29, 2026: a PENDENTE bill with dueDay 29 in the viewed month shows "vence hoje" (amber) — only on the exact clamped date; dueDay 10 shows "atrasada" (red) in **any** viewed month, because the due date is computed from the bill's own `monthRef` *(amended after review, confirming assumption 7)*; a PAGO bill shows no due alert. Given dueDay 31 in a 30-day month, the due date clamps to day 30 (no alert before the last day; overdue logic uses the clamped date).
- **AC-9 Copy fixed bills (happy path).**
  Given Outubro has 3 fixed bills and Novembro has none, when the copy button is tapped, then 3 PENDENTE bills appear in Novembro with the same title/category/dueDay/notes/amount, `paidBy=NINGUEM`, and the button disappears. Given a fixed bill is paid in Outubro, the copy is still PENDENTE (payment status is never copied).
- **AC-10 Copy edge cases.**
  Given the selected month already has at least one bill, then the copy button is not rendered. Given the previous month has no fixed bills, tapping copy (when reachable) shows a "nada a copiar" feedback and creates nothing.
- **AC-11 Tab indicator.**
  Given the current month has a PENDENTE bill that is overdue or due today, then the Contas tab shows a green dot; when all current-month bills are paid (or nothing is due/overdue), the dot is hidden. Viewing other months does not change the dot.
- **AC-12 Cross-device sync.**
  Given phones A and B on the Contas tab, when B marks a bill as paid, then A reflects it within 5 s (or immediately after refocusing), and A's summary cards match B's.
- **AC-13 Persistence.**
  Given bills created and paid, when the container restarts (`docker compose restart`), then all bills, paid state, `paidBy` and `paidAt` survive (same `/app/data` volume).
- **AC-14 Regression guard for tasks.**
  Given the bills module added, the Tasks/Routines suite still passes unchanged (no route or hook regressions; `useTasks` behavior intact).

## Assumptions to confirm in review

1. Paid bills remain editable (title/amount/notes); "unpay" is only via the Undo affordance or editing status. No restriction beyond that.
2. Copy keeps the previous month's **amount** (utilities change month to month; the user edits after copying — faster than retyping everything).
3. The copy button only appears when the selected month has zero bills (not merely when it lacks fixed ones), matching the PRD's "quando um novo mês ainda não tiver lançamentos".
4. Green dot on the Contas tab reflects overdue/due-today pending bills of the **current** month regardless of the month being viewed.
5. Category default in the sheet is OUTROS; due day is required.
6. Amount cap 999999.99 and title ≤ 120 / notes ≤ 500 chars (mirrors task limits).
7. *(Confirmed by review)* "Atrasada" renders in any viewed month whenever the bill's clamped due datetime (computed from its own `monthRef`) has passed and the bill is still PENDENTE; "vence hoje" only on the exact date.
8. No pagination for bills (a household has < 50/month); revisit with #11 hardening if it ever grows.

## Technical notes

- **Reuse:** follow the PR-1 architecture — pure logic in `src/lib/` (no Prisma/React imports): `currency.ts` (parse "245,90"/"245.90" → number; format → "R$ 245,90" with pt-BR grouping), `summary.ts` (totals + percent, percent with one decimal like 68,5%), `duedate.ts` (`dueDate(monthRef, dueDay)` with month-length clamp + `isDueToday`/`isOverdue` in America/Sao_Paulo). Unit-test these hard (AC-2, AC-6, AC-8 edges).
- **API:** `GET /api/bills?month=YYYY-MM`, `POST /api/bills`, `PATCH/DELETE /api/bills/[id]`, `POST /api/bills/[id]/pay` (idempotent guard via conditional `updateMany` like the claim/complete routes — see issues #10/#6 pattern), `POST /api/bills/[id]/unpay`, `POST /api/bills/copy-fixed` (body `{ monthRef }`, copies from previous month server-side). Validation shared between sheet and API via `src/lib/validation.ts` patterns.
- **UI:** `src/app/contas/` replaces the placeholder; components: `month-switcher`, `summary-cards`, `payment-progress`, `bill-row`, `bill-sheet` (reuses the task-sheet motion/ ergonomics), `copy-fixed-button`; `useBills` hook mirrors `useTasks` (5 s poll + focus + post-mutation refetch). Green dot lives in `bottom-nav.tsx` fed by the bills hook.
- **Tests:** Vitest for all pure logic; Playwright e2e per AC (mobile viewport, own dev server on :3123). Seed helper for two-month scenarios (Outubro fixed bills → Novembro copy).

### Ordered task list (vertical slices)

1. **Schema & API core:** `Bill` model + migration, `GET/POST /api/bills` with shared validation, `useBills` hook wired to a basic Contas list replacing the placeholder — medium.
2. **Summary & progress:** `currency.ts` + `summary.ts` pure functions with Vitest edges (AC-2, AC-6), summary cards + progress bar UI — medium.
3. **Bill sheet CRUD:** create/edit sheet (BRL input, category chips, dueDay, fixed flag, notes), `PATCH/DELETE` + confirmation (AC-6, AC-7) — medium.
4. **Pay/unpay:** `pay` (idempotent, atomic guard) + `unpay` endpoints, one-tap button with feedback + Undo toast (AC-3..AC-5) — small/medium.
5. **Due-date logic & alerts:** `duedate.ts` (clamp, due-today, overdue) with unit edges incl. Feb/clamp (AC-8), row alert styles, green-dot tab indicator (AC-11) — small.
6. **Copy fixed bills:** `copy-fixed` endpoint + button/toasts (AC-9, AC-10) — small.
7. **Month navigation & empty states:** switcher, empty state, button visibility rules (AC-1, AC-10) — small.
8. **Sync & regression:** focus/visibility refetch wired (AC-12), full regression pass of tasks suite (AC-14), persistence check via compose restart (AC-13) — small.
9. **E2E coverage & polish:** Playwright suites mapping to ACs, final pass against mockup 03, test report — medium.

Checkpoints: after tasks 2 and 5 the build and unit suite must be green; after task 9 every AC has at least one test (definition of done in `CLAUDE.md`).
