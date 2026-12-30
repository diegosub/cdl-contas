# STATE

## Decisions

### AD-001
- **Decision**: Stack V1 = Angular renderer + Electron main + SQLite (`better-sqlite3`) com domínio e DB somente no main process; renderer acessa via IPC tipado (`contextBridge`).
- **Reason**: Offline desktop, segurança (sem `nodeIntegration`), alinhado ao TDD.
- **Trade-off**: Boilerplate de canais IPC vs. acesso direto ao DB no renderer.
- **Scope**: Todo o app scong V1 (TASK-01 e TASK-02).
- **Date**: 2026-07-23
- **Status**: active

### AD-002
- **Decision**: BrowserWindow com `contextIsolation: true`, `nodeIntegration: false`; API exposta só via preload (`window.scongApi`), nunca `ipcRenderer` cru nem SQL genérico.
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

## Testing

> From `AGENTS.md`, `package.json`, `vitest.config.ts`, `electron/main/**/*.spec.ts`. Unit tests stay on Vitest (`npm test`). User on 2026-12-30: "vamos mudar o AGENTS.md para continuar fazendo os testes unitários, com o vitest, como já estava sendo feito."

| Code layer | Test type | Depth | Location | Command |
| --- | --- | --- | --- | --- |
| Domain / services (`electron/main/domain`, `electron/main/services`, `electron/main/backup`) | unit | 1:1 to spec criteria that the layer can observe; every listed edge case | `electron/main/**/*.spec.ts` | `npm test` |
| Shared rules imported by the renderer (`shared/*.ts`) | unit | 1:1 to the criteria the module owns | `electron/main/domain/*.spec.ts` importing `shared/` | `npx vitest run --reporter=verbose electron/main/domain/<file>.spec.ts` |
| IPC / preload | none | build gate only | — | `npm run build` |
| Angular UI / facades / guards | none | build gate; screen walk after the last slice | `src/app/**/*.ts` | `npm run build` |
| Schema / Electron bootstrap | none | build gate; exercised by service specs via temp DB | `electron/main/db` | `npm run build` |

## Handoff

- **Feature**: informe-comprovante-unimed (`.specs/features/informe-comprovante-unimed/`)
- **Phase / Task**: Execute T1–T12 implemented inline; Verifier not run; atomic commits deferred
- **Completed**: Specify, Discuss, Tasks, Execute implementation (T1–T12)
- **In-progress**: none
- **Next step**: Smoke test (`npm start` → login → Unimed + banner); optional Verifier; commit Unimed only after isolating from pre-existing dirty tree
- **Blockers**: Dirty working tree (task-03 backup + accounts removal + etc.) blocked atomic per-task commits without mixing unrelated files. Pre-existing `expense.service.spec` spentAmount failure on full `npm test`.
- **Uncommitted files**: Unimed feature files mixed with prior session work
- **Branch**: `main` (local; not pushed)
