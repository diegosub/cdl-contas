# TASK-02 Visualização e Dashboards Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Design**: `.specs/features/task-02-visualizacao-dashboards/design.md`  
**Status**: Done  
**Tools (user)**: NONE — MCP nenhum; Skill `tlc-spec-driven` no Execute (confirmado 2026-07-23)

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec — confirm before Execute. Guidelines found: `README.md` (Vitest + `npm test` / `npm run build`); pattern TASK-01 matrix (domain unit; IPC/UI = build gate). Strong defaults for domain ACs.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Domain / services (`SettingsService`, alerts, `AccountService` invoice helpers, `CardService` statement/pay/unpay, `MonthSummaryService`, `DashboardService`) | unit | All branches; 1:1 to mapped spec ACs; every listed edge case for that service | `electron/main/**/*.spec.ts` | `npm test` |
| Domain helpers (`InvoiceCycle` reuse) | unit (já existe; regressão se tocar) | Bordas Fev/31, `D≤C` | `electron/main/domain/*.spec.ts` | `npm test` |
| IPC handlers / preload | none | — (build gate only) | — | build gate only |
| Angular UI / facades / routes | none | — (manual smoke = human acceptance) | — | build gate only |
| Schema migration / Electron bootstrap / electron-builder config | none | — (build gate only; migration exercised by service tests via temp DB) | — | build gate only |
| Shared types / models / contracts | none | — (build gate only) | — | build gate only |

## Gate Check Commands

> Generated from codebase — confirm before Execute.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests | `npm test` |
| Full | Same as quick for this feature (no e2e CI) | `npm test` |
| Build | After schema / IPC / UI / packaging tasks | `npm run build` |

---

## Execution Plan

Phases are ordered and run sequentially — each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Schema & contracts

```
T1 → T2
```

### Phase 2: Domain — settings, alerts, invoice ledger

```
T3 → T4 → T5
```

### Phase 3: Domain — fatura, mês, dashboard

```
T6 → T7 → T8
```

### Phase 4: IPC + facades

```
T9 → T10
```

### Phase 5: UI + release

```
T11 → T12 → T13 → T14 → T15
```

---

## Task Breakdown

### T1: Migration `account_ledger.invoiceId`

**What**: Add migration (+1 `user_version`) with nullable `invoiceId` + index; update `LedgerEntry` shared model and AccountService row mapping to include `invoiceId`.
**Where**: `electron/main/db/migrations/index.ts`, `shared/models.ts`, `electron/main/services/account.service.ts` (mapping only)
**Depends on**: None
**Reuses**: Migration array pattern TASK-01; AD-005
**Requirement**: INV-02, INV-04, IPC-02 (schema)

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Migration adds `invoiceId` sem quebrar DB existente
- [x] `LedgerEntry` tipado com `invoiceId: string | null`
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(db): add invoiceId to account_ledger`
**Status**: Done (`0d39611`)

---

### T2: Shared types + IPC contracts TASK-02

**What**: Extend `SyscongApi` / `IpcChannels` and request/response types for `settings`, `monthSummary`, `cards.getStatement|payInvoice|unpayInvoice`, `dashboard.*`; add shared DTOs (`Settings`, `MonthSummary`, etc.) as needed.
**Where**: `shared/ipc/contracts.ts`, `shared/models.ts` (ou tipos adjacentes), `src/types/syscong-api.d.ts` se necessário
**Depends on**: T1
**Reuses**: Design Data Models; padrão TASK-01 contracts
**Requirement**: IPC-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Canais e assinaturas cobrem todos os IPC da spec
- [x] Tipos de request/response alinhados ao design
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(shared): add TASK-02 IPC contracts and DTOs`
**Status**: Done (`2a5be3e`)

---

### T3: SettingsService

