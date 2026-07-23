# TASK-01 Input Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Design**: `.specs/features/task-01-input/design.md`  
**Status**: Done

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec — confirm before Execute. Guidelines found: none — strong defaults applied for domain; user confirmed matrix 2026-07-23 (Vitest unit for domain/services; IPC/UI = none; schema/bootstrap = build gate).

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domain / services (`InvoiceCycle`, `AuthService`, `CategoryService`, `AccountService`, `CardService`, `ExpenseService`) | unit | All branches; 1:1 to mapped spec ACs; every listed edge case for that service | `electron/main/**/*.spec.ts` | `npm test` |
| IPC handlers / preload | none | — (build gate only) | — | build gate only |
| Angular UI / facades / guards | none | — (manual smoke = human acceptance) | — | build gate only |
| Schema / DatabaseGateway / Electron bootstrap | none | — (build gate only; exercised indirectly by service unit tests via temp DB) | — | build gate only |
| Shared types / models | none | — (build gate only) | — | build gate only |

## Gate Check Commands

> Generated from user-confirmed matrix — confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests | `npm test` |
| Full | Same as quick for this feature (no e2e CI) | `npm test` |
| Build | After scaffold / IPC / UI / schema tasks | `npm run build` |

---

## Execution Plan

Phases are ordered and run sequentially — each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Foundation & Auth

```
T1 → T2 → T3 → T4 → T5 → T6
```

### Phase 2: Master cadastros (domain + IPC + UI)

```
T7 → T8 → T9 → T10 → T11 → T12 → T13 → T14
```

### Phase 3: Despesas (domain + IPC + UI)

```
T15 → T16 → T17 → T18 → T19
```

---

## Task Breakdown

### T1: Scaffold Angular + Electron + Vitest

**What**: Create project layout, package scripts (`test`, `build`, `start`/`electron`), tsconfigs, Angular app stub, Electron entry stubs, `@electron/rebuild` postinstall.
**Where**: `package.json`, `angular.json`, `tsconfig*.json`, `vitest.config.ts`, `electron/main/index.ts` (stub), `src/main.ts` (Angular bootstrap stub)
**Depends on**: None
**Reuses**: Design repo layout
**Requirement**: BOOT-01, BOOT-02 (estrutura)

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `npm install` succeeds
- [x] `npm test` runs (0 tests ok) and `npm run build` compiles stubs
- [x] Layout matches design (`electron/`, `shared/`, `src/`)

**Tests**: none
**Gate**: build
**Commit**: `chore: scaffold Angular Electron Vitest workspace`
**Status**: Done (`4cf14cb`)

---

### T2: Shared models + IPC contracts

**What**: Define TypeScript models and typed IPC API / Result envelope used by main and renderer.
**Where**: `shared/models.ts`, `shared/ipc/contracts.ts`, `shared/ipc/result.ts`
**Depends on**: T1
**Reuses**: Design Data Models
**Requirement**: IPC-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Models include Category/Account/Ledger/Card/Expense + `deletedAt` where required
- [x] IPC method signatures cover auth, categories, accounts, cards (no payInvoice), expenses (+ markPaid)
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(shared): add domain models and IPC contracts`
**Status**: Done (`becba1b`)

---

### T3: DatabaseGateway + migrations + seed

**What**: Open SQLite in configurable path, apply `PRAGMA user_version` migrations for all TASK-01 tables (incl. `deletedAt`, `card_invoices`, `settings`), seed `admin`/`123`.
**Where**: `electron/main/db/database-gateway.ts`, `electron/main/db/migrations/`
**Depends on**: T2
**Reuses**: TDD schema
**Requirement**: BOOT-01, BOOT-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Migrations create all tables/indexes from design
- [x] Seed creates admin user
- [x] Gateway exposes `open`, `migrate`, `transaction`
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(db): add SQLite gateway migrations and admin seed`
**Status**: Done (`5cca092`)

---

### T4: SessionStore + AuthService

**What**: In-memory session + login/logout against seeded user.
**Where**: `electron/main/session/session-store.ts`, `electron/main/services/auth.service.ts`, `electron/main/services/auth.service.spec.ts`
**Depends on**: T3
**Reuses**: Shared models
**Requirement**: AUTH-01, AUTH-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `admin`/`123` logs in; invalid creds fail
- [x] Logout clears session; `isAuthenticated` reflects state
- [x] Gate: `npm test` passes
- [x] Test count: ≥3 (valid login, invalid login, logout)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(auth): add session store and AuthService`
**Status**: Done (`17d6034`)

---

### T5: Preload bridge + IPC auth + Electron boot

**What**: Expose `window.syscongApi` via contextBridge; register auth IPC with session gate; main creates secure BrowserWindow and boots DB.
**Where**: `electron/preload/index.ts`, `electron/main/ipc/auth.ts`, `electron/main/ipc/register.ts`, `electron/main/index.ts`, `src/types/syscong-api.d.ts`
**Depends on**: T4
**Reuses**: Shared IPC contracts
**Requirement**: AUTH-04, BOOT-02, IPC-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `contextIsolation: true`, `nodeIntegration: false`
- [x] Mutating IPC (non-login) rejects when unauthenticated
- [x] App boots DB from userData (or testable path override)
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(electron): wire preload auth IPC and secure window boot`
**Status**: Done (`730ca92`)

