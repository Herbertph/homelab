# Test cases — HomeOps Bills Module (PR 2)

Spec: `docs/specs/homeops-bills-module.md`
Branch: `feature/homeops-bills-module`
Environment under test: local Node 22 + Next.js dev server on port `3123` (`scripts/e2e-server.mjs`, SQLite `data/e2e.db`) and the Docker image built from `Dockerfile` (host port `3001` for the persistence check).
TC numbering continues the global sequence: the tasks module owns TC-1..TC-48, the bills module uses TC-49 onward.

## Traceability summary

| Acceptance criterion | Test cases |
| --- | --- |
| AC-1 Month navigation and empty state | TC-49, TC-61, TC-65 |
| AC-2 Summary math | TC-50 |
| AC-3 Pay with one tap | TC-51 |
| AC-4 Undo | TC-52 |
| AC-5 Idempotent pay | TC-53 |
| AC-6 Create validation | TC-54 |
| AC-7 Edit and delete | TC-55 |
| AC-8 Due-date alerts and clamping | TC-56, TC-62 |
| AC-9 Copy fixed bills | TC-57 |
| AC-10 Copy edge cases | TC-58 |
| AC-11 Tab indicator | TC-59 |
| AC-12 Cross-device sync | TC-60, TC-63 |
| AC-13 Persistence after restart | TC-67 |
| AC-14 Tasks regression guard | TC-68 |
| FR-1/FR-2 interface quality (mockup 03) | TC-66 |
| FR-6 copy concurrency (robustness) | TC-64 |

## Test cases

### TC-49: the Contas tab opens on the current month and navigates
- **Acceptance criterion:** AC-1
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active; one bill in the current month.
- **Test data:** bill `Internet Fibra`, R$ 119,90, `monthRef` = current month.
- **Steps:**
  1. Open `/contas`.
  2. Tap `<` (Mês anterior).
  3. Tap `>` (Próximo mês).
- **Expected result:** the current month ("Novembro 2026" style) is shown first with its bill; the previous month shows `R$ 0,00` cards, no progress bar (hidden), the empty-state message and the copy button; going forward returns to the current month and its bill.
- **Automated by:** `e2e/bills.spec.ts` › `TC-49 (AC-1): opens on the current month and navigates between months`
- **Status:** Pass

### TC-50: summary cards and progress bar follow AC-2
- **Acceptance criterion:** AC-2
- **Priority:** high
- **Type:** functional
- **Preconditions:** one paid (R$ 850,00) and one pending (R$ 390,00) bill in the current month.
- **Steps:**
  1. Seed both bills and pay the R$ 850,00 one via the API.
  2. Open `/contas`.
- **Expected result:** Total do Mês `R$ 1.240,00`, Já Pago `R$ 850,00` (emerald), Falta Pagar `R$ 390,00` (amber), "68,5% pago" and a progress bar with `aria-valuenow = 68.5`, filled proportionally.
- **Automated by:** `e2e/bills.spec.ts` › `TC-50 (AC-2): summary cards and progress bar follow the month`
- **Status:** Pass

### TC-51: one tap pays the bill and offers Undo
- **Acceptance criterion:** AC-3
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active; one pending bill.
- **Test data:** `Água Cagece`, R$ 89,50.
- **Steps:**
  1. Tap `Marcar como Pago`.
  2. Read the row, the toast and the API.
- **Expected result:** the row becomes PAGO with "PAGO por Herbert", `paidAt` is set, a "Conta paga por Herbert." toast with an `Desfazer` action appears, and the progress reads "100% pago".
- **Automated by:** `e2e/bills.spec.ts` › `TC-51 (AC-3): one tap pays the bill and offers Undo`
- **Status:** Pass

### TC-52: Undo reverts the payment; without undo it persists
- **Acceptance criterion:** AC-4
- **Priority:** high
- **Type:** functional
- **Preconditions:** one pending bill.
- **Steps:**
  1. Pay the bill, then tap `Desfazer`.
  2. Verify the row, cards and API.
  3. Pay again without undoing, reload the page.
