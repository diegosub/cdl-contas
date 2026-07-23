# TASK-01 Input Design

**Spec**: `.specs/features/task-01-input/spec.md`  
**Context**: `.specs/features/task-01-input/context.md`  
**Approach**: A — Main-owned domain + IPC tipado (confirmado)  
**Status**: Approved

---

## Architecture Overview

Aplicação desktop **offline** em três camadas: Angular (renderer) fala apenas com uma API tipada exposta via `contextBridge`; o **Electron main** autentica sessão, valida, executa regras de domínio e persiste em **SQLite** (`better-sqlite3`) sob `app.getPath('userData')`.

```mermaid
graph TB
    subgraph Renderer["Angular Renderer"]
        UI["Telas: Login / Shell / CRUDs"]
        Facades["IPC Facades Angular"]
        Guard["AuthGuard"]
    end

    subgraph Bridge["Preload"]
        API["window.syscongApi<br/>contextBridge"]
    end

    subgraph Main["Electron Main"]
        IPC["IPC Routers<br/>auth|categories|accounts|cards|expenses"]
        Auth["AuthService"]
        Cat["CategoryService"]
        Acc["AccountService"]
        Card["CardService"]
        Exp["ExpenseService"]
        Inv["InvoiceCycle<br/>(pure helper #1)"]
        GW["DatabaseGateway"]
        Sess["SessionStore<br/>(memória)"]
    end

    DB[("SQLite userData")]

    UI --> Facades
    Guard --> Facades
    Facades -->|invoke| API
    API --> IPC
    IPC --> Auth
    IPC --> Cat
    IPC --> Acc
    IPC --> Card
    IPC --> Exp
    Auth --> Sess
    Auth --> GW
    Cat --> GW
    Acc --> GW
    Card --> GW
    Exp --> GW
    Exp --> Acc
    Exp --> Card
    Exp --> Inv
    Card --> Inv
    GW --> DB
```

**Fluxo típico (ex.: markPaid):** UI → `expensesApi.markPaid` → IPC handler (exige sessão) → `ExpenseService.markPaid` em transação → ledger + saldo → retorno tipado / erro de domínio.

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| — | — | Greenfield: nenhum código de app ainda |
| TDD contratos / regras #1–#3 | `docs/TDD-syscong.md` | Fonte canônica de schema, IPC e domínio |
| Spec + context | `.specs/features/task-01-input/` | ACs e soft-delete travados |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| Electron `userData` | Path do arquivo `.sqlite` + migrations no boot |
| Angular Router | Guard de auth + children do shell |
| Native module | `better-sqlite3` só no main; `@electron/rebuild` no `postinstall` |

---

## Components

### Electron Bootstrap

- **Purpose**: Ciclo de vida da app, BrowserWindow seguro, abrir DB/migrations.
- **Location**: `electron/main/index.ts`
- **Interfaces**:
  - `createWindow(): void` — `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` (preload com bridge)
  - `bootDatabase(): void` — abre SQLite, aplica migrations, seed admin
- **Dependencies**: `DatabaseGateway`, registro de IPC routers
- **Reuses**: — 

### Preload Bridge

- **Purpose**: Expor API estreita e tipada ao renderer (sem `ipcRenderer` cru).
- **Location**: `electron/preload/index.ts` + `shared/ipc/api.ts` (tipos)
- **Interfaces**:
  - `window.syscongApi.auth.login/logout`
  - `window.syscongApi.categories.*`
  - `window.syscongApi.accounts.*` (+ `getLedger`)
  - `window.syscongApi.cards.*` (sem payInvoice)
  - `window.syscongApi.expenses.*` (+ `markPaid`)
- **Dependencies**: `contextBridge`, `ipcRenderer.invoke`
- **Reuses**: contratos em `shared/`

### IPC Router + Auth Gate

