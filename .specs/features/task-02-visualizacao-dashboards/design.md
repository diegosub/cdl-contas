# TASK-02 Visualização e Dashboards Design

**Spec**: `.specs/features/task-02-visualizacao-dashboards/spec.md`  
**Context**: `.specs/features/task-02-visualizacao-dashboards/context.md`  
**Approach**: A — Serviços por domínio + IPC espelhando o TDD (confirmado)  
**Status**: Approved

---

## Architecture Overview

Mantém a arquitetura V1 (AD-001/002): domínio e SQLite só no **main**; renderer Angular consome IPC tipado. A TASK-02 **estende** a superfície existente com services de agregação/settings/dashboard e métodos de fatura no `CardService`, sem mover regras para o renderer.

```mermaid
graph TB
    subgraph Renderer["Angular Renderer"]
        Shell["Shell: Mês | Dashboards | cadastros"]
        MonthUI["MonthPage + Indicators"]
        StmtUI["CardStatementPage"]
        DashUI["DashboardsPage + SvgBars"]
        Facades["IPC Facades"]
    end

    subgraph Bridge["Preload"]
        API["window.syscongApi"]
    end

    subgraph Main["Electron Main"]
        IPC["IPC: settings | monthSummary | cards+ | dashboard"]
        Set["SettingsService"]
        Sum["MonthSummaryService"]
        Dash["DashboardService"]
        Card["CardService<br/>+getStatement/pay/unpay"]
        Acc["AccountService<br/>+invoice ledger"]
        Exp["ExpenseService"]
        Inv["InvoiceCycle"]
        Alerts["alert helpers"]
        GW["DatabaseGateway"]
    end

    DB[("SQLite")]

    Shell --> MonthUI
    Shell --> DashUI
    MonthUI --> StmtUI
    MonthUI --> Facades
    StmtUI --> Facades
    DashUI --> Facades
    Facades --> API --> IPC
    IPC --> Set
    IPC --> Sum
    IPC --> Dash
    IPC --> Card
    Sum --> Exp
    Sum --> Card
    Sum --> Set
    Sum --> Inv
    Sum --> Alerts
    Dash --> Inv
    Dash --> Exp
    Card --> Acc
    Card --> Inv
    Card --> GW
    Set --> GW
    Sum --> GW
    Dash --> GW
    Acc --> GW
    Exp --> GW
    GW --> DB
```

**Fluxo pagar fatura:** Extrato UI → `cards.payInvoice` → `CardService` (transação) → upsert `card_invoices` + `AccountService.applyInvoicePayment` (ledger `out` com `invoiceId` + débito) → rejeita se saldo insuficiente.

**Fluxo resumo do mês:** `monthSummary.get` → materializa recorrentes → agrega cardGroups/simples/totais/alertas + settings → UI indicadores no topo + listas.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| InvoiceCycle | `electron/main/domain/invoice-cycle.ts` | `purchaseWindow`, `invoiceDueDate`, `clampDay` para grupos/extrato/alertas |
| ExpenseService.materializeRecurring | `expense.service.ts` | Chamado por `MonthSummaryService.get` |
| ExpenseService.markPaid | `expense.service.ts` | Reusado pela UI do mês (toggle simples) |
| AccountService ledger helpers | `account.service.ts` | Estender com pay/unpay de fatura (`invoiceId`) |
| CardService + spentAmount | `card.service.ts` | Estender com statement/pay/unpay; recalc spent após pay se ciclo atual |
| IPC pattern | `electron/main/ipc/*.ts` | Novos routers `settings`, `month-summary`, `dashboard`; estender `cards` |
| Angular facades | `src/app/core/api/` | Novos `settings.api`, `month-summary.api`, `dashboard.api`; estender `cards.api` |
| Shell + AuthGuard | `shell-layout`, `auth.guard` | Nav + rotas; redirect default → `/month` |
| Envelope `ok`/`fail` | `shared/ipc/result.ts` | Mesmo contrato de erro |
| Schema `card_invoices` / `settings` | migration v1 | Já existem; seed defaults prontos |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| SQLite migrations | Nova migration: `account_ledger.invoiceId` nullable + índice |
| electron-builder | Scripts `dist` / `dist:mac`; artefato `.dmg`/zip; Windows opcional |
| Angular Router | `/month`, `/month/cards/:cardId`, `/dashboards`; landing `/month` |

