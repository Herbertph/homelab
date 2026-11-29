# homelab

# PRD: HomeOps — Sistema de Gestão Doméstica e Financeira Mobile-First

Status: in development.

## Running locally

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:3000 and pick a profile (Herbert or Jéssika). Tasks are stored in
`./data/homeops.db` (SQLite, gitignored).

## Docker

```bash
docker compose up -d --build
```

The app answers on http://localhost:3000 (`HOMEOPS_PORT` overrides the host port). The SQLite
database lives in the `homeops-data` volume, so it survives `docker compose restart`.
Migrations run automatically when the container starts.

## Tests

```bash
npm test          # Vitest — pure logic (recurrence, filters, validation, dates)
npm run test:e2e  # Playwright — own dev server on :3123
```

See `CLAUDE.md` for the stack, structure and conventions, and `docs/specs/` for the specs.
