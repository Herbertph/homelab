# Test cases — HomeOps App Foundation & Tasks Module (PR 1)

Spec: `docs/specs/homeops-foundation-tasks.md`
Branch: `fix/review-should-fixes` (round 3; originally `feature/homeops-foundation-tasks`)
Environment under test: local Node 22 + Next.js dev server on port `3123` (`scripts/e2e-server.mjs`, SQLite `data/e2e.db`) and the Docker image built from `Dockerfile`.

**Retest 2026-11-29 (`eb2b430`):** issues #1–#5 verified fixed — TC-36, TC-37, TC-40, TC-41 and TC-42 now pass; all 39 e2e and 43 unit tests pass. Issue #6 (failure-path atomicity of completion) was opened in the same retest and is a minor backlog item.

**Retest 2026-11-29 (`ac692c7`, review follow-ups):** issues #8, #9 and #10 verified fixed — TC-19 now derives its dates from `now`, `.env.example` is tracked and the clean-clone setup works (TC-46), and the claim route is a single conditional update (TC-43, TC-44) with the 404 path preserved (TC-45). All 42 e2e and 43 unit tests pass.

**Retest 2026-11-29 (`f63d062`, review suggestions):** issues #13 and #14 verified — the dead `activeProfileLabel` export is gone with no references left (TC-48), and the viewport meta no longer sets `maximum-scale`, with a real pinch gesture raising the visual viewport scale (TC-47). TC-34 now also covers 412 px. All 43 e2e and 43 unit tests pass.

## Traceability summary

| Acceptance criterion | Test cases |
| --- | --- |
| AC-1 Profile picker on first use | TC-1, TC-2, TC-36 |
| AC-2 Profile switcher | TC-3, TC-4, TC-5 |
| AC-3 Create a task (happy path) | TC-6 |
| AC-4 Create validation (unhappy paths) | TC-7, TC-8, TC-9, TC-10 |
| AC-5 Edit and delete | TC-11, TC-12 |
| AC-6 Urgent banner behavior | TC-13, TC-14, TC-15 |
| AC-7 "Peguei" | TC-16, TC-17, TC-43, TC-44, TC-45 |
| AC-8 "Concluir" a non-recurring task | TC-18 |
| AC-9 "Concluir" a recurring task (normal case) | TC-19, TC-37 |
| AC-10 Recurring completion edge cases | TC-20, TC-21 |
| AC-11 Filters and empty states | TC-22, TC-23, TC-24 |
| AC-12 Navigation badge | TC-25, TC-26 |
| AC-13 Cross-device sync | TC-27, TC-28 |
| AC-14 Delete safety for recurring tasks | TC-29 |
| AC-15 Persistence across container restart | TC-30 |
| AC-16 PWA and Docker run | TC-31, TC-32 |
| AC-17 Contas placeholder | TC-33 |
| FR-2/FR-12 + interface quality (mockups 01/02/04) | TC-34, TC-35, TC-38, TC-39, TC-40, TC-41, TC-42 |
| Repository setup (review S-2) | TC-46 |
| Accessibility (review R-2) | TC-47 |
| Review cleanup (review R-1) | TC-48 |

## Test cases

### TC-1: first open asks who is using the device and remembers the answer
- **Acceptance criterion:** AC-1
- **Priority:** high
- **Type:** functional
- **Preconditions:** fresh browser context, empty `localStorage`, no tasks in the database.
- **Test data:** profile `Jéssika`.
- **Steps:**
  1. Open `/inicio` with an empty `localStorage`.
  2. Choose `Jéssika` in the picker.
  3. Reload the page.
- **Expected result:** the picker "Quem está usando este dispositivo?" is shown with exactly two options (Herbert, Jéssika); after choosing Jéssika the header shows Jéssika pressed; after reload the picker is not shown and Jéssika is still pressed.
- **Automated by:** `e2e/profile.spec.ts` › `TC-1 (AC-1): asks who is using the device and remembers the answer`
- **Status:** Pass

### TC-2: the profile picker offers exactly the two residents
- **Acceptance criterion:** AC-1
- **Priority:** medium
- **Type:** functional / accessibility
- **Preconditions:** fresh browser context, empty `localStorage`.
- **Test data:** none.
- **Steps:**
  1. Open `/inicio`.
  2. Count the buttons inside the picker dialog.