- **Expected result:** after Undo the bill is PENDENTE with `paidBy = NINGUEM`, `paidAt = null` and "0% pago"; after paying again and reloading it stays "PAGO por Herbert".
- **Automated by:** `e2e/bills.spec.ts` › `TC-52 (AC-4): Undo reverts the payment and cards; without undo the state persists`
- **Status:** Pass

### TC-53: paying twice keeps the original payment
- **Acceptance criterion:** AC-5
- **Priority:** high
- **Type:** functional
- **Preconditions:** one pending bill.
- **Steps:**
  1. `POST /api/bills/<id>/pay` as Herbert.
  2. Send the same request again as Jéssika.
- **Expected result:** the first call reports `changed: true`; the second reports `changed: false`; `paidBy` stays HERBERT and `paidAt` is unchanged (idempotent, no state churn).
- **Automated by:** `e2e/bills.spec.ts` › `TC-53 (AC-5): paying twice keeps the original payment untouched`
- **Status:** Pass

### TC-54: the sheet blocks invalid bills and normalizes the amount
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** negative / boundary
- **Preconditions:** Contas tab open.
- **Test data:** blank title; amount `0`, `abc`, `-5`, `1000000`; dueDay `32`; notes of 501 chars; valid `245,90`.
- **Steps:**
  1. Submit each invalid value and read the inline error.
  2. Submit `245,90` and check the row/API.
  3. Bypass the sheet and post `-5` and `1000000` directly to the API.
- **Expected result:** every invalid input is blocked with its pt-BR message (or HTTP 400 at the API); `245,90` is stored as `245.9` and displayed `R$ 245,90`.
- **Automated by:** `e2e/bills.spec.ts` › `TC-54 (AC-6): the sheet blocks invalid bills and stores 245,90 as 245.9`
- **Status:** Pass

### TC-55: editing updates the row and delete needs confirmation
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** functional
- **Preconditions:** one bill created through the sheet.
- **Steps:**
  1. Open the bill, change the amount to `150,00` and save.
  2. Reopen it, tap `Excluir conta`, cancel; then delete and confirm.
- **Expected result:** the row and the summary update to `R$ 150,00`; cancelling keeps the bill; confirming removes it and the cards return to `R$ 0,00`.
- **Automated by:** `e2e/bills.spec.ts` › `TC-55 (AC-7): edits a bill and deletes it only after confirmation`
- **Status:** Pass

### TC-56: due-today and overdue alerts, never on paid bills
- **Acceptance criterion:** AC-8
- **Priority:** high
- **Type:** functional
- **Preconditions:** a bill due today in the current month; overdue and paid bills in the previous month.
- **Steps:**
  1. Open the current month and read the due-today row.
  2. Navigate to the previous month and read the overdue and paid rows.
- **Expected result:** "vence hoje" (amber) on the due-today bill; "atrasada" (red) on the pending overdue one; the paid row shows "PAGO por …" and no due alert.
- **Automated by:** `e2e/bills.spec.ts` › `TC-56 (AC-8): due-today and overdue alerts, never on paid bills`
- **Status:** Pass

### TC-57: copy the previous month's fixed bills
- **Acceptance criterion:** AC-9
- **Priority:** high
- **Type:** functional
- **Preconditions:** previous month has two fixed bills (one paid) and one non-fixed; selected month is empty.
- **Steps:**
  1. Tap `Copiar contas fixas do mês anterior`.
  2. Read the toast and the API.
- **Expected result:** exactly the two fixed bills are copied as PENDENTE/NINGUEM with the same title, amount, category, dueDay and notes; the paid state is not copied; the button disappears; the original stays paid.
- **Automated by:** `e2e/bills.spec.ts` › `TC-57 (AC-9): copies the previous month fixed bills as pending`
- **Status:** Pass