**What**: Implement `get` / `update` for `spendingLimit`, `income`, `dueAlertDays` with validation (≥ 0; dueAlertDays integer).
**Where**: `electron/main/services/settings.service.ts`, `electron/main/services/settings.service.spec.ts`
**Depends on**: T2
**Reuses**: Tabela `settings` seedada; DatabaseGateway
**Requirement**: SET-01, SET-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `get` retorna defaults seed (dueAlertDays=3, limite/entrada 0 se seed)
- [x] `update` persiste partial e rejeita valores inválidos
- [x] Gate: `npm test` passa
- [x] Test count: ≥4 (get defaults, update ok, reject negative, reject non-int dueAlertDays)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(settings): implement SettingsService`
**Status**: Done (`ce972bc`)

---

### T4: Alert helpers (domain)

**What**: Pure functions to build month alerts (simples + fatura) with warning/critical rules from decisão #4.
**Where**: `electron/main/domain/alerts.ts`, `electron/main/domain/alerts.spec.ts`
**Depends on**: T2
**Reuses**: Datas ISO / UTC noon como `invoice-cycle`
**Requirement**: ALT-01, ALT-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `0 < daysUntil ≤ dueAlertDays` → warning; `daysUntil ≤ 0` e não pago → critical
- [x] Itens pagos omitidos
- [x] Gate: `npm test` passa
- [x] Test count: ≥5 (warning, critical today, overdue, paid skip, threshold change)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(domain): add month alert helpers`
**Status**: Done (`4c862fb`)

---

### T5: AccountService — ledger de fatura

**What**: Add `applyInvoicePayment` / `reverseInvoicePayment` using `invoiceId`; reject insufficient balance without side effects.
**Where**: `electron/main/services/account.service.ts`, `electron/main/services/account.service.spec.ts`
**Depends on**: T1, T2
**Reuses**: `applyExpensePayment` / `reverseExpensePayment` pattern
**Requirement**: INV-02, INV-03, INV-04

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Pay debita saldo + ledger `out` com `invoiceId`
- [x] Insufficient balance throws; balance/ledger unchanged
- [x] Reverse credita e remove ledger; idempotente se já revertido (ou no-op seguro)
- [x] Gate: `npm test` passa
- [x] Test count: ≥4 (pay ok, insufficient, reverse, reverse missing no-op)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(accounts): add invoice ledger payment helpers`
**Status**: Done (`1c9fd31`)

---

### T6: CardService — statement / payInvoice / unpayInvoice

**What**: Implement extrato do ciclo e pagar/estornar fatura em transação (upsert `card_invoices`, ledger via AccountService).
**Where**: `electron/main/services/card.service.ts`, `electron/main/services/card.service.spec.ts`
**Depends on**: T5
**Reuses**: `InvoiceCycle`, AccountService invoice helpers
**Requirement**: INV-01, INV-02, INV-03, INV-04, INV-05

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `getStatement` lista despesas do ciclo + dueDate + status
- [x] `payInvoice` ok: paid + 1 ledger; rejeita já paga / total 0 / saldo insuficiente / soft-deleted
- [x] `unpayInvoice` estorna; no-op se não paga
- [x] Bordas janela #1 cobertas (ou reusam invoice-cycle + 1 caso integração serviço)
- [x] Gate: `npm test` passa
- [x] Test count: ≥8 (statement, pay, insufficient, already paid, empty, unpay, unpay noop, soft-deleted)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(cards): add statement payInvoice and unpayInvoice`
**Status**: Done (`c73a269`)

---

### T7: MonthSummaryService