- **Expected result:** the dialog exposes exactly two buttons, "Herbert" and "Jéssika", and nothing else.
- **Automated by:** `e2e/profile.spec.ts` › `TC-2 (AC-1): the picker offers exactly Herbert and Jéssika`
- **Status:** Pass

### TC-3: the header switcher changes the active profile instantly
- **Acceptance criterion:** AC-2
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert is the active profile.
- **Test data:** switch to `Jéssika`.
- **Steps:**
  1. Pick Herbert in the gate.
  2. Press the Jéssika button in the "Trocar perfil" group.
  3. Read `localStorage.homeops.profile`.
- **Expected result:** the header shows Jéssika pressed immediately and `localStorage` holds `JESSIKA`.
- **Automated by:** `e2e/profile.spec.ts` › `TC-3 (AC-2): the header switcher changes the active profile instantly`
- **Status:** Pass

### TC-4: an invalid stored profile shows the picker again
- **Acceptance criterion:** AC-2
- **Priority:** medium
- **Type:** negative
- **Preconditions:** browser with `localStorage`.
- **Test data:** `homeops.profile = "MALFORMED"`.
- **Steps:**
  1. Set `localStorage.homeops.profile` to an invalid value.
  2. Reload `/inicio`.
- **Expected result:** the picker is shown again.
- **Automated by:** `e2e/profile.spec.ts` › `TC-4 (AC-2): shows the picker again when the stored profile is invalid`
- **Status:** Pass

### TC-5: a task claimed after switching profiles belongs to the new profile
- **Acceptance criterion:** AC-2
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active, one PENDENTE task.
- **Test data:** task title `Limpar caixa de areia`; switch to Jéssika.
- **Steps:**
  1. Create the task.
  2. Switch the header to Jéssika.
  3. Tap `Peguei`.
- **Expected result:** the card shows an `EM ANDAMENTO` status and a "Jéssika" badge; `GET /api/tasks` reports `assignedTo = JESSIKA`.
- **Automated by:** `e2e/profile.spec.ts` › `TC-5 (AC-2): a claim after switching profiles belongs to the new profile`
- **Status:** Pass

### TC-6: create a task from the bottom sheet (happy path)
- **Acceptance criterion:** AC-3
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active, empty database.
- **Test data:** title `Trocar lâmpada da sala`, category `MANUTENÇÃO`, priority `NORMAL`, assigned to `Herbert`, no recurrence.
- **Steps:**
  1. Tap the `+` (Nova tarefa) button.
  2. Fill the title, pick category/priority/assignee.
  3. Tap `Salvar`.
- **Expected result:** the sheet closes and the task appears in Início as PENDENTE with those attributes.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-6 (AC-3): creates a task from the bottom sheet`
- **Status:** Pass

### TC-7: a blank or whitespace-only title is rejected
- **Acceptance criterion:** AC-4
- **Priority:** high
- **Type:** negative
- **Preconditions:** new-task sheet open.
- **Test data:** title `"   "`.
- **Steps:**
  1. Open the new-task sheet.
  2. Type three spaces in Título.
  3. Tap `Salvar`.
- **Expected result:** saving is blocked, an inline error "Informe um título." is shown, nothing is persisted (`GET /api/tasks` is empty).
- **Automated by:** `e2e/tasks.spec.ts` › `TC-7 (AC-4): blocks a blank title`
- **Status:** Pass

### TC-8: a title longer than 120 characters is rejected
- **Acceptance criterion:** AC-4
- **Priority:** high
- **Type:** boundary
- **Preconditions:** new-task sheet open.
- **Test data:** title of 121 `a` characters.
- **Steps:**
  1. Type the 121-character title.
  2. Tap `Salvar`.
- **Expected result:** saving is blocked with an inline error mentioning 120; nothing is persisted.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-8 (AC-4): blocks titles longer than 120 characters`
- **Status:** Pass

### TC-9: a description longer than 500 characters is rejected
- **Acceptance criterion:** AC-4
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** new-task sheet open.
- **Test data:** valid title `Tarefa válida`, description of 501 `b` characters.
- **Steps:**
  1. Type the title and the 501-character description.
  2. Tap `Salvar`.
