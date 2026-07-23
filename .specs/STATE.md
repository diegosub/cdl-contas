# STATE

## Decisions

### AD-001
- **Decision**: Stack V1 = Angular renderer + Electron main + SQLite (`better-sqlite3`) com domínio e DB somente no main process; renderer acessa via IPC tipado (`contextBridge`).
- **Reason**: Offline desktop, segurança (sem `nodeIntegration`), alinhado ao TDD.
- **Trade-off**: Boilerplate de canais IPC vs. acesso direto ao DB no renderer.
- **Scope**: Todo o app syscong V1 (TASK-01 e TASK-02).
- **Date**: 2026-07-23
- **Status**: active

### AD-002
- **Decision**: BrowserWindow com `contextIsolation: true`, `nodeIntegration: false`; API exposta só via preload (`window.syscongApi`), nunca `ipcRenderer` cru nem SQL genérico.
- **Reason**: Superfície de ataque mínima; contratos estáveis por domínio.
- **Trade-off**: Cada operação nova exige canal/handler explícito.
- **Scope**: Camada Electron / Angular core API.
- **Date**: 2026-07-23
- **Status**: active

### AD-003
- **Decision**: Cadastros mestres (`categories`, `accounts`, `cards`) usam soft-delete (`deletedAt`); `expenses` usam hard delete (com estorno de ledger quando aplicável).
- **Reason**: Discussão TASK-01 (A3/C3 + agent em contas); preserva histórico financeiro.
- **Trade-off**: Sem restore/purge na V1; pickers devem filtrar `deletedAt`.
- **Scope**: Schema e services de cadastro; telas de listagem/pickers.
- **Date**: 2026-07-23
- **Status**: active

### AD-004
- **Decision**: Sessão V1 em memória no main; credenciais seed `admin`/`123`; mutações IPC exigem sessão autenticada (exceto `auth.login`).
- **Reason**: Requisito de produto V1; sem token/rede.
- **Trade-off**: Segurança fraca (dívida explícita); re-login a cada cold start.
- **Scope**: AuthService, SessionStore, IPC gate, AuthGuard.
- **Date**: 2026-07-23
- **Status**: active

### AD-005
- **Decision**: `account_ledger` ganha `invoiceId` nullable para vincular o lançamento único do pagamento de fatura; `unpayInvoice` estorna pelo `invoiceId` (espelha o padrão `expenseId` das simples).
- **Reason**: Estorno determinístico sem match frágil por description; necessário para TASK-02 `payInvoice`/`unpayInvoice`.
- **Trade-off**: Migration incremental no schema existente.
- **Scope**: Schema ledger, AccountService, CardService fatura.
- **Date**: 2026-07-23
- **Status**: active

## Handoff

- **Feature**: task-02-visualizacao-dashboards (`.specs/features/task-02-visualizacao-dashboards/`)
- **Phase / Task**: Execute complete — Validate PASS
- **Completed**: Specify + Discuss + Design (A) + Tasks + Execute T1–T15 + Verifier PASS (fix iteration 1)
- **In-progress**: none
- **Next step**: Interactive UAT / smoke offline do `.dmg` se desejado; push remoto opcional
- **Blockers**: none
- **Batch 1 commits**: T1 `0d39611`, T2 `2a5be3e`, T3 `ce972bc`, T4 `4c862fb`, T5 `1c9fd31`
- **Batch 2 commits**: T6 `c73a269`, T7 `7dc17ba`, T8 `86ad434`, T9 `b421df8`, T10 `f8595c8`
- **Batch 3 commits**: T11 `b8ca8ee`, T12 `c2a0371`, T13 `14ee945`, T14 `afdabf1`, T15 `20e32d3`
- **Fix commit**: `a35d624` (verification gaps)
- **Validation**: PASS — `.specs/features/task-02-visualizacao-dashboards/validation.md`
- **Prior feature**: task-01-input — Validate PASS (`b6f8002`)
- **Branch**: `main` (local; not pushed)
