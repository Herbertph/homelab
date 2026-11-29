# Test report — HomeOps Bills Module (PR 2)

- **Mode:** full test run (first test of the Bills module, after the Contas UI pass)
- **Branch:** `feature/homeops-bills-module`
- **Commit under test:** `c19a7aa` (`style: polish the bill sheet and undo toast`), after `794a273` and `4520558`
- **Spec:** `docs/specs/homeops-bills-module.md` (assumptions for Herbert to confirm in review)
- **Test cases:** `docs/test-cases/homeops-bills-module.md`
- **Date:** 2026-11-29
- **Verdict:** **PASS** — all 14 acceptance criteria pass, 90 unit and 61 e2e tests are green, the build passes, and bills plus payment state survive a container restart on `:3001`. One flaky-test issue (#16, dev-compile only) and three spec ambiguities are tracked; the only other open items are the minor backlog (#6, #11).

## Environment

| Item | Value |
| --- | --- |
| OS | Windows 11 (win32) |
| Node / npm | v22.12.0 / 11.0.0 |
| Next.js | 15.5.29 (App Router) |
| SQLite | `data/e2e.db` for Playwright; `/app/data/homeops.db` in Docker |
| Playwright | 1.65.1, Pixel 7 profile, own dev server on `127.0.0.1:3123` |
| Docker | 29.0.1, compose project `homelab`, container `homeops`, host port `3001` |

Port `4545` (the hosted HomeOps instance) and the Lamp process were never touched.

## Results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npx vitest run` | **90 passed / 90** (9 files) |
| End-to-end | `npx playwright test` | **61 passed / 61** (43 tasks/profile/UI + 18 bills) |
| Bills suite | `npx playwright test e2e/bills.spec.ts` | **18 passed / 18** |
| Build | `npm run build` | **Pass** (typecheck + static generation, 10 routes) |
| Docker build + run | `HOMEOPS_PORT=3001 docker compose -p homelab up -d --build` | **Pass** — healthy, `/contas` renders the bills UI, `GET /api/bills` 200 |
| Restart persistence | `docker restart homeops` | **Pass** — see AC-13 below |
| Cold-start smoke | removed `.next`, started the Playwright server and ran TC-18 | **Pass** (14.6 s; see #16) |

No test needed the retry allowance. The e2e suite initially had 13 bills tests (56 total); QA added TC-62..TC-66 and extended TC-54 (61 total). The developer's bills TCs TC-43..TC-55 were renumbered to TC-49..TC-61 because TC-43..TC-48 already belong to the tasks module.

## AC-13 — persistence across a container restart

The container found on `:3001` was a stale PR-1 image (`GET /api/bills` returned 404), so the current branch was built and the `homelab` compose project was recreated on port `3001` before the check (the `homeops-data` volume is unchanged).

1. `/contas` served the bills UI and `GET /api/bills` was 200 (migration applied at start).
2. Created two bills in `2026-11`: `QA AC-13 pendente` (R$ 123,45) and `QA AC-13 paga` (R$ 67,89), then paid the second as Jéssika.
   - Before restart: `PAGO`, `paidBy=JESSIKA`, `paidAt=2026-11-29T21:15:53.418Z`.
3. `docker restart homeops`; the healthcheck returned healthy.
4. After restart:
   - pending bill: `PENDENTE`, `paidBy=NINGUEM`, `paidAt=null`;
   - paid bill: `PAGO`, `paidBy=JESSIKA`, `paidAt=2026-11-29T21:15:53.418Z` — **identical timestamp**.
5. The two QA bills were deleted afterwards; `GET /api/bills` returned to 0 rows.

## Traceability

| AC | Test cases | Result |
| --- | --- | --- |
| AC-1 Month navigation and empty state | TC-49, TC-61, TC-65 | Pass |
| AC-2 Summary math | TC-50 | Pass |
| AC-3 Pay with one tap | TC-51 | Pass |
| AC-4 Undo | TC-52 | Pass |
| AC-5 Idempotent pay | TC-53 | Pass |
| AC-6 Create validation | TC-54 | Pass |
| AC-7 Edit and delete | TC-55 | Pass |
| AC-8 Due-date alerts and clamping | TC-56, TC-62 | Pass |
| AC-9 Copy fixed bills | TC-57 | Pass |
| AC-10 Copy edge cases | TC-58 | Pass |
| AC-11 Tab indicator | TC-59 | Pass |
| AC-12 Cross-device sync | TC-60, TC-63 | Pass |
| AC-13 Persistence after restart | TC-67 | Pass (Docker, above) |
| AC-14 Tasks regression guard | TC-68 | Pass (tasks suite 43/43) |
| Interface quality (mockup 03) | TC-66 | Pass |
| FR-6 copy concurrency (robustness) | TC-64 | Pass |

### Interface verification

- **360 × 800 / 412 × 915 / 800 × 1024 / 1400 × 900:** no horizontal overflow; the three summary cards, 68,5% progress, bill rows, nav and the green FAB stay inside the viewport; the FAB sits above the nav; tablet/desktop keep the centred `max-w-md` column; the bill sheet fits the viewport. Screenshots captured at all four widths.
- **Contas at 412** matches mockup 03's hierarchy: `Contas do Mês` title, month switcher, three cards (neutral/emerald/amber), progress, rows with category icon, amount/due/status, PAGO/PENDENTE badge and the pay button. "vence hoje" renders amber and "atrasada" red; paid rows show "PAGO por …" with no alert.
- **FAB context:** violet on task tabs, green on Contas, with the accessible names `Nova tarefa` / `Nova conta`. Creating from a past month stores the bill in that `monthRef` (TC-65).
- **Tab indicator:** green dot on Contas while a current-month bill is pending and due/overdue, independent of the viewed month (TC-59).

## Issues opened

| # | Severity | Title | Why |
| --- | --- | --- | --- |
| [#16](https://github.com/Herbertph/homelab/issues/16) | minor (flaky-test) | TC-18 flakes when the dev server compiles the tasks routes cold | Developer saw it once; QA did not reproduce it in a cold run (compile times: `/api/tasks` 2.3 s, `complete` 0.56 s, `/historico` 2.4 s; the 5 s expect window is the risk on loaded CI). Test-infrastructure only; production has no on-demand compile. Suggested pre-warm in `scripts/e2e-server.mjs`. |

No product bug was found. No duplicate issue was created.

## Spec issues (for the Analyst / product owner)

1. **AC-8 vs assumption 7 (overdue alerts in past months).** AC-8 says a past-due bill shows "atrasada" **only while the viewed month is the current month**, but assumption 7 says a bill listed in a past month stays "atrasada" there. The implementation (and TC-56) follows assumption 7. One of the two statements should be corrected.
2. **FR-6/AC-1 vs AC-10 (copy button visibility).** FR-6 and AC-1 say the copy button appears when the month is empty **and the previous month has fixed bills**; AC-10 says that when the previous month has nothing to copy, tapping the reachable copy button gives a "nada a copiar" feedback. The implementation always shows the button for an empty month (TC-58 exercises the AC-10 behavior). Confirm whether it should be hidden when the previous month has no fixed bills.
3. **AC-17 of the tasks spec is superseded.** The Contas placeholder no longer exists; the tasks TC-33 now asserts the bills UI and the tasks spec should mark AC-17 superseded by the bills module.
4. **AC-13 wording.** It says `docker compose restart`; QA used `docker restart homeops` on the compose-managed container (equivalent restart of the same container/volume). No behavior difference.

## Code review

Reviewed `git diff main...HEAD` (40 files, ~2.7k lines) with the five-axis checklist, focusing on the pure logic, the API routes and the UI pass commits.

**Correctness.** The bill rules live in small pure modules and are unit-tested against the AC edges: `currency.parseAmount` (comma/dot, thousands, NBSP, sign, rounding), `summary.summarizeBills` (68,5% rounding, zero total), `duedate` (month length, leap Feb, clamp 31→30/28/29, São Paulo midnight, current month), validation (blank title, 0/negative/unparseable/over-cap amount, dueDay 1–31, 500-char notes), and `bills` (sort, due alert, tab dot). The pay route uses a conditional `updateMany` and is idempotent (TC-53) — the same fix pattern as issue #5/#10. The copy route wraps the emptiness check and the inserts in one transaction and answers 409 to a concurrent second tap (TC-64: one 201 + one 409, exactly two rows). `monthRef` is validated (`YYYY-MM`); the sheet sends the viewed month, so the FAB context is correct (TC-65).

**Readability.** Naming is clear; the sheet mirrors the task sheet's structure; comments explain non-obvious rules (clamp, idempotency, copy semantics). `bill-sheet.tsx` (414 lines) is cohesive but is the place to watch if more fields arrive.

**Architecture.** Bills follow the PR-1 layering exactly: pure logic in `src/lib/`, a `useBills` context mirroring `useTasks`, API routes with shared validation, components under `components/bills/`. The single FAB is now context-aware in `app-shell.tsx`; the nav dot reads the same hook. The toast gained an optional action (Undo) without changing the existing callers. No circular imports, no Prisma/React imports in `lib/`.

**Security.** All input is validated at the API boundary with allowlists and caps; unknown fields are ignored (no mass assignment — `PATCH` merges only the known bill fields); Prisma parameterises every query; React escapes all user text (notes/title). No secrets, no new dependencies. No auth is by design (Tailscale household, approved assumption); the API still has no authorization, so anyone on the tailnet can pay/edit bills — the accepted product decision. No rate limiting or security headers (tracked in #11).

**Performance.** `useBills` fetches the whole bill list every 5 s (needed for the current-month dot while another month is viewed). At household scale (<50 bills/month, assumption 8) this is fine, but it grows without bound and has no pagination (backlog #11). The copy loop creates bills one by one inside a transaction — bounded by the fixed-bill count, acceptable. No N+1 in the read paths.

**Nits (not filed).** `BILL_STATUS_LABELS` and `isBillStatus` in `types.ts` are exported but unused (`bill-row.tsx` hard-codes "PAGO"/"PENDENTE"); either use them or delete them. Money is stored as SQLite `REAL`; parsing and aggregation round to cents, which is fine for a household, but be aware of float sums if the data ever leaves this app.

**Environment notes.** `next dev` compiled `/contas` cold during one bills run and returned a single 500 (`SyntaxError: Unexpected end of JSON input` from Next's dev manifest), then served 200 on the retry; this is dev-only (the production image passed build and Docker checks) and is the same class as #16.

## Recommendation

**PASS.** Every acceptance criterion has a passing test, the suite and build are green, and the billing flow survives a real container restart. Herbert should confirm the three spec ambiguities above; #16 is a dev-server flake for the backlog, and #6/#11 remain the minor hardening/atomicity backlog. The bills module is ready to move to the reviewer.