- **Expected result:** saving is blocked with an inline error mentioning 500; nothing is persisted.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-9 (AC-4): blocks descriptions longer than 500 characters`
- **Status:** Pass

### TC-10: exactly 120 title characters and 500 description characters are accepted
- **Acceptance criterion:** AC-4
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** new-task sheet open, empty database.
- **Test data:** title of exactly 120 `a`, description of exactly 500 `b`.
- **Steps:**
  1. Type both boundary values.
  2. Tap `Salvar`.
- **Expected result:** the sheet closes and the task is persisted with the full 120-character title.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-10 (AC-4): accepts the 120/500 character boundaries`
- **Status:** Pass

### TC-11: editing the priority updates the card immediately
- **Acceptance criterion:** AC-5
- **Priority:** high
- **Type:** functional
- **Preconditions:** one PENDENTE task, Herbert active.
- **Test data:** task `Limpar a rede`; change priority to `URGENTE`.
- **Steps:**
  1. Create the task.
  2. Tap its title to open the edit sheet (pre-filled).
  3. Pick priority `URGENTE` and save.
- **Expected result:** the card shows the urgent state at once and the banner shows "URGENTE: Limpar a rede".
- **Automated by:** `e2e/tasks.spec.ts` › `TC-11 (AC-5): edits a task and the card updates immediately`
- **Status:** Pass

### TC-12: deleting asks for confirmation and cancelling changes nothing
- **Acceptance criterion:** AC-5
- **Priority:** high
- **Type:** negative
- **Preconditions:** one PENDENTE task open in the edit sheet.
- **Test data:** task `Limpar a rede`.
- **Steps:**
  1. Open the task sheet and tap `Excluir tarefa`.
  2. Tap `Cancelar` in the confirmation.
  3. Confirm the task still exists.
  4. Tap `Excluir tarefa` again and confirm with `Excluir`.
- **Expected result:** after cancelling the task is still visible and present in the API; after confirming it is removed from every view.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-12 (AC-5): delete needs confirmation and cancelling keeps the task`
- **Status:** Pass

### TC-13: the urgent banner shows the title and dismisses only for the session
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** functional
- **Preconditions:** one task with priority URGENTE on Início.
- **Test data:** task `Lâmpada da sala queimada`.
- **Steps:**
  1. Create the task and set priority URGENTE.
  2. Tap the banner `×` (Dispensar alerta).
  3. Reload the page.
- **Expected result:** the banner shows "URGENTE: Lâmpada da sala queimada" before dismissing; it disappears after `×`; it is back after reload while the task is open.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-13 (AC-6): the urgent banner dismisses for the current page session`
- **Status:** Pass

### TC-14: no banner without open urgent tasks
- **Acceptance criterion:** AC-6
- **Priority:** high
- **Type:** negative
- **Preconditions:** empty database, Herbert active.
- **Test data:** one NORMAL task `Comprar detergente`.
- **Steps:**
  1. Create the NORMAL task.
  2. Inspect Início.
- **Expected result:** no urgent banner (no `status` region with the URGENTE prefix) is rendered.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-14 (AC-6): no banner without open urgent tasks`
- **Status:** Pass

### TC-15: an urgent category alone triggers the banner
- **Acceptance criterion:** AC-6
- **Priority:** medium
- **Type:** functional
- **Preconditions:** empty database.
- **Test data:** title `Vazamento no banheiro`, category `URGENTE`, priority `NORMAL`.
- **Steps:**
  1. Create the task with category URGENTE and priority NORMAL.
  2. Inspect Início.
- **Expected result:** the pulsing red banner appears with the task title.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-15 (AC-6): an urgent category alone triggers the banner`
- **Status:** Pass

### TC-16: "Peguei" moves the task to EM ANDAMENTO with the profile badge
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active, one PENDENTE task.
- **Test data:** task `Limpar caixa de areia`.
- **Steps:**
  1. Tap `Peguei` on the card.
