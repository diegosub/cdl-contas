# task-01-input Validation

**Date**: 2026-07-23
**Spec**: `.specs/features/task-01-input/spec.md`
**Diff range**: `4cf14cb..HEAD` (`4cf14cb..b6f8002`)
**Verifier**: independent sub-agent (author ≠ verifier) — re-verify after fix round 1 (`20c543c`, `b6f8002`)

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1–T19 | ✅ Done | Feature commits through `91af212` |
| Fix round 1 | ✅ Done | `20c543c` dueDay/closingDay validation; `b6f8002` update + edge tests |

All T1–T19 marked Done in `tasks.md`. Prior Verifier FAIL gaps addressed in fix commits.

---

## Prior FAIL gaps — closed

| Prior gap | Evidence after fix | Result |
| --------- | ------------------ | ------ |
| CAT update AC | `category.service.spec.ts:39-44` — `expect(updated.name).toBe('Depois')`; `color` `#222222`; `getById` equals updated | ✅ Closed |
| ACC update without ledger corruption | `account.service.spec.ts:43-50` — name `'Conta Nova'`; `balance` 100; ledger `toEqual(ledgerBefore)` | ✅ Closed |
| CARD update metadata | `card.service.spec.ts:67-84` — name/limit/`dueDay`/`closingDay` persisted; `getById` equals updated | ✅ Closed |
| EXP update fields | `expense.service.spec.ts:160-177` — description `'Depois'`; amount `55`; `getById` equals updated | ✅ Closed |
| Invalid FK reject | `expense.service.spec.ts:180-232` — codes `VALIDATION_CATEGORY` / `VALIDATION_CARD` / `VALIDATION_ACCOUNT` + message match | ✅ Closed |
| `dueDay`/`closingDay` 1–31 | Impl `card.service.ts:38-44` `assertDayInRange`; tests `card.service.spec.ts:87-108` — throw on 0/32/31.5 | ✅ Closed |
| markPaid unpaid no-op | `expense.service.spec.ts:334-352` — balance/ledger unchanged; no expense ledger rows | ✅ Closed |
| Soft-deleted card **name** resolve | `card.service.spec.ts:122-124` — `expect(resolved!.name).toBe('Temp')` | ✅ Closed |

---

## Spec-Anchored Acceptance Criteria

Matrix note: domain/services → unit tests in `electron/main/**/*.spec.ts`; IPC/UI/schema → build gate / implementation presence.

### P1: Fundação desktop offline + login

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| First boot: SQLite in `userData` + migrations + seed `admin`/`123` | Tables incl. `deletedAt`; seed user | `electron/main/index.ts:25` — `app.getPath('userData')`; migrations+seed in `db/migrations`; migrate in every `*.spec.ts` `beforeEach` | ✅ PASS (impl + build; no dedicated unit for path string) |
| Login `admin`/`123` → session + ok | `{ ok: true }`, authenticated | `auth.service.spec.ts:35-36` — `toEqual({ ok: true })`; `isAuthenticated()` true | ✅ PASS |
| Invalid credentials → deny, no session | `{ ok: false }`, not authenticated | `auth.service.spec.ts:41-42` — `toEqual({ ok: false })`; not authenticated | ✅ PASS |
| Unauthenticated cadastro route → login | redirect to `/login` | `auth.guard.ts:11` — `createUrlTree(['/login'])` | ✅ PASS (UI/impl presence) |
| `auth.logout` clears session | not authenticated after logout | `auth.service.spec.ts:48-49` — logout `{ ok: true }`; not authenticated | ✅ PASS |
| Reopen app: SQLite persists; session does not | in-memory session; DB on disk | session-store in-memory; DB under `userData` | ✅ PASS (impl presence) |

### P1: CRUD Categorias

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| Create valid name | persist + return entity | `category.service.spec.ts:30-34` — name `'Alimentação'`; `deletedAt` null | ✅ PASS |
| Update name (and optional color) | persist via `categories.update` | `category.service.spec.ts:39-44` — name/color; `getById` equals updated | ✅ PASS |
| Delete → soft-delete `deletedAt` | `deletedAt` set; list empty | `category.service.spec.ts:61-64` — list length 0; `deletedAt` not null | ✅ PASS |
| `categories.list` omits soft-deleted | only non-deleted | `category.service.spec.ts:52-54` — ids `[b.id]` | ✅ PASS |
| Soft-deleted still resolvable for history | name via `getById(includeDeleted)` | `category.service.spec.ts:74-76` — name `'Histórica'` | ✅ PASS |
| Pickers omit soft-deleted | omit deleted | Same list filter + UI loads `categories.list` | ✅ PASS (domain list; UI presence) |