- **Purpose**: Despachar invokes; rejeitar mutações sem sessão (exceto `auth.login`).
- **Location**: `electron/main/ipc/*.ts`
- **Interfaces**:
  - `registerIpcHandlers(deps): void`
  - Result envelope: `{ ok: true, data } | { ok: false, error: { code, message } }`
- **Dependencies**: `SessionStore`, domain services
- **Reuses**: —

### SessionStore

- **Purpose**: Sessão V1 em memória do processo main.
- **Location**: `electron/main/session/session-store.ts`
- **Interfaces**:
  - `login(userId: string): void`
  - `logout(): void`
  - `isAuthenticated(): boolean`
- **Dependencies**: —
- **Reuses**: —

### DatabaseGateway

- **Purpose**: Único acesso SQLite; migrations versionadas; transações.
- **Location**: `electron/main/db/database-gateway.ts`, `electron/main/db/migrations/*.ts`
- **Interfaces**:
  - `open(userDataPath: string): void`
  - `migrate(): void` — `PRAGMA user_version`
  - `transaction<T>(fn: () => T): T`
  - helpers prepared statements / query
- **Dependencies**: `better-sqlite3` (WAL mode)
- **Reuses**: —

### AuthService

- **Purpose**: Validar seed V1 `admin`/`123` e controlar sessão.
- **Location**: `electron/main/services/auth.service.ts`
- **Interfaces**:
  - `login({ username, password }): { ok: boolean }`
  - `logout(): { ok: true }`
- **Dependencies**: `DatabaseGateway`, `SessionStore`
- **Reuses**: —

### CategoryService

- **Purpose**: CRUD categorias com soft-delete.
- **Location**: `electron/main/services/category.service.ts`
- **Interfaces**:
  - `list(): Category[]` — `deletedAt IS NULL`
  - `create(input): Category`
  - `update(id, input): Category`
  - `delete(id): void` — set `deletedAt`
  - `getById(id, { includeDeleted?: boolean }): Category | null` — resolução histórica
- **Dependencies**: `DatabaseGateway`
- **Reuses**: —

### AccountService

- **Purpose**: CRUD contas, saldo, ledger, soft-delete.
- **Location**: `electron/main/services/account.service.ts`
- **Interfaces**:
  - `list(): Account[]`
  - `create({ name, balance }): Account` — se `balance ≠ 0`, ledger `in` abertura
  - `update(id, { name }): Account`
  - `delete(id): void` — soft-delete
  - `getLedger(accountId): LedgerEntry[]`
  - `applyExpensePayment(...)` / `reverseExpensePayment(...)` — usados por ExpenseService (transação do caller)
- **Dependencies**: `DatabaseGateway`
- **Reuses**: —

### CardService

- **Purpose**: CRUD cartões, soft-delete, recalcular `spentAmount`.
- **Location**: `electron/main/services/card.service.ts`
- **Interfaces**:
  - `list/create/update/delete` (soft-delete)
  - `recalculateSpentAmount(cardId): number` — ciclo atual via `InvoiceCycle`
- **Dependencies**: `DatabaseGateway`, `InvoiceCycle`
- **Reuses**: —

### InvoiceCycle (pure helper)

- **Purpose**: Regra TDD #1 — período de compras e competência da fatura (usado para `spentAmount`; UI de fatura é TASK-02).
- **Location**: `electron/main/domain/invoice-cycle.ts` (puro, testável sem DB)
- **Interfaces**:
  - `purchaseWindow(yearMonth, closingDay): { start: Date; end: Date }`
  - `currentOpenCycle(today, closingDay): { yearMonth; start; end }`
  - `clampDay(year, month, day): number`
- **Dependencies**: —
- **Reuses**: — 

### ExpenseService