- **Expected result:** the task shows `EM ANDAMENTO` and a "Herbert" badge.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-16 (AC-7): Peguei moves the task to EM ANDAMENTO with the profile badge`
- **Status:** Pass

### TC-17: a second device sees a claim within 5 seconds without reload
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** functional
- **Preconditions:** two browser contexts on Início with different profiles; one open task.
- **Test data:** Herbert claims `Limpar a caixa de areia`; Jéssika's browser stays untouched.
- **Steps:**
  1. Create the task from device B.
  2. On device A (Herbert), tap `Peguei`.
  3. Without touching device B, wait up to 5 s.
- **Expected result:** device B shows `EM ANDAMENTO` and the "Herbert" badge within 5 seconds.
- **Automated by:** `e2e/sync.spec.ts` › `TC-17 (AC-7): a claim reaches the other device through polling`
- **Status:** Pass

### TC-18: completing a one-off task moves it to Histórico with author and time
- **Acceptance criterion:** AC-8
- **Priority:** high
- **Type:** functional
- **Preconditions:** Herbert active, one PENDENTE task.
- **Test data:** task `Limpar caixa de areia`.
- **Steps:**
  1. Tap `Concluir`.
  2. Open the Histórico tab.
- **Expected result:** a toast confirms completion; the task leaves Início; Histórico shows "Concluída por Herbert" plus a date/time label.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-18 (AC-8): completing a one-off task records who and when in Histórico`
- **Status:** Pass

