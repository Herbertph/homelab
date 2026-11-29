# Spec: HomeOps — App Foundation & Tasks Module (PR 1 of 2)

Status: approved by product owner (Herbert) on 2026-11-29.
Reference mockups: `docs/prototype/01-home-inicio.jpg`, `02-rotinas.jpg`, `03-contas-do-mes.jpg`, `04-historico-nova-tarefa.jpg`. Follow their layout, typography, dark palette and bottom-sheet behavior faithfully.
Companion spec (later): Bills module — month navigation, summary cards, one-tap payment, fixed-bill copying.

## Context

HomeOps is a mobile-first household management PWA for a two-person household (Herbert and Jéssika). It centralizes recurring chores, urgent home incidents, one-off tasks and — in PR 2 — the monthly bill flow. It runs as a single Docker container on a homelab server, reachable only through the private network (Tailscale). Both residents use their phones at the same time, so the UI must stay in sync across devices without login friction: a profile is picked once per device, with no password.

This PR delivers the application foundation (stack, dark theme, bottom navigation, profile picker, Docker, PWA manifest) plus the complete Tasks/Routines module. The Contas tab ships as a placeholder.

## Scope

### In scope
- Next.js 15+ (App Router) with TypeScript; Tailwind CSS; Lucide Icons; Framer Motion micro-interactions.
- Prisma ORM + SQLite persisted under `/app/data` (Docker volume).
- Dark theme per mockups: background `#09090b`, cards `#18181b`, subtle borders `#27272a`; amber/red accents for urgency and due dates; emerald for completed/paid states.
- Fixed bottom navigation: Início, Rotinas, Contas, Histórico.
- Profile picker (Herbert / Jéssika), no password, persisted in `localStorage`.
- Task module: CRUD via bottom sheet, categories, priorities, statuses, assignment, recurrence with automatic regeneration, urgent banner, filters, history.
- Auto-refresh: polling every 5 s + refetch on window focus / `visibilitychange`.
- PWA manifest (`display: "standalone"`) with icons for home-screen install.
- Multi-stage `Dockerfile` + `docker-compose.yml` with `restart: unless-stopped`.

### Out of scope (PR 2 or later)
- Bills module (month selector, summary cards, payment flow, copy fixed bills) — PR 2.
- Push notifications, reminders, e-mail/Telegram alerts.
- Authentication, passwords, multi-household support.
- WebSocket/live sync (5 s polling is the accepted mechanism), offline service worker.
- Any admin panel or desktop-specific layout (responsive down from mobile, but mobile is the target).

## Data model (Prisma, PR 1 subset)