**What**: Aggregate month view: materialize recurring, all active card groups, simples, totals, settings, remainingToSpend, alerts.
**Where**: `electron/main/services/month-summary.service.ts`, `electron/main/services/month-summary.service.spec.ts`
**Depends on**: T3, T4, T6
**Reuses**: `ExpenseService.materializeRecurring`, InvoiceCycle, alerts, SettingsService
**Requirement**: SUM-01, SUM-02, SUM-03, SUM-04, SUM-05, SET-02, ALT-01, ALT-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Materializa recorrentes no `yearMonth`
- [x] Todos cartões ativos em `cardGroups` (total 0 ok)
- [x] Fórmulas totalPaid/Pending/Expenses corretas (card via fatura)
- [x] `remainingToSpend = limit - totalExpenses` (pode ser negativo)
- [x] Alertas presentes conforme helpers
- [x] `yearMonth` inválido rejeitado
- [x] Gate: `npm test` passa
- [x] Test count: ≥7 (materialize, empty cards, totals, remaining negative, alerts, invalid ym, card vs calendar attribution)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(month): implement MonthSummaryService`
**Status**: Done (`7dc17ba`)

---

### T8: DashboardService

**What**: `lastSixMonths` (anchor = civil month of asOf) and `categoriesByMonth` with same attribution as month summary.
**Where**: `electron/main/services/dashboard.service.ts`, `electron/main/services/dashboard.service.spec.ts`
**Depends on**: T6
**Reuses**: InvoiceCycle attribution helper (idealmente compartilhado com MonthSummary)
**Requirement**: DASH-01, DASH-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Exatamente 6 pontos; fim = mês civil de `asOf`; zeros incluídos
- [x] Totais include simple + card (atribuição #1)
- [x] Categorias total > 0, ordenadas desc; nome soft-deleted resolvido
- [x] Gate: `npm test` passa
- [x] Test count: ≥5 (six points, zero month, simple+card sum, categories order, soft-deleted name)

**Tests**: unit
**Gate**: quick
**Commit**: `feat(dashboard): implement DashboardService aggregations`
**Status**: Done (`86ad434`)

---

### T9: IPC routers + preload + register

**What**: Register handlers for settings/monthSummary/dashboard and extend cards IPC; wire preload `window.syscongApi`; update `register.ts` deps.
**Where**: `electron/main/ipc/settings.ts`, `month-summary.ts`, `dashboard.ts`, `cards.ts` (extend), `register.ts`, `electron/preload/index.ts`, `electron/main/index.ts` (wire services)
**Depends on**: T3, T7, T8
**Reuses**: Auth gate pattern; `ok`/`fail` envelope
**Requirement**: IPC-02, AUTH (gate existente)

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Todos canais TASK-02 invocáveis via preload tipado
- [x] Sem sessão → `AUTH_REQUIRED` em mutações/leituras autenticadas
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(ipc): wire settings monthSummary dashboard and invoice channels`
**Status**: Done (`b421df8`)

---

### T10: Angular API facades

**What**: Create/extend Angular injectable APIs for settings, monthSummary, dashboard, cards (statement/pay/unpay).
**Where**: `src/app/core/api/settings.api.ts`, `month-summary.api.ts`, `dashboard.api.ts`, `cards.api.ts` (extend), `src/types/syscong-api.d.ts`
**Depends on**: T9
**Reuses**: Padrão `CardsApi` / `ExpensesApi`
**Requirement**: IPC-02

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Facades cobrem todos métodos do design
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(api): add Angular facades for TASK-02 IPC`
**Status**: Done (`f8595c8`)

---

### T11: Shell nav + landing Mês + rotas

**What**: Add Mês/Dashboards to shell nav; default authenticated redirect to `/month`; register child routes stubs or pages wired in later tasks.
**Where**: `src/app/layout/shell-layout.component.ts`, `src/app/app.routes.ts`
**Depends on**: T10
**Reuses**: AuthGuard, shell existente
**Requirement**: NAV-02, NAV-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Menu: Categorias | Contas | Cartões | Despesas | Mês | Dashboards
- [x] Pós-login / `''` redirect → `/month`
- [x] Rotas `/month`, `/month/cards/:cardId`, `/dashboards` registradas (podem apontar para components das T12–T14)
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(nav): add month dashboards routes and landing`
**Status**: Done (`b8ca8ee`)

---

### T12: Tela do mês (UI)