### TC-19: completing a weekly task early keeps the cadence and the history entry
- **Acceptance criterion:** AC-9
- **Priority:** high
- **Type:** functional
- **Preconditions:** empty database.
- **Test data:** title `Limpar a rede`, rule SEMANAL, next due = runtime `now + 3 days` (minute-aligned, America/Sao_Paulo) so the date never rots (fix for #8).
- **Steps:**
  1. Create the recurring task with the computed due date.
  2. Open Rotinas › Rotinas and tap `Concluir`.
  3. Read the API.
- **Expected result:** one CONCLUIDA instance stays in Histórico; one PENDENTE occurrence is created with `nextDueDate = previous due + 7 days`, assignee NINGUEM.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-19 (AC-9): completing a recurring task keeps the history and creates the next occurrence`
- **Status:** Pass

### TC-20: an overdue daily task regenerates from the completion date
- **Acceptance criterion:** AC-10
- **Priority:** high
- **Type:** boundary
- **Preconditions:** empty database, Herbert active.
- **Test data:** title `Regar as plantas`, rule DIÁRIA, next due yesterday 09:00 (America/Sao_Paulo).
- **Steps:**
  1. Create the task with yesterday's due date and today's due date.
  2. In Rotinas, complete the overdue occurrence.
  3. Read the API.
- **Expected result:** the new occurrence has `nextDueDate` = completion instant + 1 day (same wall-clock time), not the old due date + 1 day.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-20 (AC-10): an overdue daily task regenerates from the completion date`
- **Status:** Pass

### TC-21: a recurring task without a due date regenerates from completion
- **Acceptance criterion:** AC-10
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** legacy/imported row: `isRecurring = true`, `recurrenceRule = DIARIA`, `nextDueDate = null` (the UI and the API cannot create it).
- **Test data:** completion instant `2026-11-29T14:32:00.000Z`.
- **Steps:**
  1. Plan the completion with `planCompletion`.
- **Expected result:** the next occurrence is `2026-11-30T14:32:00.000Z`.
- **Automated by:** `src/lib/completion.test.ts` › `TC-21 (AC-10): a recurring task without a due date counts from completion`
- **Status:** Pass

### TC-22: each Rotinas chip filters the list
- **Acceptance criterion:** AC-11
- **Priority:** high
- **Type:** functional
- **Preconditions:** one daily recurring task due today 23:00.
- **Test data:** task `Limpar caixa de areia`.
- **Steps:**
  1. Open Rotinas.
  2. Select each chip: Rotinas, Urgentes, Histórico, Hoje.
- **Expected result:** Rotinas lists the recurring task with "Próxima:"; Hoje lists it; Urgentes and Histórico show their empty states.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-22 (AC-11): each Rotinas chip filters the list`
- **Status:** Pass

### TC-23: every filter has a friendly empty state
- **Acceptance criterion:** AC-11
- **Priority:** medium
- **Type:** negative
- **Preconditions:** empty database.
- **Test data:** none.
- **Steps:**
  1. Open Rotinas and select Hoje, Urgentes, Rotinas, Histórico in turn.
  2. Open Início and Histórico tabs.
- **Expected result:** each filter shows its pt-BR empty-state message instead of a blank screen.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-23 (AC-11): every filter has a friendly empty state`
- **Status:** Pass

### TC-24: Histórico lists completed tasks newest first
- **Acceptance criterion:** AC-11
- **Priority:** medium
- **Type:** functional
- **Preconditions:** two PENDENTE tasks.
- **Test data:** `Primeira tarefa`, `Segunda tarefa`.
- **Steps:**
  1. Create both tasks.
  2. Complete `Primeira tarefa`, wait ~1 s, complete `Segunda tarefa`.
  3. Open Histórico.
- **Expected result:** `Segunda tarefa` appears above `Primeira tarefa`.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-24 (AC-11): Histórico lists completed tasks newest first`
- **Status:** Pass

### TC-25: the Histórico badge counts open tasks and updates
- **Acceptance criterion:** AC-12
- **Priority:** high
- **Type:** functional
- **Preconditions:** empty database.
- **Test data:** three tasks.
- **Steps:**
  1. Create three tasks.
  2. Complete one.
- **Expected result:** the badge reads 3, then 2.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-25 (AC-12): the history tab badge counts open tasks`
- **Status:** Pass

### TC-26: the badge disappears when no open task remains
- **Acceptance criterion:** AC-12
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** one PENDENTE task.
- **Test data:** task `Tarefa única`.
- **Steps:**
  1. Create the task (badge shows 1).
  2. Delete it through the sheet.
- **Expected result:** the badge is not rendered after the last open task is gone.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-26 (AC-12): the badge disappears when no open task remains`
- **Status:** Pass

### TC-27: a second device refetches on focus
- **Acceptance criterion:** AC-13
- **Priority:** high
- **Type:** functional
- **Preconditions:** two contexts on Início.
- **Test data:** device B creates `Comprar detergente`.
- **Steps:**
  1. Create the task on B.
  2. Dispatch `focus` on A.
- **Expected result:** A shows the task after focus, without reload.
- **Automated by:** `e2e/sync.spec.ts` › `TC-27 (AC-13): a second device sees new tasks after focus`
- **Status:** Pass

### TC-28: an untouched device sees a new task within 5 seconds
- **Acceptance criterion:** AC-13
- **Priority:** high
- **Type:** functional
- **Preconditions:** two contexts on Início, A left untouched.
- **Test data:** device B creates `Comprar detergente`.
- **Steps:**
  1. Create the task on B.
  2. Do not focus, click or reload A.
  3. Wait up to 5 s.
- **Expected result:** A shows the task through the 5 s poll.
- **Automated by:** `e2e/sync.spec.ts` › `TC-28 (AC-13): an untouched device sees a new task through polling`
- **Status:** Pass

### TC-29: deleting a recurring task generates nothing later
- **Acceptance criterion:** AC-14
- **Priority:** high
- **Type:** negative
- **Preconditions:** one recurring PENDENTE task.
- **Test data:** task `Trocar filtro`, recurrence enabled (default rule).
- **Steps:**
  1. Create the recurring task.
  2. Open it in Rotinas and delete it, confirming.
  3. Read the API.
- **Expected result:** the task is gone and the API returns no tasks at all.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-29 (AC-14): deleting a recurring task leaves no new occurrence behind`
- **Status:** Pass

### TC-30: a task survives a container restart
- **Acceptance criterion:** AC-15
- **Priority:** high
- **Type:** functional
- **Preconditions:** Docker image built from the branch, compose project with the named volume.
- **Test data:** task `Sobrevive ao restart`.
- **Steps:**
  1. Start the stack with `docker compose up -d` (isolated project `homeops-qa`, `HOMEOPS_PORT=3210`).
  2. Create the task through the API.
  3. Run `docker compose restart`.
  4. Read `GET /api/tasks` again.
- **Expected result:** the task is still present after the restart (SQLite on `/app/data` volume).
- **Automated by:** manual check — Docker evidence in `docs/test-reports/homeops-foundation-tasks.md`
- **Status:** Pass

### TC-31: the served manifest is installable and dark
- **Acceptance criterion:** AC-16
- **Priority:** high
- **Type:** functional
- **Preconditions:** app server running.
- **Test data:** none.
- **Steps:**
  1. Request `/manifest.json`.
  2. Fetch every icon it declares.
- **Expected result:** `display = standalone`, `theme_color = #09090b`, `start_url = /inicio`, a 512×512 icon exists and every icon is served.
- **Automated by:** `e2e/pwa.spec.ts` › `TC-31 (AC-16): serves an installable standalone manifest with a dark theme`
- **Status:** Pass

### TC-32: the container answers with the restart policy applied
- **Acceptance criterion:** AC-16
- **Priority:** high
- **Type:** functional
- **Preconditions:** built image, isolated compose project.
- **Test data:** port `3210`.
- **Steps:**
  1. `docker compose up -d`.
  2. Inspect `docker inspect` for `RestartPolicy`.
  3. Request `/inicio` on the published port.
- **Expected result:** the page answers HTTP 200 on the configured port and the restart policy is `unless-stopped`.
- **Automated by:** manual check — Docker evidence in `docs/test-reports/homeops-foundation-tasks.md`
- **Status:** Pass

### TC-33: Contas shows a friendly pt-BR placeholder
- **Acceptance criterion:** AC-17 (superseded by the bills module, AC-1 of `homeops-bills-module`)
- **Priority:** medium
- **Type:** functional
- **Preconditions:** any profile active.
- **Test data:** none.
- **Steps:**
  1. Open the Contas tab.
- **Expected result:** since the bills module merged, the tab renders the bills UI (heading "Contas do Mês", month switcher, summary cards) and the old placeholder text is gone.
- **Automated by:** `e2e/tasks.spec.ts` › `TC-33 (AC-17 superseded by AC-1): Contas shows the bills module, not the placeholder`
- **Status:** Pass

### TC-34: the shell holds up at phone, tablet and desktop widths
- **Acceptance criterion:** FR-3/FR-7 (interface) and mockups 01/02/04
- **Priority:** high
- **Type:** functional (visual/layout)
- **Preconditions:** one urgent task and one normal task so every block renders.
- **Test data:** viewports 360×800, 412×915, 800×1024, 1400×900.
- **Steps:**
  1. Open Início at each viewport, then open the task sheet.
  2. Measure `document.documentElement.scrollWidth` against the viewport width.
  3. Verify header, banner, cards and bottom nav are visible and not clipped.
- **Expected result:** no horizontal scrolling at any width, the bottom nav stays fixed and reachable, the sheet fits the viewport and the desktop layout keeps a centred mobile column.
- **Automated by:** `e2e/ui.spec.ts` › `TC-34 (FR-3/FR-7, mockups 01/04): no horizontal overflow at 360, 412, 800 and 1400 px`
- **Status:** Pass

### TC-35: the task sheet is keyboard operable
- **Acceptance criterion:** FR-2/FR-12 (interface) and mockup 04
- **Priority:** high
- **Type:** accessibility
- **Preconditions:** Início open, Herbert active.
- **Test data:** keyboard only.
- **Steps:**
  1. Focus the FAB and press Enter.
  2. Shift+Tab to the close button and inspect the focus ring.
  3. Press Tab repeatedly (more than two full cycles) and verify focus never leaves the dialog.
  4. Press Escape.
- **Expected result:** the sheet opens, focus starts on the title, every control gets the 2 px amber focus ring, focus stays inside the dialog while tabbing, and Escape closes the sheet.
- **Automated by:** `e2e/ui.spec.ts` › `TC-35 (FR-2, mockup 04): the task sheet traps focus, closes with Escape and shows a focus ring`
- **Status:** Pass

### TC-36: the first-use picker behaves like a modal for keyboard users
- **Acceptance criterion:** FR-1/FR-12, AC-1 (accessibility)
- **Priority:** medium
- **Type:** accessibility
- **Preconditions:** fresh context, empty `localStorage`.
- **Test data:** keyboard only.
- **Steps:**
  1. Open `/inicio`.
  2. Press Tab several times.
  3. Try to activate the FAB behind the overlay with the keyboard.
- **Expected result:** focus stays inside the picker dialog and background controls (nav links, FAB) are not reachable.
- **Automated by:** `e2e/ui.spec.ts` › `TC-36 (AC-1): the profile gate keeps keyboard focus inside the dialog`
- **Status:** Pass

### TC-37: a double tap on "Concluir" creates only one next occurrence
- **Acceptance criterion:** AC-9/AC-10 (stability)
- **Priority:** medium
- **Type:** boundary
- **Preconditions:** one recurring task.
- **Test data:** `Trocar filtro`, DIÁRIA.
- **Steps:**
  1. Send two `complete` requests for the same task concurrently.
  2. Read the API.
  3. Repeat ten times with a fresh task.
- **Expected result:** exactly one CONCLUIDA instance and one PENDENTE occurrence per attempt.
- **Automated by:** `e2e/ui.spec.ts` › `TC-37 (AC-9): concurrent completion requests create a single next occurrence`
- **Status:** Pass

### TC-38: long titles with accents, emoji and markup render as text
- **Acceptance criterion:** AC-3/AC-4 (robustness)
- **Priority:** medium
- **Type:** security
- **Preconditions:** Início open.
- **Test data:** 120-character title mixing accents, emoji and `<img src=x onerror=alert(1)>`.
- **Steps:**
  1. Create the task with the mixed title.
  2. Inspect the card and check for injected markup or page errors.
- **Expected result:** the title renders literally as one line-wrapped text node, no element is injected, no horizontal overflow.
- **Automated by:** `e2e/ui.spec.ts` › `TC-38 (AC-3): long mixed-script titles render as plain text`
- **Status:** Pass

### TC-39: the task sheet reopens clean after being discarded
- **Acceptance criterion:** FR-2
- **Priority:** low
- **Type:** functional
- **Preconditions:** Início open.
- **Test data:** draft title `Rascunho descartado`.
- **Steps:**
  1. Open the new-task sheet and type a draft.
  2. Press Escape.
  3. Reopen the sheet and save a real task.
- **Expected result:** the reopened sheet is empty (no draft leak), and the saved task appears once in Início.
- **Automated by:** `e2e/ui.spec.ts` › `TC-39 (FR-2): the task sheet can be closed and reopened without leftovers`
- **Status:** Pass

### TC-40: focus returns to the trigger when an overlay closes
- **Acceptance criterion:** FR-1/FR-2 (accessibility)
- **Priority:** medium
- **Type:** accessibility
- **Preconditions:** fresh context.
- **Test data:** keyboard only.
- **Steps:**
  1. Pick Herbert and press Tab once.
  2. Open the sheet from the FAB with Enter, then press Escape.
- **Expected result:** the first Tab after the picker reaches a real control, and closing the sheet returns focus to the FAB.
- **Automated by:** `e2e/ui.spec.ts` › `TC-40 (FR-1/FR-2): focus returns to the trigger when an overlay closes`
- **Status:** Pass

### TC-41: secondary labels meet WCAG AA contrast
- **Acceptance criterion:** FR-12 (accessibility, interface quality)
- **Priority:** medium
- **Type:** accessibility
- **Preconditions:** Rotinas open with one recurring task.
- **Test data:** computed colours of every `text-zinc-500` label.
- **Steps:**
  1. Open Rotinas.
  2. Compute the contrast ratio of every `text-zinc-500` label against the ink background.
- **Expected result:** every label reaches at least 4.5:1 (normal-size text).
- **Automated by:** `e2e/ui.spec.ts` › `TC-41 (FR-12): secondary labels meet WCAG AA contrast`
- **Status:** Pass

### TC-42: the task list uses valid list markup
- **Acceptance criterion:** FR-7 (accessibility, interface quality)
- **Priority:** low
- **Type:** accessibility
- **Preconditions:** Início open with one task.
- **Test data:** none.
- **Steps:**
  1. Inspect the direct children of the task list.
- **Expected result:** each card is wrapped in an `<li>` inside the `<ul>`, so screen readers announce a list with items.
- **Automated by:** `e2e/ui.spec.ts` › `TC-42 (FR-7): the task list uses valid list markup`
- **Status:** Pass

### TC-43: claiming an already completed task is rejected
- **Acceptance criterion:** AC-7
- **Priority:** medium
- **Type:** negative
- **Preconditions:** one task completed.
- **Test data:** claim with profile `JESSIKA`.
- **Steps:**
  1. Create a task and complete it.
  2. `POST /api/tasks/<id>/claim` with Jéssika.
- **Expected result:** the request returns 409 ("Tarefa já concluída.") and the stored task stays `CONCLUIDA`.
- **Automated by:** `e2e/api-guards.spec.ts` › `TC-43 (AC-7): claiming a completed task is rejected and keeps it completed`
- **Status:** Pass

### TC-44: a claim racing a completion never resurrects the task
- **Acceptance criterion:** AC-7
- **Priority:** high
- **Type:** boundary
- **Preconditions:** a recurring task, 10 fresh attempts.
- **Test data:** claim as Jéssika and complete as Herbert, fired concurrently.
- **Steps:**
  1. Reset the data and create the recurring task.
  2. Fire `claim` and `complete` with `Promise.all`.
  3. Read the API; repeat 10 times.
- **Expected result:** every attempt ends with one CONCLUIDA instance and one open occurrence; no run leaves the task back in `EM_ANDAMENTO` without a completion.
- **Automated by:** `e2e/api-guards.spec.ts` › `TC-44 (AC-7): a claim racing a completion never resurrects the completed task`
- **Status:** Pass

### TC-45: claiming a nonexistent task returns 404
- **Acceptance criterion:** AC-7
- **Priority:** low
- **Type:** negative
- **Preconditions:** empty database.
- **Steps:**
  1. `POST /api/tasks/does-not-exist/claim` with a valid profile.
- **Expected result:** 404 and no task is created (regression guard for the conditional-update refactor).
- **Automated by:** `e2e/api-guards.spec.ts` › `TC-45 (AC-7): claiming a nonexistent task returns 404 and creates nothing`
- **Status:** Pass

### TC-46: a fresh clone can copy the environment template
- **Acceptance criterion:** repository setup (review S-2)
- **Priority:** medium
- **Type:** functional
- **Preconditions:** the branch is committed.
- **Steps:**
  1. Clone the branch into an empty directory.
  2. Confirm `.env.example` is present and tracked.
  3. Run the README step `cp .env.example .env`.
  4. Check `git status` in the clone.
- **Expected result:** the template exists with `DATABASE_URL` and `TZ`, the copy succeeds, and the copied `.env` stays ignored.
- **Automated by:** manual check (clean clone) — evidence in `docs/test-reports/homeops-foundation-tasks.md`
- **Status:** Pass

### TC-47: the viewport meta allows pinch-zoom
- **Acceptance criterion:** accessibility (review R-2)
- **Priority:** high
- **Type:** accessibility
- **Preconditions:** app running; Pixel 7 emulation.
- **Test data:** a synthesized pinch with scale factor 2.4.
- **Steps:**
  1. Open `/inicio` and read the rendered `<meta name="viewport">`.
  2. Synthesize a pinch gesture and read `window.visualViewport.scale`.
- **Expected result:** the meta contains `width=device-width` and `initial-scale=1`, has no `maximum-scale`/`user-scalable=no`, and the pinch raises the visual viewport scale above 1.5 while the shell stays reachable.
- **Automated by:** `e2e/metadata.spec.ts` › `TC-47 (review R-2): the viewport allows pinch-zoom and keeps the mobile layout`
- **Status:** Pass

### TC-48: the dead `activeProfileLabel` export is gone
- **Acceptance criterion:** review cleanup (review R-1)
- **Priority:** low
- **Type:** functional
- **Preconditions:** branch checked out.
- **Steps:**
  1. Search the source tree for `activeProfileLabel`.
  2. Run the unit suite and the build.
- **Expected result:** no references remain, `PROFILE_LABELS` is still used by the components that need it, and unit/build pass.
- **Automated by:** static check (`grep`) + build — evidence in `docs/test-reports/homeops-foundation-tasks.md`
- **Status:** Pass

## Not covered
- **Real phone installation ("Install app")**: the manifest and icons are verified; the browser install prompt itself cannot be exercised in headless Chromium.
- **Push notifications / offline service worker**: explicitly out of scope (PR 2+).
- **True multi-device latency over Tailscale**: sync is verified with two isolated browser contexts on the same server.
- **Screen-reader announcement quality** (VoiceOver/TalkBack): only roles, names and the visible focus ring are asserted.
- **Simultaneous edits from two profiles (last-write-wins)**: outside the ACs; only the concurrent "Concluir" case (TC-37) was probed.
- **Non-keyboard assistive technology / real iOS install prompt**: needs a device; the PWA contract is verified through the served manifest (TC-31) and the container (TC-32).