---

### T6: Angular login + AuthGuard + shell nav

**What**: Login page, auth facade, functional AuthGuard, authenticated shell with nav to placeholder routes (Categorias default).
**Where**: `src/app/core/api/`, `src/app/features/auth/`, `src/app/layout/`, `src/app/app.routes.ts`
**Depends on**: T5
**Reuses**: `window.syscongApi`
**Requirement**: AUTH-01, AUTH-03, NAV-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Login success → redirect `/categories`; failure shows error
- [x] Unguarded access to shell redirects to `/login`
- [x] Shell nav links: Categorias, Contas, Cartões, Despesas (PT-BR)
- [x] Logout ends session and returns to login
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ui): add login AuthGuard and authenticated shell`
**Status**: Done (`4771dda`)

---

### T7: CategoryService soft-delete

**What**: CRUD categories with soft-delete; list/picker omit deleted; getById can include deleted for history.
**Where**: `electron/main/services/category.service.ts`, `electron/main/services/category.service.spec.ts`
**Depends on**: T6
**Reuses**: DatabaseGateway, models
**Requirement**: CAT-01, CAT-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] create/update/list/delete (soft) work
- [x] Soft-deleted omitted from list; resolvable with `includeDeleted`
- [x] Gate: `npm test` passes
- [x] Test count: ≥4 covering create, list filter, soft-delete, resolve deleted

**Tests**: unit
**Gate**: quick
**Commit**: `feat(categories): implement CategoryService with soft-delete`
**Status**: Done (`4df76af`)

---

### T8: AccountService + ledger

**What**: CRUD accounts, opening ledger `in` when balance ≠ 0, getLedger, soft-delete.
**Where**: `electron/main/services/account.service.ts`, `electron/main/services/account.service.spec.ts`
**Depends on**: T7
**Reuses**: DatabaseGateway
**Requirement**: ACC-01, ACC-02, ACC-03, ACC-04

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Create with balance creates opening ledger entry
- [x] getLedger returns ordered entries
- [x] Soft-delete hides from list
- [x] Payment helpers exist for ExpenseService (apply/reverse) or equivalent internal methods
- [x] Gate: `npm test` passes
- [x] Test count: ≥4 (create+ledger, list, soft-delete, opening zero balance no ledger)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(accounts): implement AccountService with ledger`
**Status**: Done (`0bae340`)

---

### T9: InvoiceCycle helper

**What**: Pure functions for purchase window / current open cycle / day clamp (TDD #1).
**Where**: `electron/main/domain/invoice-cycle.ts`, `electron/main/domain/invoice-cycle.spec.ts`
**Depends on**: T8
**Reuses**: TDD decisão #1
**Requirement**: CARD-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Windows respect closingDay across month boundaries
- [x] Invalid days clamp to last valid day (31→Feb)
- [x] Gate: `npm test` passes
- [x] Test count: ≥5 including Feb/31 and D≤C vs D>C cases

**Tests**: unit
**Gate**: quick
**Commit**: `feat(domain): add InvoiceCycle helper for card periods`
**Status**: Done (`bc43023`)

---

### T10: CardService + spentAmount

**What**: CRUD cards, soft-delete, recalculate `spentAmount` for current open cycle.
**Where**: `electron/main/services/card.service.ts`, `electron/main/services/card.service.spec.ts`
**Depends on**: T9
**Reuses**: InvoiceCycle, DatabaseGateway
**Requirement**: CARD-01, CARD-02, CARD-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] CRUD + soft-delete work; list omits deleted
- [x] `recalculateSpentAmount` reflects card expenses in current cycle
- [x] Gate: `npm test` passes
- [x] Test count: ≥4

**Tests**: unit
**Gate**: quick
**Commit**: `feat(cards): implement CardService with spentAmount`
**Status**: Done (`f11ac08`)

---

### T11: IPC handlers categories / accounts / cards