**What**: Month page per context — indicators top (inline settings incl. dueAlertDays), card groups then simples, alert badges + discreet summary (omit if empty), prev/next yearMonth, markPaid on simples, navigate to statement on card click; empty simples message.
**Where**: `src/app/features/month/`
**Depends on**: T11
**Reuses**: MonthSummaryApi, SettingsApi, ExpensesApi.markPaid; context layout
**Requirement**: SUM-05, SET-01, SET-02, ALT-01, ALT-02, PAY-05, INV-05

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Layout e empty states do context
- [x] Inline settings salvam no blur/Enter
- [x] Toggle paga só em simples; refresh após sucesso
- [x] Clique cartão navega para extrato
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(month): add month detail page UI`
**Status**: Done (`c2a0371`)

---

### T13: Página extrato + pagar/estornar

**What**: Card statement page — list cycle expenses, account select + Pagar (no confirm), Estornar if paid (no confirm), inline errors.
**Where**: `src/app/features/month/card-statement/`
**Depends on**: T12
**Reuses**: CardsApi, AccountsApi.list; context fluxo fatura
**Requirement**: INV-01, INV-02, INV-03, INV-04, INV-05

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Extrato mostra ciclo/total/status/dueDate
- [x] Sem toggle paga por item de cartão
- [x] Pagar/estornar sem confirmação extra; erros inline
- [x] Volta ao mês
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(month): add card invoice statement page`
**Status**: Done (`14ee945`)

---

### T14: Dashboards UI + SVG bars

**What**: Dashboards page — vertical SVG bar chart for last 6 months; category list with prev/next; empty message when no expenses.
**Where**: `src/app/features/dashboards/`
**Depends on**: T11
**Reuses**: DashboardApi; context área 4
**Requirement**: DASH-01, DASH-02, DASH-03

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] Barras 6 meses com rótulo `YYYY-MM`
- [x] Lista categorias nome+valor; prev/next; empty text
- [x] `npm run build` passa

**Tests**: none
**Gate**: build
**Commit**: `feat(dashboards): add comparative dashboards UI`
**Status**: Done (`afdabf1`)

---

### T15: Empacotamento macOS (electron-builder)

**What**: Add electron-builder config + `dist:mac` script; document smoke offline; Windows target optional.
**Where**: `package.json`, `electron-builder` config (campo `build` ou `electron-builder.yml`), `README.md` (seção release se já existir — só ajustar se necessário)
**Depends on**: T9
**Reuses**: `npm run build` pré-passo; TDD #5
**Requirement**: REL-01

**Tools**:

- MCP: NONE
- Skill: `tlc-spec-driven`

**Done when**:

- [x] `npm run dist:mac` (ou equivalente documentado) gera artefato macOS
- [x] Config Windows opcional não bloqueia
- [x] README/scripts descrevem smoke offline
- [x] `npm run build` ainda passa

**Tests**: none
**Gate**: build
**Commit**: `chore(release): add electron-builder macOS packaging`
**Status**: Done (`20e32d3`)

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5

Phase 1:  T1 ──→ T2
Phase 2:  T3 ──→ T4 ──→ T5
Phase 3:  T6 ──→ T7 ──→ T8
Phase 4:  T9 ──→ T10
Phase 5:  T11 ──→ T12 ──→ T13 ──→ T14 ──→ T15
                └──→ (T14 também depende só de T11; ordem: T12→T13, T14 após T11)