### TC-58: copy button visibility and the empty previous month
- **Acceptance criterion:** AC-10
- **Priority:** medium
- **Type:** negative
- **Preconditions:** a bill in the current month; then an empty month whose previous has no fixed bills.
- **Steps:**
  1. Open the month with bills and look for the copy button.
  2. Clear the data, go to the next month and tap copy.
- **Expected result:** the button is not rendered when the month has bills; with no fixed bills it shows "Nada para copiar no mês anterior." and creates nothing.
- **Automated by:** `e2e/bills.spec.ts` › `TC-58 (AC-10): the copy button is hidden when bills exist and reports an empty previous month`
- **Status:** Pass

### TC-59: the Contas tab shows a green dot while a bill is due or late
- **Acceptance criterion:** AC-11
- **Priority:** high
- **Type:** functional
- **Preconditions:** a pending bill due today in the current month.
- **Steps:**
  1. Open Contas; observe the tab dot.
  2. Navigate to another month; the dot must stay.
  3. Pay the bill and refocus.
- **Expected result:** the green dot is visible while the current month has an overdue/due-today pending bill (even when viewing another month) and disappears once it is paid.
- **Automated by:** `e2e/bills.spec.ts` › `TC-59 (AC-11): the Contas tab shows a green dot while a bill is due today or late`
- **Status:** Pass

### TC-60: a payment reaches the other phone after refocus
- **Acceptance criterion:** AC-12
- **Priority:** high
- **Type:** functional
- **Preconditions:** two browser contexts on Contas (Herbert and Jéssika).
- **Steps:**
  1. B pays the bill.
  2. Focus A.
- **Expected result:** A shows "PAGO por Jéssika" and "100% pago" within 5 s of refocusing.
- **Automated by:** `e2e/bills.spec.ts` › `TC-60 (AC-12): a payment on one phone reaches the other after refocus`
- **Status:** Pass

### TC-61: the month arrows work into the future
- **Acceptance criterion:** AC-1
- **Priority:** medium
- **Type:** functional
- **Preconditions:** Contas open.
- **Steps:**
  1. Tap `>`.
- **Expected result:** the next month is shown with the empty state.
- **Automated by:** `e2e/bills.spec.ts` › `TC-61 (AC-1): month arrows work into the future`
- **Status:** Pass

### TC-62: a due day past the month length clamps to the last day
- **Acceptance criterion:** AC-8
- **Priority:** high
- **Type:** boundary
- **Preconditions:** current month; bills with dueDay = the month's length and dueDay 31.
- **Steps:**
  1. Seed both bills.
  2. Read the due alerts.
- **Expected result:** both bills behave identically (same clamped due date): no alert before the last day; "vence hoje" when the clamped date is today. A 31 in a 30-day month never produces an alert before day 30.
- **Automated by:** `e2e/bills.spec.ts` › `TC-62 (AC-8): a due day past the month length clamps to the last day`
- **Status:** Pass

### TC-63: an untouched phone sees the payment through polling
- **Acceptance criterion:** AC-12
- **Priority:** high
- **Type:** functional
- **Preconditions:** two contexts on Contas, A untouched.
- **Steps:**
  1. B pays the bill.
  2. Wait up to 5 s without focusing or clicking A.
- **Expected result:** A shows "PAGO por Jéssika" through the 5 s poll.
- **Automated by:** `e2e/bills.spec.ts` › `TC-63 (AC-12): an untouched device sees a payment through polling`
- **Status:** Pass

### TC-64: concurrent copy requests do not duplicate the month
- **Acceptance criterion:** FR-6 (robustness)
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** previous month with two fixed bills; selected month empty.
- **Steps:**
  1. Fire two `POST /api/bills/copy-fixed` requests concurrently.
  2. Read the month's bills and the status codes.