---

## Components

### SettingsService

- **Purpose**: Ler/atualizar indicadores `spendingLimit`, `income`, `dueAlertDays`.
- **Location**: `electron/main/services/settings.service.ts`
- **Interfaces**:
  - `get(): Settings` — lê key/value; defaults se ausente
  - `update(partial: { spendingLimit?; income?; dueAlertDays? }): Settings` — valida ≥ 0 / inteiro; upsert keys
- **Dependencies**: `DatabaseGateway`
- **Reuses**: tabela `settings` seedada na TASK-01

### MonthSummaryService

- **Purpose**: Agregar visão do mês (materialização + grupos + totais + alertas).
- **Location**: `electron/main/services/month-summary.service.ts`
- **Interfaces**:
  - `get(yearMonth: string): MonthSummary`
    1. Valida `YYYY-MM`
    2. `expenses.materializeRecurring(yearMonth)`
    3. Monta `simpleExpenses` (calendário)
    4. Monta `cardGroups` para **todos** cartões ativos (janela #1; total 0 ok)
    5. Totais `totalPaid` / `totalPending` / `totalExpenses` (regra TDD)
    6. `settings` + `remainingToSpend`
    7. `alerts` (decisão #4) com severidade
- **Dependencies**: `ExpenseService`, `CardService` (ou queries via GW), `SettingsService`, `InvoiceCycle`, alert helpers
- **Reuses**: regra #1/#2 já testadas

### Alert helpers (pure)

- **Purpose**: Calcular `daysUntil` e severidade a partir de datas + `dueAlertDays` + paid flags.
- **Location**: `electron/main/domain/alerts.ts`
- **Interfaces**:
  - `buildMonthAlerts({ asOf, dueAlertDays, simples, cardGroups }): Alert[]`
- **Dependencies**: —
- **Reuses**: —

### DashboardService

- **Purpose**: Séries comparativas simple+card com mesma atribuição do mês.
- **Location**: `electron/main/services/dashboard.service.ts`
- **Interfaces**:
  - `lastSixMonths(asOf?: Date): { yearMonth: string; total: number }[]` — exatamente 6 pontos, fim = mês civil de `asOf` (default hoje); total 0 se vazio
  - `categoriesByMonth(yearMonth: string): { categoryId; name; total }[]` — total > 0, desc; resolve nome soft-deleted
- **Dependencies**: `DatabaseGateway`, `InvoiceCycle` (atribuir card expenses ao mês de fechamento)
- **Reuses**: mesma janela de compra que `MonthSummaryService`

### CardService (extensão)

- **Purpose**: Extrato e pagamento/estorno de fatura (decisão #3).
- **Location**: `electron/main/services/card.service.ts` (estender)
- **Interfaces** (novas):
  - `getStatement({ cardId, yearMonth }): CardStatement` — despesas do ciclo, total, paid, dueDate; rejeita soft-deleted
  - `payInvoice({ cardId, yearMonth, accountId }): CardInvoice` — transação; rejeita saldo < total, já paga, total 0, FKs inválidas; upsert invoice + ledger
  - `unpayInvoice({ cardId, yearMonth }): CardInvoice | void` — se não paga: no-op; senão paid=false + reverse ledger
- **Dependencies**: `AccountService` (invoice ledger), `InvoiceCycle`, `DatabaseGateway`
- **Reuses**: `purchaseWindow` / `invoiceDueDate`

### AccountService (extensão)

- **Purpose**: Ledger de fatura com vínculo `invoiceId`.
- **Location**: `electron/main/services/account.service.ts` (estender)
- **Interfaces** (novas):
  - `applyInvoicePayment({ accountId, invoiceId, amount, entryDate, description }): void` — caller owns tx; exige `balance >= amount`; debita + ledger `out`
  - `reverseInvoicePayment({ invoiceId }): void` — remove ledger `out` com esse `invoiceId` e credita conta
- **Dependencies**: `DatabaseGateway`
- **Reuses**: padrão de `applyExpensePayment` / `reverseExpensePayment`

### IPC routers + contracts

- **Purpose**: Expor canais tipados no preload.
- **Location**:
  - `shared/ipc/contracts.ts` — tipos + `IpcChannels`
  - `electron/preload/index.ts`
  - `electron/main/ipc/settings.ts`, `month-summary.ts`, `dashboard.ts`; estender `cards.ts`
  - `electron/main/ipc/register.ts` — wire deps
- **Interfaces** (`SyscongApi`):
  - `settings.get/update`
  - `monthSummary.get({ yearMonth })`
  - `cards.getStatement` / `payInvoice` / `unpayInvoice`
  - `dashboard.lastSixMonths` / `categoriesByMonth`
- **Dependencies**: Auth gate (igual TASK-01)
- **Reuses**: envelope `ok`/`fail`

### Angular feature UIs

| Feature | Location | Notas (context) |
| ------- | -------- | --------------- |
| Mês | `src/app/features/month/` | Indicadores topo (inline settings); cartões acima; simples abaixo; badges alerta + resumo discreto; prev/next `yearMonth`; markPaid em simples |
| Extrato cartão | `src/app/features/month/card-statement/` | Rota dedicada; select conta + Pagar (sem confirm); Estornar sem confirm; erros inline |
| Dashboards | `src/app/features/dashboards/` | SVG barras verticais 6 meses; lista categorias; prev/next no ranking |
| Shell | `shell-layout.component.ts` | Nav + Mês + Dashboards; redirect autenticado → `/month` |

### SvgBarChart (leve)

- **Purpose**: Barras verticais sem lib externa.
- **Location**: `src/app/features/dashboards/svg-bar-chart.component.ts`
- **Interfaces**: `@Input() points: { yearMonth; total }[]`
- **Dependencies**: —
- **Reuses**: —

### Release packaging

- **Purpose**: Artefato macOS offline.
- **Location**: `package.json` scripts + `electron-builder` config (arquivo dedicado ou campo `build`)
- **Interfaces**: `npm run dist:mac` → `.dmg` e/ou zip; Windows target opcional
- **Dependencies**: `electron-builder` devDependency; appId/productName
- **Reuses**: `npm run build` existente como pré-passo

---

## Data Models

### Settings

```typescript
interface Settings {
  spendingLimit: number  // >= 0
  income: number         // >= 0
  dueAlertDays: number   // integer >= 0, default 3
}
```

### MonthSummary / CardGroup / Alert

```typescript
interface MonthSummary {
  yearMonth: string
  totalExpenses: number
  totalPaid: number
  totalPending: number
  spendingLimit: number
  income: number
  remainingToSpend: number  // spendingLimit - totalExpenses (pode ser < 0)
  alerts: MonthAlert[]
  cardGroups: CardGroup[]
  simpleExpenses: SimpleExpenseRow[]
}

interface CardGroup {
  cardId: string
  cardName: string
  invoiceTotal: number
  expenseCount: number
  invoicePaid: boolean
  dueDate: string  // YYYY-MM-DD
  alertSeverity?: 'warning' | 'critical'  // para badge
}

interface SimpleExpenseRow {
  id: string
  description: string
  amount: number
  paid: boolean
  date: string
  alertSeverity?: 'warning' | 'critical'
}

interface MonthAlert {
  kind: 'simple' | 'invoice'
  expenseId?: string
  cardId?: string
  date: string
  daysUntil: number
  severity: 'warning' | 'critical'
  label: string
}
```

### CardStatement / CardInvoice

```typescript
interface CardStatement {
  cardId: string
  cardName: string
  yearMonth: string
  dueDate: string
  invoiceTotal: number
  invoicePaid: boolean
  expenses: Expense[]  // type=card no ciclo
  invoice: CardInvoice | null
}

interface CardInvoice {
  id: string
  cardId: string
  yearMonth: string
  total: number
  paid: boolean
  paidAt: string | null
  accountId: string | null
  createdAt: string
  updatedAt: string
}
```

### LedgerEntry (migration)

```typescript
interface LedgerEntry {
  id: string
  accountId: string
  expenseId: string | null
  invoiceId: string | null  // NOVO — vínculo fatura
  description: string
  amount: number
  entryDate: string
  direction: 'in' | 'out'
}
```

**Relationships**:
- `card_invoices` UNIQUE `(cardId, yearMonth)` → 0..1 ledger `out` via `invoiceId`
- Totais do mês: simples via `expenses.paid`; cartão via `card_invoices.paid` + `invoiceTotal`
- Dashboard atribui despesa card ao `yearMonth` da fatura cujo `purchaseWindow` contém `expense.date`

**Migration**: `PRAGMA user_version` +1 — `ALTER TABLE account_ledger ADD COLUMN invoiceId TEXT` + índice `account_ledger(invoiceId)`.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| `yearMonth` inválido | `VALIDATION_YEAR_MONTH` | Mensagem na UI |
| Settings inválidos (< 0 / dueAlertDays não inteiro) | `VALIDATION_SETTINGS` | Inline no indicador |
| Saldo insuficiente `payInvoice` | `INVOICE_INSUFFICIENT_BALANCE` | Inline no extrato; sem side effects |
| Fatura já paga | `INVOICE_ALREADY_PAID` | Inline |
| `invoiceTotal = 0` | `INVOICE_EMPTY` | Inline / botão desabilitado + mensagem se clicar |
| Conta/cartão soft-deleted ou inexistente | `VALIDATION_*` / not found | Erro claro |
| `unpayInvoice` não paga | No-op sucesso | UI permanece |
| Falha mid-transaction | Rollback SQLite | Estado anterior; mensagem genérica de falha |
| Sem sessão | `AUTH_REQUIRED` | Redirect login |

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| ------- | -------- | ------ | ---------- |
| Ledger de fatura sem vínculo estável | `account_ledger` só tem `expenseId` hoje | Estorno frágil (match por description) | Migration `invoiceId` + helpers dedicados (AD-005) |
| Atribuição dashboard ≠ tela do mês | Novo código de agregação | Totais inconsistentes | Helper compartilhado de “total do mês” (simple calendário + card por janela #1); testes cruzados |
| Alertas timezone / “hoje” | Datas ISO vs local | warning/critical no dia errado | Usar calendário UTC consistente com `invoice-cycle` (já UTC noon); documentar `asOf` nos testes |
| `MonthSummaryService` N+1 por cartão | Agregação por card | Lentidão local com muitos cards | Uma query de expenses card no range amplo + filtrar em memória por window; índice `expenses(cardId, date)` já existe parcialmente |
| electron-builder + better-sqlite3 | Native module packaging | App empacotado quebra SQLite | Rebuild/packaging notes; smoke offline no gate REL-01 |
| SVG chart sem a11y avançada | Dashboards | Leitura só visual | Rótulos `YYYY-MM` + lista/tabela opcional de valores no mesmo bloco se necessário |
| markPaid na tela do mês desatualiza lista | UI state | Totais stale | Após sucesso, re-chamar `monthSummary.get` |

---

## Tech Decisions (only non-obvious ones)

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Organização de serviços | Settings + MonthSummary + Dashboard separados; fatura no CardService | Approach A; espelha IPC TDD; testável |
| Vínculo ledger ↔ fatura | Coluna `invoiceId` nullable (AD-005) | Estorno determinístico; espelha `expenseId` |
| Gráfico 6 meses | SVG Angular standalone, sem Chart.js/etc. | Context: barras simples; zero dep |
| Empacotamento | `electron-builder` macOS (dmg/zip); win opcional | TDD #5 |
| “Hoje” / asOf | Default `new Date()` no main; testes injetam `asOf` | Determinismo em alertas e lastSixMonths |
| dueAlertDays na UI | Campo numérico no bloco de indicadores (junto limite/entrada) | Context agent discretion |

### Project-level decision to append

**AD-005**: `account_ledger.invoiceId` nullable para vincular pagamento de fatura; estorno por `invoiceId`.

---

## Traceability → Components

| Req ID | Primary component(s) |
| ------ | -------------------- |
| NAV-02, NAV-03 | Shell + routes |
| SUM-01..05 | MonthSummaryService + MonthPage |
| SET-01, SET-02 | SettingsService + indicators UI |
| ALT-01, ALT-02 | alerts.ts + MonthSummary |
| INV-01..05 | CardService + CardStatementPage + AccountService |
| PAY-05 | MonthPage + ExpenseService.markPaid |
| DASH-01..03 | DashboardService + DashboardsPage + SvgBarChart |
| REL-01 | electron-builder + smoke |
| IPC-02 | contracts + preload + routers |