```

Nota de ordem na Phase 5: T14 depende de T11 (não de T13). Execução sequencial prescrita: T11 → T12 → T13 → T14 → T15. T15 depende de T9 (IPC wired); na prática após UI.

Execution is strictly sequential within the listed order.

**Batch packing (Execute):** ~15 tasks → ~2–3 workers (~7/batch):  
Batch 1: Phases 1–2 (T1–T5) · Batch 2: Phases 3–4 (T6–T10) · Batch 3: Phase 5 (T11–T15)

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Migration invoiceId | 1 schema concern + model map | ✅ Granular |
| T2: IPC contracts/DTOs | 1 shared contracts deliverable | ✅ Granular |
| T3: SettingsService | 1 service + tests | ✅ Granular |
| T4: Alert helpers | 1 domain module + tests | ✅ Granular |
| T5: Account invoice ledger | 1 service extension + tests | ✅ Granular |
| T6: Card statement/pay/unpay | 1 service extension + tests | ✅ Granular |
| T7: MonthSummaryService | 1 service + tests | ✅ Granular |
| T8: DashboardService | 1 service + tests | ✅ Granular |
| T9: IPC + preload wire | 1 wiring deliverable (cohesive) | ✅ OK cohesive |
| T10: Angular facades | 1 API layer | ✅ Granular |
| T11: Shell nav + routes | 1 nav/routing deliverable | ✅ Granular |
| T12: Month page UI | 1 feature page | ✅ OK cohesive |
| T13: Statement page | 1 feature page | ✅ Granular |
| T14: Dashboards UI | 1 feature page + SVG | ✅ OK cohesive |
| T15: electron-builder | 1 packaging deliverable | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | (start) | ✅ Match |
| T2 | T1 | T1 → T2 | ✅ Match |
| T3 | T2 | T2 → T3 | ✅ Match |
| T4 | T2 | T2 → T4 (via T3→T4 chain; T4 after T3 in phase) | ✅ Match* |
| T5 | T1, T2 | After T4 in phase; deps T1/T2 satisfied | ✅ Match |
| T6 | T5 | T5 → T6 | ✅ Match |
| T7 | T3, T4, T6 | After T6; T3/T4 prior | ✅ Match |
| T8 | T6 | T6 → T7 → T8 (T8 after T7; dep T6 ok) | ✅ Match |
| T9 | T3, T7, T8 | After T8 | ✅ Match |
| T10 | T9 | T9 → T10 | ✅ Match |
| T11 | T10 | T10 → T11 | ✅ Match |
| T12 | T11 | T11 → T12 | ✅ Match |
| T13 | T12 | T12 → T13 | ✅ Match |
| T14 | T11 | Sequenced after T13; dep only T11 | ✅ Match |
| T15 | T9 | After T14 in phase; dep T9 prior | ✅ Match |

\*T4 `Depends on: T2` only — phase order T3→T4 is sequencing, not a hard dependency (T4 does not need SettingsService). Acceptable.

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | Schema / models | none | none | ✅ OK |
| T2 | Shared contracts | none | none | ✅ OK |
| T3 | SettingsService | unit | unit | ✅ OK |
| T4 | Domain alerts | unit | unit | ✅ OK |
| T5 | AccountService | unit | unit | ✅ OK |
| T6 | CardService | unit | unit | ✅ OK |
| T7 | MonthSummaryService | unit | unit | ✅ OK |
| T8 | DashboardService | unit | unit | ✅ OK |
| T9 | IPC / preload | none | none | ✅ OK |
| T10 | Angular facades | none | none | ✅ OK |
| T11 | Angular routes/shell | none | none | ✅ OK |
| T12 | Angular UI | none | none | ✅ OK |
| T13 | Angular UI | none | none | ✅ OK |
| T14 | Angular UI | none | none | ✅ OK |
| T15 | Packaging config | none | none | ✅ OK |

---

## Requirement Traceability (tasks)

| Requirement ID | Tasks |
| -------------- | ----- |
| NAV-02, NAV-03 | T11 |
| SUM-01..05 | T7, T12 |
| SET-01, SET-02 | T3, T7, T12 |
| ALT-01, ALT-02 | T4, T7, T12 |
| INV-01..05 | T5, T6, T13 |
| PAY-05 | T12 |
| DASH-01..03 | T8, T14 |
| REL-01 | T15 |
| IPC-02 | T2, T9, T10 |