- **Expected result:** exactly two bills are created (one copy of each fixed bill); one request answers 201 and the other 409 ("Este mês já tem contas."); no duplicates and no 500.
- **Automated by:** `e2e/bills.spec.ts` › `TC-64 (FR-6): concurrent copy requests do not duplicate the month`
- **Status:** Pass

### TC-65: the FAB creates the bill in the month being viewed
- **Acceptance criterion:** AC-1
- **Priority:** high
- **Type:** functional
- **Preconditions:** Contas open on the current month.
- **Steps:**
  1. Navigate to the previous month.
  2. Create a bill with the FAB.
  3. Open the current month.
- **Expected result:** the new bill is stored with the previous month's `monthRef`, appears in that month's list and not in the current month's.
- **Automated by:** `e2e/bills.spec.ts` › `TC-65 (AC-1): the FAB creates the bill in the viewed month`
- **Status:** Pass

### TC-66: the Contas shell holds up at 360/412/800/1400
- **Acceptance criterion:** FR-1/FR-2 and mockup 03
- **Priority:** high
- **Type:** functional (visual/layout)
- **Preconditions:** current month with one paid and one pending bill (total R$ 1.240,00, 68,5% paid).
- **Steps:**
  1. Open Contas at each viewport and measure `scrollWidth` vs `innerWidth`.
  2. Verify the summary group, nav and FAB are inside the viewport and the FAB sits above the nav.
  3. Open the bill sheet, measure it, press Escape.
- **Expected result:** no horizontal overflow at any width; the 3 summary cards and 68,5% progress remain visible; the desktop column stays at `max-w-md`; the sheet fits the viewport; screenshots at all four widths.
- **Automated by:** `e2e/bills.spec.ts` › `TC-66 (FR-1/FR-2, mockup 03): the Contas layout holds at 360, 412, 800 and 1400 px`
- **Status:** Pass

### TC-67: bills and payment state survive a container restart
- **Acceptance criterion:** AC-13
- **Priority:** high
- **Type:** functional
- **Preconditions:** current branch built as the Docker image and running on host port `3001` with the `homeops-data` volume.
- **Test data:** one pending bill and one paid bill (`paidBy`, `paidAt` recorded).
- **Steps:**
  1. `docker compose up -d --build` (project `homelab`, `HOMEOPS_PORT=3001`); wait healthy.
  2. Create the bills through the API and pay one.
  3. `docker restart homeops` (or `docker compose restart`).
  4. `GET /api/bills` after the container is healthy again.
- **Expected result:** both bills, the PAGO status, `paidBy` and `paidAt` are unchanged after the restart (SQLite on `/app/data`), and the bills migration is applied.
- **Automated by:** manual Docker check — evidence in `docs/test-reports/homeops-bills-module.md`
- **Status:** Pass

### TC-68: the tasks module still passes unchanged
- **Acceptance criterion:** AC-14
- **Priority:** high
- **Type:** regression
- **Preconditions:** the bills module merged into the shell and nav.
- **Steps:**
  1. Run the whole e2e suite (tasks + profile + sync + UI + bills).
  2. Run the 43 task/profile unit tests.
- **Expected result:** all tasks/profile/sync/UI tests pass; `useTasks` polling, claim/complete, recurrence and the nav badge behave as before.
- **Automated by:** the existing tasks suites (`e2e/tasks.spec.ts`, `e2e/ui.spec.ts`, `e2e/sync.spec.ts`, `e2e/api-guards.spec.ts`, `e2e/profile.spec.ts`) — result in the report
- **Status:** Pass

## Not covered

- **Real phone / PWA install**: not automatable; the manifest is verified by TC-31.
- **Payment integrations (Pix/bank)**: out of scope.
- **Bill edit history / reminders / splitting bills**: out of scope.
- **Concurrent edit-vs-pay**: two different bills or an edit racing a payment are out of the ACs; only the concurrent copy (TC-64) and double-pay (TC-53) cases were probed.
- **Long-term data volume (no pagination)**: accepted assumption 8; not load-tested.