`Task`:
- `id`: String (UUID, cuid)
- `title`: String (required, trimmed, 1–120 chars)
- `description`: String? (≤ 500 chars)
- `category`: Enum `ROTINA | URGENTE | MANUTENCAO | COMPRAS | OUTROS`
- `priority`: Enum `BAIXA | NORMAL | URGENTE`
- `status`: Enum `PENDENTE | EM_ANDAMENTO | CONCLUIDA`
- `assignedTo`: Enum `NINGUEM | HERBERT | JESSIKA` (UI displays "Jéssika")
- `isRecurring`: Boolean (default false)
- `recurrenceRule`: Enum? `DIARIA | SEMANAL | QUINZENAL | MENSAL`
- `nextDueDate`: DateTime? (required when `isRecurring` is true)
- `createdAt`: DateTime (default now)
- `completedAt`: DateTime?
- `completedBy`: Enum `NINGUEM | HERBERT | JESSIKA` — set when the task is completed (who did it). *(Amended R-3, review round 3 of PR #7: required by FR-5 and present in the shipped schema; the spec now matches the implementation.)*

The `Bill` model is introduced in PR 2 and must NOT be added now.

## Functional requirements

- **FR-1 Profile selection (no auth).** On first open with no stored profile, the app asks "Quem está usando este dispositivo?" with two options: Herbert and Jéssika. The choice is saved to `localStorage` and reused on every subsequent open. The header shows the active profile with a quick switcher (per mockup 01); switching is instant and persists.
- **FR-2 Task CRUD.** A floating action button (`+`) opens a bottom sheet to create a task (mockup 04): Título, Descrição, Categoria (chips), Prioridade (chips), Atribuído a (Herbert/Jéssika/Ninguém), Recorrência (toggle revealing DIÁRIA/SEMANAL/QUINZENAL/MENSAL chips and a due date/time input). Tapping an existing task opens the same sheet pre-filled for editing, with a delete action behind a confirmation.
- **FR-3 Urgent banner.** While at least one non-completed task has priority `URGENTE` or category `URGENTE`, a pulsing red banner is pinned at the top of the Início tab showing the task title (mockup 01). It disappears when all urgent tasks are completed. The `×` hides it for the current page session only; it returns on the next load while urgent tasks remain open.
- **FR-4 One-tap "Peguei".** Sets `status = EM_ANDAMENTO` and `assignedTo` = active profile. The card shows a badge with the person's name. If someone was already assigned, the last person to tap wins (single household, no conflict handling in MVP).
- **FR-5 One-tap "Concluir" (non-recurring).** Sets `status = CONCLUIDA`, records `completedAt`, gives brief visual feedback (animation/toast), removes the task from Hoje/Urgentes/Rotinas lists and shows it in Histórico with "Concluída por <name>" and date/time (mockup 04).
- **FR-6 Recurrence regeneration.** Completing a recurring task keeps the completed instance in Histórico and creates a new `PENDENTE` occurrence (same title, category, description, priority; `assignedTo = NINGUEM`) whose `nextDueDate` is computed by pure function `nextOccurrence(previousDue, completedAt, rule)`:
  1. If `previousDue` exists and is in the future: `previousDue + interval` (interval: DIARIA +1 day, SEMANAL +7 days, QUINZENAL +14 days, MENSAL +1 calendar month).
  2. If `previousDue` is missing or already in the past at completion time: `completedAt + interval`.
- **FR-7 Views.**
  - **Início:** urgent banner (FR-3) + "Tarefas de hoje" list of open (`PENDENTE`/`EM_ANDAMENTO`) tasks due today, overdue **or without a due date** (undated open tasks belong to Hoje — *(amended R-3)*), with a "Pendentes (n)" counter (mockup 01).
  - **Rotinas:** filter chips Hoje / Urgentes / Rotinas / Histórico (mockup 02). Rotinas lists open recurring tasks with "Próxima: <date/time>"; Histórico lists completed tasks newest first; Urgentes lists open urgent tasks; Hoje shows today/overdue open tasks.
  - **Histórico:** completed tasks with who completed them and when.
  - Every list has a friendly empty state in pt-BR.
- **FR-8 Bottom navigation badge.** The Histórico tab shows a red numeric badge with the count of open tasks (`PENDENTE` + `EM_ANDAMENTO`), per mockup 01. Badge is hidden when the count is zero.
- **FR-9 Sync.** Lists poll the API every 5 seconds and refetch immediately on `visibilitychange`/window focus, so both phones converge without manual reload.
- **FR-10 PWA.** `manifest.json` with `display: "standalone"`, dark theme color and app icons; installable on the phone home screen.
- **FR-11 Docker deployment.** Multi-stage `Dockerfile` (production `next start` or standalone output) + `docker-compose.yml`: port 3000 (configurable via env), named volume mounted at `/app/data` for SQLite, `restart: unless-stopped`.
- **FR-12 UI language.** All user-facing text is Brazilian Portuguese. Repository code, comments and docs remain in English.

## Acceptance criteria

- **AC-1 Profile picker on first use.**
  Given a fresh browser (empty `localStorage`), when the app opens, then the picker "Quem está usando este dispositivo?" is shown with exactly two options (Herbert, Jéssika); when Jéssika is chosen, the header shows Jéssika and the choice persists; when the page is reloaded, the picker is not shown again.
- **AC-2 Profile switcher.**
  Given Herbert is active, when the header switcher is used to pick Jéssika, then the header updates immediately and a task claimed with "Peguei" afterwards is assigned to Jéssika. Given `localStorage` contains an invalid value (e.g. cleared or corrupted), then the picker is shown again.
- **AC-3 Create a task (happy path).**
  Given the FAB is tapped on any tab, when the sheet is filled with title "Trocar lâmpada da sala", category MANUTENÇÃO, priority NORMAL, assigned to Herbert, and "Salvar" is tapped, then the task appears in the lists as PENDENTE with those attributes and the sheet closes.
- **AC-4 Create validation (unhappy paths).**
  Given the new-task sheet is open, when "Salvar" is tapped with a blank/whitespace title, then saving is blocked with an inline error and nothing is persisted; when the title exceeds 120 characters or the description exceeds 500 characters, then saving is blocked with an inline error.
- **AC-5 Edit and delete.**
  Given an existing task, when its card is tapped, then the sheet opens pre-filled; changing priority to URGENTE and saving updates the card immediately. Given delete is chosen, a confirmation is required; confirming removes the task from every view, cancelling changes nothing.
- **AC-6 Urgent banner behavior.**
  Given at least one open task with priority URGENTE or category URGENTE, then the pulsing red banner is visible at the top of Início with the task title; given no open urgent tasks, then the banner is absent. Given the banner's `×` is tapped, the banner hides until the next page load (urgent tasks still open).
- **AC-7 "Peguei".**
  Given a PENDENTE task and active profile Herbert, when "Peguei" is tapped, then the task becomes EM_ANDAMENTO with a "Herbert" badge on the card, and a second browser viewing the same list shows the change within 5 seconds without reload.
- **AC-8 "Concluir" a non-recurring task.**
  Given a PENDENTE task, when "Concluir" is tapped, then it gets `status=CONCLUIDA` and `completedAt=now`, disappears from Hoje/Urgentes/Rotinas, appears in Histórico as "Concluída por <active profile>" with date/time, and brief visual feedback is shown.
- **AC-9 "Concluir" a recurring task (normal case).**
  Given a SEMANAL task with `nextDueDate` Monday 09:00 still in the future, when it is completed, then the completed instance stays in Histórico and a new PENDENTE occurrence with the same title appears with `nextDueDate` = previous due + 7 days (the following Monday 09:00).
- **AC-10 Recurring completion edge cases.**
  Given a DIARIA task whose `nextDueDate` is already in the past when completed, then the new occurrence's due date = completion date + 1 day. Given a recurring task with no `nextDueDate` (data imported/legacy), then the same rule applies (completion + interval).
- **AC-11 Filters and empty states.**
  Given the Rotinas tab, when each chip is selected, then: Hoje shows open tasks due today, overdue or undated; Urgentes shows open urgent tasks; Rotinas shows open recurring tasks with "Próxima: …"; Histórico shows completed tasks newest first. Given any filter has no items, then its empty-state message is shown instead of an empty screen.
- **AC-12 Navigation badge.**
  Given 3 open tasks (any mix of PENDENTE/EM_ANDAMENTO), then the Histórico tab shows a red badge "3"; completing or deleting all open tasks hides the badge.
- **AC-13 Cross-device sync.**
  Given browsers A and B on the same list, when B creates a task and A is backgrounded then refocused, then A shows the task immediately after focus; with A left open and untouched, the task appears within 5 seconds.
- **AC-14 Delete safety for recurring tasks.**
  Given a recurring PENDENTE task, when it is deleted and confirmed, then it disappears and no new occurrence is generated afterwards.
- **AC-15 Persistence across container restart.**
  Given a task was created, when the container is restarted (`docker compose restart`), then the task is still present after startup (SQLite in the `/app/data` volume).
- **AC-16 PWA and Docker run.**
  Given the built image, when `docker compose up -d` is run, then the app answers on port 3000 with `restart: unless-stopped` set; the served `manifest.json` has `display: "standalone"` and a dark theme color, and the browser offers "Install app".
- **AC-17 Contas placeholder.** *(Superseded by the bills module — `docs/specs/homeops-bills-module.md` replaces the placeholder with the real Contas UI.)*
  Given the Contas tab (before PR 2), then it renders a friendly pt-BR placeholder ("chega na próxima atualização" style) with the same dark styling; no bills UI from the mockup is required in this PR.

## Assumptions to confirm in review

1. Urgent banner trigger: priority `URGENTE` **or** category `URGENTE` (either one shows the banner). The PRD says "itens marcados como URGENTE" without specifying which field.
2. Banner `×` dismissal is session-only (comes back on reload while urgent tasks are open). The PRD says the banner stays "até serem resolvidos"; the mockup shows a dismiss button.
3. Badge on the Histórico tab (as in mockup 01), counting open tasks (PENDENTE + EM_ANDAMENTO).
4. "Last one wins" when both profiles tap "Peguei" on the same task.
5. Time zone for "today", due dates and `completedAt` display: America/Sao_Paulo.
6. SQLite file lives at `/app/data/homeops.db` in Docker; local development uses `./data/homeops.db` (gitignored). Port 3000 by default, overridable in `docker-compose.yml`.
7. Repository is public on GitHub: mockups (first names inside) and specs are visible. If that is not desired, the repo can be switched to private without code changes.

## Technical notes

- **Architecture:** App Router with a small API surface: `GET/POST /api/tasks`, `PATCH/DELETE /api/tasks/[id]`, `POST /api/tasks/[id]/claim`, `POST /api/tasks/[id]/complete` (completion triggers recurrence regeneration server-side). All business rules that are testable in isolation (recurrence math, "today"/overdue classification, badge count, validation) live in pure functions under `src/lib/` — no Prisma or React imports there (per `CLAUDE.md`).
- **Data access:** Prisma + SQLite; `DATABASE_URL` points to `/app/data/homeops.db` in Docker. Run `prisma migrate deploy` at container start.
- **Sync:** a lightweight `useTasks` hook: `setInterval` 5 s + `visibilitychange`/`focus` listener + refetch after each mutation. No websockets.
- **Testing:** Vitest for pure logic (recurrence edge cases, filters, validation) + Playwright for e2e covering the ACs (mobile viewport). Tests use their own dev server port, never 4545.
- **Docker:** multi-stage (`deps` → `builder` → `runner`), non-root user, `next.config` standalone output preferred; compose defines named volume for `/app/data`.

### Ordered task list (vertical slices)

1. **Scaffold & theme:** Next.js 15 + TS + Tailwind, dark tokens, fonts, root layout, fixed bottom nav (4 tabs, Contas as placeholder) — small.
2. **Schema & API core:** Prisma `Task` model + migration, `GET/POST /api/tasks` with validation (pure validators in `src/lib/validation.ts`), simple Início list reading tasks due today/overdue + empty state — medium.
3. **Bottom sheet CRUD:** FAB + create/edit sheet per mockup 04 (chips, recurrence toggle), `PATCH/DELETE` + confirmation dialog — medium.
4. **One-tap actions & history:** "Peguei" (claim endpoint), "Concluir", Histórico view with "Concluída por …" — small/medium.
5. **Recurrence engine:** `src/lib/recurrence.ts` pure function + Vitest edge cases (AC-9, AC-10), wired into the complete endpoint — small.
6. **Urgent banner:** banner component with pulse animation, session-only dismiss — small.
7. **Rotinas filters & badge:** filter chips logic (pure `src/lib/filters.ts`), badge count on Histórico tab — small.
8. **Profile picker & header switcher:** localStorage persistence, active profile drives "Peguei" and history labels — small.
9. **Sync hook:** 5 s polling + visibility/focus refetch — small.
10. **PWA & Docker:** manifest + icons, multi-stage Dockerfile, docker-compose.yml with volume and restart policy, README run instructions, CLAUDE.md stack/commands/structure filled in — medium.
11. **E2E coverage & polish:** Playwright suites mapping to ACs, mobile viewport, final pass against mockups — medium.

Checkpoints: after tasks 2 and 7 the app must build and pass tests; after task 11 all ACs are covered by at least one test (definition of done in `CLAUDE.md`).