**What**: Register authenticated IPC for categories, accounts (+ getLedger), cards (no payInvoice).
**Where**: `electron/main/ipc/categories.ts`, `accounts.ts`, `cards.ts`, update `register.ts` + preload
**Depends on**: T10
**Reuses**: Services T7–T10, contracts
**Requirement**: IPC-01, CAT-01, ACC-01, CARD-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] All list/create/update/delete (+ accounts.getLedger) exposed on `syscongApi`
- [x] Unauthenticated calls rejected
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ipc): expose categories accounts cards handlers`
**Status**: Done (`394c96c`)

---

### T12: Angular Categorias UI

**What**: Categories list + create/edit form + soft-delete action (PT-BR).
**Where**: `src/app/features/categories/`
**Depends on**: T11
**Reuses**: API facade pattern from T6
**Requirement**: CAT-01, CAT-02, NAV-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] User can create/edit/soft-delete categories via UI
- [x] List refreshes without soft-deleted items
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ui): add categories CRUD screen`
**Status**: Done (`6277df3`)

---

### T13: Angular Contas UI + extrato

**What**: Accounts list/form + basic ledger/extrato view.
**Where**: `src/app/features/accounts/`
**Depends on**: T12
**Reuses**: accounts API
**Requirement**: ACC-01, ACC-02, ACC-03, ACC-04

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Create account with initial balance; extrato shows opening entry when ≠ 0
- [x] Soft-delete removes from list
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ui): add accounts CRUD and ledger view`
**Status**: Done (`cb1436f`)

---

### T14: Angular Cartões UI

**What**: Cards list/form showing limit, dueDay, closingDay, spentAmount; soft-delete.
**Where**: `src/app/features/cards/`
**Depends on**: T13
**Reuses**: cards API
**Requirement**: CARD-01, CARD-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] CRUD + soft-delete via UI
- [x] spentAmount displayed
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ui): add cards CRUD screen`
**Status**: Done (`81b287b`)

---

### T15: ExpenseService CRUD + validation

**What**: Create/update/delete/list expenses with type rules; create paid=true applies ledger; delete paid simple reverses ledger; triggers card spentAmount recalc.
**Where**: `electron/main/services/expense.service.ts`, `electron/main/services/expense.service.spec.ts` (CRUD section)
**Depends on**: T14
**Reuses**: AccountService, CardService
**Requirement**: EXP-01, EXP-02, EXP-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] card requires cardId; simple rejects cardId; amount ≤ 0 rejected
- [x] create paid simple with accountId writes ledger + debits
- [x] delete paid simple reverses ledger
- [x] Gate: `npm test` passes
- [x] Test count: ≥6 covering type validation + paid create + delete reverse

**Tests**: unit
**Gate**: quick
**Commit**: `feat(expenses): implement ExpenseService CRUD and validation`
**Status**: Done (`504d90c`)

---

### T16: ExpenseService markPaid

**What**: `markPaid` only for simple; ledger out/in reverse; idempotent; card rejected with specific error.
**Where**: `electron/main/services/expense.service.ts` (extend), `expense.service.spec.ts` (markPaid cases)
**Depends on**: T15
**Reuses**: AccountService payment helpers
**Requirement**: PAY-01, PAY-02, PAY-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] simple pay/unpay updates balance + ledger; idempotent no duplicate ledger
- [x] simple without accountId sets paid without ledger
- [x] card markPaid throws/returns `EXPENSE_CARD_MARK_PAID_FORBIDDEN` (specific message)
- [x] Gate: `npm test` passes
- [x] Test count: ≥5 for markPaid scenarios

**Tests**: unit
**Gate**: quick
**Commit**: `feat(expenses): implement markPaid for simple expenses`
**Status**: Done (`d2d435f`)

---

### T17: ExpenseService recurrence materialization

**What**: On `list({ yearMonth })`, materialize recurring templates idempotently; day clamp; no batch other months.
**Where**: `electron/main/services/expense.service.ts` (extend), `expense.service.spec.ts` (recurrence cases)
**Depends on**: T16
**Reuses**: InvoiceCycle clampDay / date helpers
**Requirement**: REC-01, REC-02, REC-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] First list for month creates one occurrence; second list does not duplicate
- [x] Day 31 clamps on short months
- [x] Only requested yearMonth materialized
- [x] Gate: `npm test` passes
- [x] Test count: ≥4 recurrence cases

**Tests**: unit
**Gate**: quick
**Commit**: `feat(expenses): materialize recurring expenses by yearMonth`
**Status**: Done (`bb65657`)

---

### T18: IPC expenses handlers