- **Purpose**: CRUD despesas, markPaid (#3), materialização recorrente (#2).
- **Location**: `electron/main/services/expense.service.ts`
- **Interfaces**:
  - `list(filter?: { yearMonth?: string }): Expense[]` — com `yearMonth`: materializa + filtra
  - `create(input): Expense` — valida type/cardId/accountId; se simple+paid aplica ledger
  - `update(id, input): Expense` — se simple paga e muda amount/accountId: estorna e relança
  - `delete(id): void` — hard delete; se simple paga, estorna antes
  - `markPaid({ id, paid }): Expense` — só simple; card → erro `EXPENSE_CARD_MARK_PAID_FORBIDDEN`
  - `materializeRecurring(yearMonth): void` — idempotente (`parentExpenseId` + mês da `date`)
- **Dependencies**: `DatabaseGateway`, `AccountService`, `CardService`, `InvoiceCycle`
- **Reuses**: —

### Angular App Shell

- **Purpose**: Login, guard, shell com nav PT-BR, rotas de cadastro.
- **Location**: `src/app/`
- **Interfaces / rotas**:
  - `/login`
  - `/` (shell, guard) → redirect `/categories`
  - `/categories`, `/accounts`, `/cards`, `/expenses`
- **Dependencies**: facades IPC (`src/app/core/api/`)
- **Reuses**: —

### Feature UIs

| Feature | Location | Notas |
| ------- | -------- | ----- |
| Login | `src/app/features/auth/` | Credenciais; erro claro |
| Categorias | `src/app/features/categories/` | Lista + form; soft-delete |
| Contas | `src/app/features/accounts/` | Lista, saldo, extrato básico |
| Cartões | `src/app/features/cards/` | Limite, due/closing, spentAmount |
| Despesas | `src/app/features/expenses/` | Tipo simple/card; toggle Paga? só simple; filtro `yearMonth` opcional |

---

## Data Models

IDs: UUID string. Datas: ISO `YYYY-MM-DD`. `yearMonth`: `YYYY-MM`. Valores: number (centavos opcional no Design Tasks — **V1 usa number decimal** com validação `> 0`).

### Category

```typescript
interface Category {
  id: string
  name: string
  color: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
```

### Account / LedgerEntry

```typescript
interface Account {
  id: string
  name: string
  balance: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

interface LedgerEntry {
  id: string
  accountId: string
  expenseId: string | null
  description: string
  amount: number
  entryDate: string
  direction: 'in' | 'out'
}
```

### Card

```typescript
interface Card {
  id: string
  name: string
  invoiceLimit: number
  dueDay: number       // 1–31
  closingDay: number   // 1–31
  spentAmount: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}
```

### Expense

```typescript
interface Expense {
  id: string
  date: string
  categoryId: string
  description: string
  amount: number
  recurring: boolean
  paid: boolean          // relevante só se type === 'simple'
  type: 'simple' | 'card'
  cardId: string | null
  accountId: string | null
  recurrenceRule: string | null
  parentExpenseId: string | null
  createdAt: string
  updatedAt: string
}
```

**Relationships**: Expense → Category (obrigatório); Expense → Card se `type=card`; Expense → Account opcional se `type=simple`; LedgerEntry → Account; LedgerEntry → Expense opcional (abertura sem expense).

### Schema extras (TASK-01 cria, UI depois)

- `card_invoices` — tabela migrada; sem IPC de pagamento nesta feature
- `settings` — seed defaults (`dueAlertDays=3`, `spendingLimit`, `income`); sem UI
- `users` — seed `admin` / `123` (texto claro V1 — dívida documentada)

**Índices:** conforme TDD (`expenses(date|cardId|categoryId|type|paid)`, `account_ledger(accountId, entryDate)`, unique soft-delete queries via `deletedAt`).

**Idempotência recorrência:** unique parcial lógica — antes de insert, `EXISTS` ocorrência com `parentExpenseId = template.id` e `strftime('%Y-%m', date) = yearMonth`.

---

## Error Handling Strategy

| Error Scenario | Handling | User Impact |
| -------------- | -------- | ----------- |
| Login inválido | `{ ok: false, error: { code: 'AUTH_INVALID', message } }` | Mensagem na tela de login |
| Sem sessão em mutação | `AUTH_REQUIRED` | Redirect login / toast |
| Validação (amount ≤ 0, dias inválidos, FK) | `VALIDATION_*` + mensagem específica | Form/toast com detalhe |
| `markPaid` em card | `EXPENSE_CARD_MARK_PAID_FORBIDDEN` | Erro claro; sem toggle na UI |
| Migration falha | Log + dialog; app não segue boot inconsistente | Usuário vê falha de abertura |
| Falha mid-transaction (ledger/saldo) | Rollback SQLite | Mensagem de falha; estado anterior preservado |
| Soft-delete | Sucesso silencioso (some da lista) | Item desaparece do cadastro |

Envelope IPC uniforme; Angular facades lançam/`signal` erro tipado a partir de `ok: false`.

---

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| ------- | -------- | ------ | ---------- |
| Credenciais fixas em claro | seed `users` | Acesso local trivial | Dívida V1 documentada; sessão só memória; sem rede |
| `better-sqlite3` native rebuild | Electron ABI | App não sobe / module mismatch | `postinstall: electron-rebuild`; `asarUnpack` quando empacotar |
| Recorrência duplicada | `ExpenseService.materializeRecurring` | Despesas duplicadas no mês | Check idempotente + testes unitários |
| `spentAmount` vs ciclo #1 | `InvoiceCycle` + CardService | Número errado no cadastro | Helper puro + testes de borda (31, Fev, D≤C) |
| Soft-delete sem restore | cadastros mestres | Exclusão “permanente” na UI | Aceito V1; purge/restore deferred |
| Greenfield sem padrões de código | repo | Drift de estrutura | Este design como convenção; ADs no STATE |
| Test coverage domínio | markPaid / recorrência | Regressões caras | Suite Node obrigatória nos serviços (temp DB) |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Arquitetura | Main-owned domain + IPC tipado (A) | Confirmado; alinhado TDD; renderer sem Node |
| SQLite driver | `better-sqlite3` no main | Sync + transações simples; padrão Electron |
| IPC surface | API por domínio via preload (não SQL genérico) | Segurança + contratos estáveis |
| IDs | UUID v4 | Portátil; sem serial aparente |
| Soft-delete | `deletedAt` em categories/accounts/cards | Context A3/C3/B |
| Session | Memória no main | TDD; re-login a cada cold start |
| Angular | Standalone components + functional guard | Stack moderna; menos NgModule |
| UI language | PT-BR | Context |
| Money | `REAL`/number (não centavos integer nesta V1) | Simplicidade; validar `> 0` |
| Test runner (main/domain) | Vitest (Node) + SQLite temp | Rápido; sem Electron UI nos testes críticos |
| Empacotamento | Config mínima Electron para dev; release macOS = TASK-02 | Escopo TASK-01 |

**Project-level →** registrados em `.specs/STATE.md` como AD-001…AD-004.

---

## Proposed Repo Layout

```
syscong/
├── electron/
│   ├── main/
│   │   ├── index.ts
│   │   ├── ipc/
│   │   ├── services/
│   │   ├── domain/
│   │   ├── db/
│   │   └── session/
│   └── preload/
│       └── index.ts
├── shared/
│   ├── models.ts
│   └── ipc/
├── src/                    # Angular
│   └── app/
│       ├── core/
│       └── features/
├── docs/
└── .specs/
```

---

## Requirement → Design Mapping

| Req IDs | Component(s) |
| ------- | -------------- |
| BOOT-01, BOOT-02 | DatabaseGateway, migrations, Electron Bootstrap |
| AUTH-01..04 | AuthService, SessionStore, IPC gate, AuthGuard |
| CAT-01, CAT-02 | CategoryService + UI |
| ACC-01..04 | AccountService + UI |
| CARD-01..03 | CardService, InvoiceCycle + UI |
| EXP-01..03, PAY-01..04, REC-01..03 | ExpenseService + UI |
| NAV-01 | Angular Shell |
| IPC-01 | Preload + IPC routers |