### P1: CRUD Contas

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| Create with initial balance ≠ 0 → ledger `in` | balance set; ledger opening `in` | `account.service.spec.ts:31-39` — balance 100; direction `'in'`; `expenseId` null | ✅ PASS |
| Edit account name without corrupting ledger | name updates; ledger unchanged | `account.service.spec.ts:47-50` — name `'Conta Nova'`; ledger equals before | ✅ PASS |
| List non-deleted with current balance | omit deleted; balance present | `account.service.spec.ts:64-66` — ids `[b.id]`; balance 0 | ✅ PASS |
| Ledger ordered by date | consistent ascending order | `account.service.spec.ts:97` — `['2026-01-10', '2026-01-15']` | ✅ PASS |
| Soft-delete hides from list; ledger remains | list empty; ledger intact | `account.service.spec.ts:75-76` — list 0; ledger equals before | ✅ PASS |
| Pickers omit soft-deleted | omit deleted | list filter + UI | ✅ PASS (domain list; UI presence) |

### P1: CRUD Cartões

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| Create with metadata; `spentAmount` 0 | fields + spentAmount 0 | `card.service.spec.ts:59-63` — limit/days; spentAmount 0 | ✅ PASS |
| Update card metadata | persist via `cards.update` | `card.service.spec.ts:74-84` — name/limit/days; `getById` equals updated | ✅ PASS |
| Card expenses create/edit/delete recalculate `spentAmount` | cycle sum | `card.service.spec.ts:156-158` — spent 125; also expense create path | ✅ PASS |
| Soft-delete even with linked expenses | `deletedAt` set; hidden from list | `card.service.spec.ts:121-124` — list 0; deletedAt; name | ✅ PASS |
| `cards.list` omits soft-deleted + fields | only active cards | `card.service.spec.ts:115` — `toEqual([b.id])` | ✅ PASS |
| Soft-deleted name resolvable; pickers omit | resolve name; omit in pickers | `card.service.spec.ts:124` — `name`).toBe('Temp')`; list filter | ✅ PASS |
| No `payInvoice` / `unpayInvoice` in TASK-01 | absent from contracts | `shared/ipc/contracts.ts:73-78` — list/create/update/delete only | ✅ PASS |

### P1: CRUD Despesas

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| Create with required fields | validate + persist | e.g. `expense.service.spec.ts:102-114` — paid true, amount, type | ✅ PASS |
| `type=card` requires `cardId` | reject without card | `expense.service.spec.ts:51-61` — `toThrow(/cardId/i)` | ✅ PASS |
| `type=simple` → no `cardId` | reject simple+cardId | `expense.service.spec.ts:64-75` — `toThrow(/cardId/i)` | ✅ PASS |
| Create simple `paid=true` + accountId → ledger/debit | balance↓; ledger `out` | `expense.service.spec.ts:114-120` — balance 400; outs length 1 | ✅ PASS |
| Update expense fields | persist via `expenses.update` | `expense.service.spec.ts:171-177` — description/amount; `getById` equals | ✅ PASS |
| Delete paid simple → reverse ledger then remove | balance restored; no expense ledger | `expense.service.spec.ts:138-140` — balance 500; ledger filter length 0 | ✅ PASS |
| `list` without `yearMonth` → no batch materialize | return existing only | `expense.service.spec.ts:479-487` — July only; August length 0 | ✅ PASS |

### P1: Marcar paga / não paga

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| `markPaid` simple unpaid → paid + ledger `out` + debit | paid true; balance↓; out entry | `expense.service.spec.ts:287-293` — paid true; balance 380; direction `'out'` | ✅ PASS |
| `markPaid` simple paid → unpaid + reverse + credit | paid false; balance restored | `expense.service.spec.ts:309-312` — paid false; balance 500; ledger cleared | ✅ PASS |
| `markPaid` on card → validation reject | DomainError code + clear message | `expense.service.spec.ts:387-389` — `EXPENSE_CARD_MARK_PAID_FORBIDDEN`; `/cartão\|fatura/i` | ✅ PASS |
| Simple without `accountId` → paid, no ledger/balance change | paid true; balance unchanged | `expense.service.spec.ts:366-369` — paid true; balance 500; ledger length 0 | ✅ PASS |
| UI: no paid toggle for card | toggle only for `type=simple` | `expenses-page.component.ts:113-124` — `@if (exp.type === 'simple')` | ✅ PASS (UI presence) |

### P1: Recorrência idempotente

| Criterion | Spec-defined outcome | `file:line` + assertion | Result |
| --------- | -------------------- | ----------------------- | ------ |
| Template + `list({ yearMonth })` materializes if missing | one occurrence | `expense.service.spec.ts:437-441` — length 1; parent; recurring false | ✅ PASS |
| Occurrence clones fields; date same day / clamp | parent set; date adjusted | `expense.service.spec.ts:441` — date `'2026-07-15'`; clamp `:458-464` | ✅ PASS |
| Second list same month → no duplicate | same id; length 1 | `expense.service.spec.ts:443-445` — length 1; same id | ✅ PASS |
| Only requested `yearMonth` materialized | no other months | `expense.service.spec.ts:481-487` — July only; August 0 | ✅ PASS |
| Preserve type and links | type/cardId/categoryId | `expense.service.spec.ts:509-512` — type `'card'`; cardId/categoryId match | ✅ PASS |

### P2: Shell navegação (implementation presence)

| Criterion | Evidence | Result |
| --------- | -------- | ------ |
| Nav four areas when authenticated | `shell-layout.component.ts:14-17` | ✅ PASS (UI + build) |
| Menu navigates to screens | routes for categories/accounts/cards/expenses | ✅ PASS (UI + build) |
| Unauthenticated: no shell | `authGuard` on shell routes | ✅ PASS (UI presence) |

### Edge cases

| Edge | Spec outcome | Evidence | Result |
| ---- | ------------ | -------- | ------ |
| Recurring day 31 → last valid day | Feb 28 / Apr 30 | `expense.service.spec.ts:458-464` | ✅ PASS |
| `amount` ≤ 0 reject | throw amount validation | `expense.service.spec.ts:78-99` — `toThrow(/amount/i)` | ✅ PASS |
| Invalid `categoryId` / `cardId` / `accountId` | reject clear error | `expense.service.spec.ts:180-232` — DomainError codes + messages | ✅ PASS |
| `dueDay` / `closingDay` outside 1–31 | reject | `card.service.spec.ts:87-108` + `assertDayInRange` | ✅ PASS |
| `markPaid true` already paid → no duplicate ledger | single ledger entry | `expense.service.spec.ts:330-331` — balance 450; ledger length 1 | ✅ PASS |
| `markPaid false` already unpaid → no-op | no phantom reverse | `expense.service.spec.ts:348-352` — balance/ledger unchanged | ✅ PASS |
| Domain rejection message specific | clear message | Card markPaid + FK codes/messages asserted | ✅ PASS |
| Migration failure blocks boot | inconsistent boot prevented | — | ⚠️ Spec-precision / no unit (schema = build gate) |
| Offline works | 100% local | Architecture offline-by-design | ✅ PASS (assumption; N/A automated) |

**Status**: ✅ All P1 ACs covered with evidence; residual ⚠️ only migration-failure unit (build-gate per matrix)

**P1 score**: 42/42 ACs matched spec outcome (prior 4 update + 3 edge gaps closed)

---

## Discrimination Sensor

Scratch method: temporary `.sensor.bak` copies of production files; mutate → `npx vitest run` (targeted) → restore. Working tree verified clean after run (no leftover bak; services unmodified).

| Mutation | File:line (approx) | Description | Killed? |
| -------- | ------------------ | ----------- | ------- |
| 1 | `expense.service.ts` markPaid card branch | Disabled card `DomainError` (`if (false && type === 'card')`) | ✅ Killed — `rejects markPaid on card...` |
| 2 | `expense.service.ts` markPaid pay path | Skipped ledger debit (`if (false && accountId)`) | ✅ Killed — balance stayed 500 vs 380 |
| 3 | `expense.service.ts` materializeRecurring | Disabled idempotency (`if (false && already)`) | ✅ Killed — second list length 2 |
| 4 | `card.service.ts` `assertDayInRange` | Disabled day bounds check | ✅ Killed — `rejects dueDay and closingDay...` |
| 5 | `category.service.ts` list SQL | Removed `WHERE deletedAt IS NULL` | ✅ Killed — soft-deleted still listed |

**Sensor depth**: P0-full (≥5: markPaid card forbid / ledger pay / recurrence idempotency / dueDay validation / soft-delete list)  
**Result**: 5/5 killed — PASS ✅

---

## Interactive UAT Results

Not performed (Verifier automated pass). User-facing smoke remains human acceptance per matrix.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ |
| Surgical changes | ✅ |
| No scope creep | ✅ (TASK-02 surfaces absent) |
| Matches patterns | ✅ |
| Spec-anchored outcome check | ✅ |
| Per-layer Coverage Expectation | ✅ (domain 1:1 ACs + prior edge gaps closed) |
| Every test maps to a spec requirement | ✅ |
| Documented guidelines followed | ✅ none — strong defaults applied (tasks matrix) |

---

## Edge Cases

- [x] Recurring day 31 clamp
- [x] amount ≤ 0 rejected
- [x] Invalid FK rejected
- [x] dueDay/closingDay 1–31
- [x] markPaid already-paid idempotent
- [x] markPaid already-unpaid no-op
- [x] Specific rejection messages (card markPaid + FK)
- [~] Migration failure boot — no unit (build gate only)
- [x] Offline — architectural

---

## Gate Check

- **Gate commands**: `npm test` (Full/Quick); `npm run build` (Build)
- **`npm test`**: 45 passed, 0 failed, 0 skipped (6 files)
- **`npm run build`**: exit 0 (Angular + Electron `tsc`)
- **Test count before feature**: 0 (scaffold T1)
- **Test count after feature (prior verify)**: 38
- **Test count after fix round 1**: 45
- **Delta**: +45 from scaffold; +7 vs prior verify
- **Skipped tests**: none
- **Failures**: none

---

## Fix Plans (if issues found)

None — prior Fix 1–5 closed; no new hard gaps.

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| BOOT-01 / BOOT-02 | ⚠️ Verified (impl + build) | ⚠️ Verified (impl + build; path not unit-tested) |
| AUTH-01 / AUTH-02 | ✅ Verified | ✅ Verified |
| AUTH-03 | ⚠️ UI presence | ⚠️ Verified (UI guard presence) |
| AUTH-04 | ⚠️ IPC gate | ⚠️ Verified (IPC gate — build/impl) |
| CAT-01 | ❌ Needs Fix (update) | ✅ Verified |
| CAT-02 | ✅ Verified | ✅ Verified |
| ACC-01 / ACC-03 / ACC-02 / ACC-04 | ❌ update gap | ✅ Verified |
| CARD-01 | ❌ Needs Fix (update + days) | ✅ Verified |
| CARD-02 / CARD-03 | ✅ Verified | ✅ Verified |
| EXP-01 | ❌ Needs Fix (update) | ✅ Verified |
| EXP-02 / EXP-03 | ✅ Verified | ✅ Verified |
| PAY-01..PAY-03 | ✅ Verified | ✅ Verified |
| PAY-04 | ⚠️ UI presence | ⚠️ Verified (UI presence) |
| REC-01..REC-03 | ✅ Verified | ✅ Verified |
| NAV-01 | ⚠️ UI + build | ⚠️ Verified (UI + build) |
| IPC-01 | ✅ Verified | ✅ Verified |

---

## Summary

**Overall**: ✅ Ready

**Spec-anchored check**: 42/42 P1 ACs matched | prior gaps closed; 1 residual ⚠️ (migration-failure unit)
**Sensor**: 5/5 mutations killed
**Gate**: 45 passed, 0 failed; build exit 0

**What works**: Auth; CRUD + update paths for categories/accounts/cards/expenses; soft-delete list filters; FK/day bounds; markPaid simple/card/idempotent pay & unpay no-op; recurrence materialize + clamp + idempotency; discrimination sensor kills critical faults; build green.

**Issues found**: none blocking

**Next steps**: Feature ready; optional human UI smoke; proceed to TASK-02 when desired.