**What**: Expose expenses list/create/update/delete/markPaid on preload API (auth gated).
**Where**: `electron/main/ipc/expenses.ts`, preload + register updates
**Depends on**: T17
**Reuses**: ExpenseService, contracts
**Requirement**: IPC-01, PAY-03, REC-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] All expense operations available on `syscongApi.expenses`
- [x] Errors propagate with specific codes/messages
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ipc): expose expenses handlers including markPaid`
**Status**: Done (`c8687aa`)

---

### T19: Angular Despesas UI

**What**: Expenses list/form with type simple|card, optional yearMonth filter (triggers materialization), “Paga?” toggle only for simple.
**Where**: `src/app/features/expenses/`
**Depends on**: T18
**Reuses**: expenses API; category/account/card pickers (active only)
**Requirement**: EXP-01, PAY-04, REC-01, NAV-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Create simple and card expenses with required fields
- [x] Toggle Paga? only on simple; card has no toggle
- [x] Filtering by yearMonth lists month expenses without duplicates on refresh
- [x] Validation/markPaid errors show specific messages
- [x] `npm run build` passes

**Tests**: none
**Gate**: build
**Commit**: `feat(ui): add expenses screen with markPaid and month filter`
**Status**: Done (`91af212`)

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3

Phase 1:  T1 → T2 → T3 → T4 → T5 → T6
Phase 2:  T7 → T8 → T9 → T10 → T11 → T12 → T13 → T14
Phase 3:  T15 → T16 → T17 → T18 → T19
```

Execution is strictly sequential — no intra-phase parallelism.

**Suggested Execute batches (~7 tasks):**

| Batch | Phases | Tasks |
| ----- | ------ | ----- |
| 1 | Phase 1 | T1–T6 (6) |
| 2 | Phase 2 | T7–T14 (8) |
| 3 | Phase 3 | T15–T19 (5) |

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Scaffold | configs + stubs (cohesive bootstrap) | ✅ |
| T2: Shared models/IPC types | 1 concern / few files | ✅ |
| T3: DatabaseGateway + migrations | 1 subsystem | ✅ |
| T4: SessionStore + AuthService | 2 cohesive auth units | ✅ |
| T5: Preload + IPC auth + boot | electron wiring slice | ✅ |
| T6: Login + Guard + Shell | auth UI slice | ✅ |
| T7–T10: Domain services | 1 service each (+ InvoiceCycle) | ✅ |
| T11: IPC masters | related handlers one commit | ✅ |
| T12–T14: Feature UIs | 1 screen each | ✅ |
| T15–T17: ExpenseService slices | 1 behavior cluster each | ✅ |
| T18–T19: IPC + UI expenses | 1 layer each | ✅ |

---

## Diagram-Definition Cross-Check

| Task | Depends On (body) | Diagram Shows | Status |
| ---- | ----------------- | ------------- | ------ |
| T1 | None | (start) | ✅ |
| T2 | T1 | T1→T2 | ✅ |
| T3 | T2 | T2→T3 | ✅ |
| T4 | T3 | T3→T4 | ✅ |
| T5 | T4 | T4→T5 | ✅ |
| T6 | T5 | T5→T6 | ✅ |
| T7 | T6 | T6→T7 | ✅ |
| T8 | T7 | T7→T8 | ✅ |
| T9 | T8 | T8→T9 | ✅ |
| T10 | T9 | T9→T10 | ✅ |
| T11 | T10 | T10→T11 | ✅ |
| T12 | T11 | T11→T12 | ✅ |
| T13 | T12 | T12→T13 | ✅ |
| T14 | T13 | T13→T14 | ✅ |
| T15 | T14 | T14→T15 | ✅ |
| T16 | T15 | T15→T16 | ✅ |
| T17 | T16 | T16→T17 | ✅ |
| T18 | T17 | T17→T18 | ✅ |
| T19 | T18 | T18→T19 | ✅ |

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | bootstrap/config | none | none | ✅ |
| T2 | shared types | none | none | ✅ |
| T3 | schema/gateway | none | none | ✅ |
| T4 | AuthService domain | unit | unit | ✅ |
| T5 | IPC/preload/boot | none | none | ✅ |
| T6 | Angular UI | none | none | ✅ |
| T7 | CategoryService | unit | unit | ✅ |
| T8 | AccountService | unit | unit | ✅ |
| T9 | InvoiceCycle domain | unit | unit | ✅ |
| T10 | CardService | unit | unit | ✅ |
| T11 | IPC | none | none | ✅ |
| T12–T14 | Angular UI | none | none | ✅ |
| T15–T17 | ExpenseService | unit | unit | ✅ |
| T18 | IPC | none | none | ✅ |
| T19 | Angular UI | none | none | ✅ |

---

## Requirement Traceability (tasks)

| Requirement | Tasks |
| ----------- | ----- |
| BOOT-01, BOOT-02 | T1, T3, T5 |
| AUTH-01..04 | T4, T5, T6 |
| CAT-01, CAT-02 | T7, T11, T12 |
| ACC-01..04 | T8, T11, T13 |
| CARD-01..03 | T9, T10, T11, T14 |
| EXP-01..03 | T15, T18, T19 |
| PAY-01..04 | T16, T18, T19 |
| REC-01..03 | T17, T18, T19 |
| NAV-01 | T6, T12–T14, T19 |
| IPC-01 | T2, T5, T11, T18 |
