# homelab

# PRD: HomeOps — Sistema de Gestão Doméstica e Financeira Mobile-First

Built with a multi-agent pipeline: requirements analyst → developer → tester → pull request. A human reviews and merges every PR.

## Stack

- **App:** Next.js 15 (App Router) + React 19 + TypeScript, mobile-first.
- **Styling:** Tailwind CSS v4 (CSS-first tokens in `src/app/globals.css`), Lucide icons, Framer Motion.
- **Data:** Prisma ORM 6 + SQLite. Local file `./data/homeops.db` (gitignored); in Docker `file:/app/data/homeops.db` on a named volume.
- **Pure logic:** `src/lib/*` holds all business rules (recurrence math, filters, validation, pt-BR date/currency formatting, bill summary and due dates). No Prisma or React imports there.
- **Tests:** Vitest for pure logic (`src/**/*.test.ts`), Playwright for end-to-end (`e2e/`, Pixel 7 viewport).
- **Deploy:** multi-stage `Dockerfile` (standalone output, non-root user) + `docker-compose.yml` with `restart: unless-stopped`.
- **PWA:** `public/manifest.json` (`display: standalone`, dark theme), icons in `public/icons/`.

## Commands

```bash
npm install                 # installs deps, generates the Prisma client
cp .env.example .env        # local DATABASE_URL (file:../data/homeops.db)

npm run dev                 # Next.js dev server on :3000
npm run build               # prisma generate + next build
npm start                   # serve the production build

npm test                    # Vitest (pure logic)
npm run test:e2e            # Playwright, boots its own server on :3123 with data/e2e.db

npm run db:deploy           # prisma migrate deploy
npx prisma migrate dev --name <name>   # create a migration after editing prisma/schema.prisma
```

Docker:

```bash
docker compose up -d --build      # app on :3000 (override with HOMEOPS_PORT)
docker compose logs -f
docker compose restart            # SQLite data survives in the homeops-data volume
```

The hosted homelab instance runs on port 4545 — tests and local dev must never use it (Playwright uses 3123, dev uses 3000).

## Structure

```
prisma/
  schema.prisma              Task and Bill models
  migrations/                SQL migrations applied with `prisma migrate deploy`
src/
  app/
    layout.tsx               dark shell, metadata, PWA manifest link
    page.tsx                 redirects to /inicio
    inicio|rotinas|historico/page.tsx          task tabs
    contas/page.tsx          Bills module (month navigation, cards, list)
    balanca/page.tsx         workload balance tab (5th tab)
    api/tasks/               GET, POST
    api/tasks/[id]/          PATCH, DELETE
    api/tasks/[id]/claim/    POST   "Peguei"
    api/tasks/[id]/complete/ POST   "Concluir" + recurrence regeneration
    api/bills/               GET (?month=YYYY-MM), POST
    api/bills/[id]/          PATCH, DELETE
    api/bills/[id]/pay/      POST   idempotent one-tap payment
    api/bills/[id]/unpay/    POST   Undo
    api/bills/copy-fixed/    POST   copy the previous month's fixed bills
    api/balance/             GET    workload summary for the last 30 days
  components/                shell, header, profile picker, bottom sheet, cards, views
  components/bills/          month switcher, summary cards, progress, bill row/sheet, copy button
  hooks/useTasks.tsx         tasks context: 5 s polling + focus/visibility refetch
  hooks/useBills.tsx         bills context (same sync) + selected month
  hooks/useBalance.ts        balance summary (same sync, used by the Balança tab)
  lib/                       pure logic: types, recurrence, filters, validation, dates,
                             currency, bill summary/due dates, workload balance,
                             serialization, prisma client
  lib/*.test.ts              Vitest suites (named after AC-n when they map to a criterion)
e2e/                         Playwright suites (AC-n/TC-n in every test title)
scripts/e2e-server.mjs       throwaway server for Playwright
```

## Data notes

- SQLite has no Prisma enums: enum-like columns are `String` and validated in `src/lib/validation.ts` (imports its types from `src/lib/types.ts`).
- `completedBy` was added on top of the spec's model so Histórico can show "Concluída por …".
- "Today", due dates and timestamps are computed in `America/Sao_Paulo` (`src/lib/dates.ts`).
- Open tasks without a due date belong to Início (and the Hoje filter) — otherwise a one-off task created without a date would never be visible.
- Recurrence math lives in `src/lib/recurrence.ts` (`nextOccurrence`) and is planned in `src/lib/completion.ts`; the API route only persists the plan.
- Bills belong to a `monthRef` (`YYYY-MM`) and store `dueDay` 1–31; `src/lib/duedate.ts` clamps the day to the month length (31 in April = 30) when computing "vence hoje"/"atrasada" in `America/Sao_Paulo`.
- Paying is idempotent: `POST /api/bills/[id]/pay` flips only a `PENDENTE` row with a conditional `updateMany` (same pattern as `/claim` and `/complete`), so a second tap from the other phone keeps the original `paidBy`/`paidAt`.
- `POST /api/bills/copy-fixed` copies only `isFixed` bills of the previous `monthRef`, always as `PENDENTE`/`NINGUEM`, inside one transaction; it refuses a month that already has bills.
- Money is stored as `Float` in reais and parsed/formatted by `src/lib/currency.ts` (`parseAmount`, `formatCurrency`); amounts are 0 < amount ≤ 999999.99.
- The Balança tab is read-only: `src/lib/balance.ts` (`computeBalance`) counts open tasks by `assignedTo` and tasks completed inside the 30-day window by `completedBy`, then derives shares, the pp difference, the verdict (≤10 balanced, ≤25 tipping, >25 needs help) and the beam tilt. Nothing is written back to tasks.

## Conventions

- Everything in the repository is written in English: code, comments, docs, commit messages, PR descriptions. User-facing UI text is Brazilian Portuguese.
- Keep business logic in pure, testable functions, separate from UI code.
- Never render user input as HTML.
- Prefer accessible markup (labels, roles, `aria-*`). End-to-end tests locate elements with `getByRole`, `getByLabel` and `getByText` where possible.
- Name tests after behavior. Acceptance tests start with their criterion ID, for example `AC-2: rejects a blank title`.
- Commits follow Conventional Commits: `feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`.
- Feature branches are named `feature/<slug>`, or keep the branch Claude Code created for a worktree session. Never commit to `main`.

## Definition of done

- Every acceptance criterion in the spec is covered by at least one test.
- Build, unit tests and end-to-end tests all pass.
- No unrelated changes in the diff.
