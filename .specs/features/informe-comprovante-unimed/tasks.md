# Informe de Comprovante Unimed — Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Spec**: `.specs/features/informe-comprovante-unimed/spec.md`  
**Context**: `.specs/features/informe-comprovante-unimed/context.md`  
**Design**: skipped (user decision) — architectural decisions folded inline into the section below and into each task's `What`/`Where`/`Reuses`  
**Status**: Execute complete (T1–T12 implemented inline). Atomic commits deferred — working tree already had unrelated uncommitted work (backup, accounts, migrations 3–5). Domain: 12/12 tests. Electron tsc + `ng build` pass. `npm test` still has 1 pre-existing failure (`expense.service.spec` spentAmount vs ciclo aberto em 2026-09), unrelated to Unimed.

---

## Design Decisions Folded Into Tasks (Design phase was skipped)

- **Entity**: `UnimedReceiptReport` em `shared/models.ts`. Status canônico no código: `'pending' | 'informed' | 'not_informed'`. UI em pt-BR: Pendente / Informado / Não informado. Campos: `id`, `yearMonth` (`AAAA-MM`), `status`, `informedAt` (`string | null`, ISO), `createdAt`, `updatedAt`.
- **Tabela**: `unimed_receipt_reports` via migration **v6** (próxima depois da v5 `expenses_row_color`). `UNIQUE(yearMonth)`. `status CHECK IN ('pending','informed','not_informed')`.
- **Domínio**: `UnimedReceiptService` em `electron/main/services/` (mesmo padrão de `SettingsService` / `CategoryService`), **não** pasta nova. Relógio injetável: métodos aceitam `now: Date = new Date()` para testes da virada Jan→Fev. `yearMonth` corrente via `formatYearMonth` de `electron/main/domain/month-attribution.ts` (calendário local).
- **Ensure no login**: `ensure(now?)` **não** entra em `AuthService`. IPC autenticado `unimed.ensure`; o shell autenticado chama uma vez no `ngOnInit` (uma vez por sessão: shell só existe pós-login; sessão V1 não sobrevive a cold start). Login falho nunca cria o shell → UNI-05.
- **API de serviço**: `ensure(now?)` (cria mês corrente se faltar; reclassifica `pending` antigo → `not_informed`; devolve o registro do mês corrente); `list()` (todos, `yearMonth DESC`); `inform(id, now?)`; `undo(id, now?)`. `inform`/`undo` idempotentes: segunda chamada no mesmo estado é no-op (não altera `informedAt` já gravado).
- **Desfazer**: mês corrente `informed` → `pending` + `informedAt=null`; mês passado `informed` → `not_informed` + `informedAt=null`. Comparar `yearMonth` do registro com o mês de `now`.
- **IPC**: `electron/main/ipc/unimed.ts` + `requireAuth` igual a `settings.ts`. Canais: `unimed.ensure`, `unimed.list`, `unimed.inform`, `unimed.undo`. Mutações exigem sessão (AD-004).
- **Alerta ao vivo**: `UnimedReminderStore` (`providedIn: 'root'`) com signals (`current`, `history`, `currentPending`, `ensureError`). Shell chama `ensureAndLoad()`; a página chama `inform`/`undo` no store para pílula/banner sumirem na hora (UNI-12).
- **UI**: tela única `src/app/features/unimed/unimed-page.component.ts` (convenção 1 arquivo por página). Hero do mês atual + lista só de meses anteriores. Menu **Unimed** entre Cartões e Configurações; rota `/unimed` no grupo `authGuard`. Banner **não dispensável**. Pílula “Pendente” com pulso; `@media (prefers-reduced-motion: reduce)` desliga a animação.

---

## Test Coverage Matrix

> Generated from codebase, project guidelines, and spec — confirm before Execute. Guidelines found: none (`AGENTS.md` / lint-as-test / coverage thresholds / CONTRIBUTING ausentes) — strong defaults applied on domain logic; repo convention inferred from `electron/main/**/*.spec.ts` + `vitest.config.ts` (`include: ['electron/main/**/*.spec.ts']`). Nenhum `src/app/**/*.spec.ts` existe; nenhum `electron/main/ipc/*.spec.ts` existe.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | --------------------- | ----------------- | ----------- |
| Domain / business logic (`UnimedReceiptService`) | unit | All branches; 1:1 to spec ACs that live in the service (UNI-01…04, UNI-07…09, UNI-15…16) + listed edge cases (virada Jan→Fev, re-login informado, double-click, ensure retry) | `electron/main/services/unimed-receipt.service.spec.ts` | `npm test` |
| Schema / migration v6 | none | Build + exercised indirectly when service specs call `gateway.migrate()` | `electron/main/db/migrations/index.ts` | build gate only |
| Shared models / IPC contracts | none | Types only | `shared/models.ts`, `shared/ipc/contracts.ts` | build gate only |
| IPC handlers (`electron/main/ipc/unimed.ts`) | none | Thin Electron glue — repo convention: zero `ipc/*.spec.ts` | `electron/main/ipc/unimed.ts` | build gate only |
| App bootstrap (`index.ts`, `ipc/register.ts`) | none | Couples to Electron `app` | `electron/main/index.ts`, `electron/main/ipc/register.ts` | build gate only |
| Preload | none | Thin glue | `electron/preload/index.ts` | build gate only |
| Angular API / store / page / shell | none | No Angular test harness in this repo (pre-existing) | `src/app/**/*.ts` | build gate only (`npm run build:angular` via `npm run build`) |

## Gate Check Commands

> Generated from `package.json` — confirm before Execute. No `Full` row: this repo has no e2e/integration test layer.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `npm test` |
| Build | Glue/UI tasks and always the last task of the feature | `npm test && npm run build` |

---

## Execution Plan

Phases are ordered and run sequentially — each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Domain (schema + service)

```
T1 → T2 → T3
```

### Phase 2: Electron wiring (contracts, IPC, bootstrap, preload)

```
T4 → T5 → T6 → T7
```

### Phase 3: Angular (API, store, tela, rota, alerta global)

```
T8 → T9 → T10 → T11 → T12
```

---

## Task Breakdown

### T1: Modelo + migration `unimed_receipt_reports`

**What**: Adicionar o tipo `UnimedReceiptStatus` / `UnimedReceiptReport` em `shared/models.ts` e a migration **version 6** criando `unimed_receipt_reports` (`id TEXT PK`, `yearMonth TEXT NOT NULL UNIQUE`, `status TEXT NOT NULL CHECK (status IN ('pending','informed','not_informed'))`, `informedAt TEXT`, `createdAt TEXT NOT NULL`, `updatedAt TEXT NOT NULL`).
**Where**: `shared/models.ts`, `electron/main/db/migrations/index.ts`
**Depends on**: None
**Reuses**: Padrão das migrations v4/v5 (`ALTER`/`CREATE` em `up`); `CURRENT_SCHEMA_VERSION` já é derivado do array (passa a 6 automaticamente)
**Requirement**: UNI-01

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] Tipo exportado com os campos da spec (`informedAt: string | null`)
- [x] Migration 6 cria a tabela com UNIQUE em `yearMonth` e CHECK de status
- [x] `CURRENT_SCHEMA_VERSION === 6` após a inclusão
- [x] Gate check passa: `npm test && npm run build:electron` (schema sem spec próprio; electron tsc valida o tipo)
  - Nota: `npm test` tem 1 falha pré-existente em `expense.service.spec.ts` (spentAmount vs ciclo aberto em 2026-09); sem relação com Unimed. Specs do schema (`sqlite-file-validator`: CURRENT_SCHEMA_VERSION=6) passaram. `npm run build:electron` passou.

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): add receipt report model and sqlite migration`

---

### T2: `UnimedReceiptService.ensure` + `list`

**What**: Classe `UnimedReceiptService` com `ensure(now = new Date())` e `list()`. `ensure` é uma transação: (1) todo `pending` com `yearMonth` < mês de `now` vira `not_informed` (`informedAt` permanece null); (2) se não existe row do mês corrente, INSERT `pending` + `informedAt=null`; (3) se existe, **não** altera status/`informedAt`; (4) devolve o registro do mês corrente. `list()` devolve todos `ORDER BY yearMonth DESC`.
**Where**: `electron/main/services/unimed-receipt.service.ts`, `electron/main/services/unimed-receipt.service.spec.ts`
**Depends on**: T1
**Reuses**: `DatabaseGateway` + temp sqlite de `settings.service.spec.ts`; `formatYearMonth` em `electron/main/domain/month-attribution.ts`; `uuid`; `DomainError` só se precisar (ensure não lança em caminho feliz)
**Requirement**: UNI-01, UNI-02, UNI-03, UNI-04

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `ensure` num banco vazio no mês `2026-09` cria exatamente 1 row `pending` / `informedAt=null` (UNI-01)
- [x] segundo `ensure` no mesmo mês não duplica e não muda status/`informedAt` (UNI-02; retry)
- [x] `pending` de `2026-01` + `ensure(2026-02-01)` → janeiro `not_informed`, fevereiro `pending` novo (UNI-03 + edge virada)
- [x] janeiro `informed` (com `informedAt`) permanece intacto no `ensure` de fevereiro (UNI-04 + edge re-login informado)
- [x] janeiro já `not_informed` permanece intacto (UNI-04)
- [x] `list()` ordena DESC e não inventa meses
- [x] Gate check passa: `npm test`
- [x] Contagem de testes: pelo menos 6 casos (sem exclusões silenciosas)

**Tests**: unit
**Gate**: quick

**Commit**: `feat(unimed): ensure current-month pending and list history`

---

### T3: `inform` + `undo` (máquina de estados)

**What**: Métodos `inform(id, now = new Date())` e `undo(id, now = new Date())` no mesmo service. `inform`: `pending` ou `not_informed` → `informed` + `informedAt = now.toISOString()`; se já `informed`, no-op (mesmo `informedAt`). `undo`: se `yearMonth` === mês de `now` → `pending`; senão → `not_informed`; sempre `informedAt=null`. Id inexistente → `DomainError` (`UNIMED_NOT_FOUND`); persistência inalterada.
**Where**: `electron/main/services/unimed-receipt.service.ts` (modify), `electron/main/services/unimed-receipt.service.spec.ts` (modify)
**Depends on**: T2
**Reuses**: `DomainError` (`electron/main/domain/errors.ts`)
**Requirement**: UNI-07, UNI-08, UNI-09, UNI-15, UNI-16

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `inform` no pendente do mês corrente grava `informed` + ISO de `now` (UNI-07)
- [x] `undo` no informado do mês corrente volta `pending` / `informedAt=null` (UNI-08)
- [x] `inform` em `not_informed` passado grava `informed` + agora, sem mexer no mês corrente (UNI-15)
- [x] `undo` em informado passado vira `not_informed`, não `pending` (UNI-16)
- [x] id inexistente lança `DomainError` e nenhuma row muda (UNI-09)
- [x] segundo `inform` seguido não altera `informedAt` (edge double-click)
- [x] Gate check passa: `npm test`
- [x] Contagem de testes do spec do service: pelo menos 12 casos no total (T2+T3)

**Tests**: unit
**Gate**: quick

**Commit**: `feat(unimed): add inform and undo state transitions`

---

### T4: Contratos IPC Unimed

**What**: Tipos `UnimedInformInput` / `UnimedUndoInput` (`{ id: string }`), bloco `unimed` em `SyscongApi` (`ensure`, `list`, `inform`, `undo`) e constantes `IpcChannels.unimed.*`.
**Where**: `shared/ipc/contracts.ts`
**Depends on**: T1
**Reuses**: Padrão de `settings` / `backup` no mesmo arquivo (métodos devolvem `Promise<IpcResult<…>>`)
**Requirement**: UNI-01, UNI-06, UNI-07, UNI-08

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `SyscongApi.unimed` declara os 4 métodos com `UnimedReceiptReport` / `UnimedReceiptReport[]`
- [x] `IpcChannels.unimed` usa nomes `unimed.ensure|list|inform|undo`
- [x] `tsc` do electron continua válido (`npm run build:electron`)

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): add typed IPC contracts`

---

### T5: Handlers IPC Unimed

**What**: `registerUnimedIpc(auth, unimed)` com os 4 handlers; `requireAuth` + `toFail` iguais a `electron/main/ipc/settings.ts`; `inform`/`undo` leem `{ id }` do input.
**Where**: `electron/main/ipc/unimed.ts`
**Depends on**: T3, T4
**Reuses**: `requireAuth` / `DomainError` → `fail` de `settings.ts`
**Requirement**: UNI-05 (canal autenticado), UNI-09

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] Cada canal chama o método correspondente do service
- [x] Sem sessão → `fail('AUTH_REQUIRED', …)` sem chamar o service
- [x] `DomainError` vira `IpcResult` de falha (código da domain)
- [x] Arquivo compila (`npm run build:electron`)

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): register authenticated unimed IPC handlers`

---

### T6: Wire `UnimedReceiptService` no bootstrap

**What**: Instanciar `UnimedReceiptService(gateway)` em `electron/main/index.ts`, incluir `unimed` em `IpcDeps`, chamar `registerUnimedIpc` em `registerIpcHandlers`.
**Where**: `electron/main/index.ts`, `electron/main/ipc/register.ts`
**Depends on**: T5
**Reuses**: Mesmo bloco de wiring de `settings` / `backup`
**Requirement**: UNI-01, UNI-06

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `IpcDeps` tem `unimed: UnimedReceiptService`
- [x] `registerUnimedIpc(deps.auth, deps.unimed)` é chamado
- [x] `app.whenReady` passa a instância no `registerIpcHandlers`
- [x] Gate: `npm run build:electron`

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): wire UnimedReceiptService into main process`

---

### T7: Preload `syscongApi.unimed`

**What**: Expor os 4 invokes no objeto `api` do preload, espelhando `IpcChannels.unimed`.
**Where**: `electron/preload/index.ts`
**Depends on**: T4
**Reuses**: Blocos `settings` / `backup` no mesmo arquivo
**Requirement**: UNI-06, UNI-07

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `window.syscongApi.unimed.{ensure,list,inform,undo}` existem e usam os canais certos
- [x] Tipo `SyscongApi` continua satisfeito (tsc electron)

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): expose unimed API on preload bridge`

---

### T8: `UnimedApi` Angular

**What**: `@Injectable({ providedIn: 'root' }) UnimedApi` com `ensure()`, `list()`, `inform(id)`, `undo(id)` delegando a `window.syscongApi.unimed`.
**Where**: `src/app/core/api/unimed.api.ts`
**Depends on**: T7
**Reuses**: `src/app/core/api/backup.api.ts` / `settings` pattern
**Requirement**: UNI-06, UNI-07

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] Quatro métodos retornam `Promise<IpcResult<…>>` sem lógica extra
- [x] `ng build` aceita o arquivo (`npm run build:angular` ou build completo se o preload já estiver no mesmo lote)

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): add Angular UnimedApi client`

---

### T9: `UnimedReminderStore` (estado do alerta)

**What**: Store `providedIn: 'root'` com signals: `current`, `history` (meses `yearMonth` < corrente), `currentPending` (true só se `current.status === 'pending'`), `ensureError`. Métodos: `ensureAndLoad()` (chama `unimed.ensure` depois `list`; se ensure falhar, seta `ensureError` e ainda tenta `list`); `inform(id)` / `undo(id)` (mutação + recarrega lista/current; erro de mutação não clareia o estado anterior — a página mostra a mensagem).
**Where**: `src/app/features/unimed/unimed-reminder.store.ts`
**Depends on**: T8
**Reuses**: `signal()` como em `AuthApi` / páginas existentes
**Requirement**: UNI-10, UNI-11, UNI-12, UNI-09

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `currentPending` deriva só do mês corrente `pending` (mês passado `not_informed` não liga o alerta — UNI-16)
- [x] Falha de ensure preenche `ensureError` sem impedir o shell de continuar
- [x] `inform`/`undo` bem-sucedidos atualizam `current`/`history`/`currentPending` na hora
- [x] Compila com o restante do app

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): add reminder store for pending banner state`

---

### T10: Tela Unimed (hero + histórico + ações)

**What**: Página standalone: hero do mês corrente (nome do mês em pt-BR + status visível: pendente vermelho / informado calmo com data-hora / —) com botão “Marquei como informado” ou desfazer; abaixo, lista só de meses anteriores (DESC) com as mesmas ações quando `not_informed` ou `informed`; vazio discreto “Nenhum mês anterior ainda”. Sem setas de mês. Erro de mutação visível; estado persistido permanece o anterior até sucesso.
**Where**: `src/app/features/unimed/unimed-page.component.ts`
**Depends on**: T9
**Reuses**: Tokens de `src/styles.css` (`--danger`, `--teal`, `--surface`, tipografia); padrão de página de `settings-page.component.ts` (section.page + estados de erro)
**Requirement**: UNI-07, UNI-08, UNI-09, UNI-14, UNI-15, UNI-16

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] Hero cobre o mês atual; lista não duplica o mês atual
- [x] Clique informar/desfazer passa pelo store (alerta global poderá reagir na T12)
- [x] Histórico vazio não inventa meses
- [x] Layout deixa o status pendente óbvio (vermelho no hero)
- [x] `ng build` passa no arquivo

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): add Unimed reminder page with hero and history`

---

### T11: Rota `/unimed` + item de menu

**What**: Child route autenticada `{ path: 'unimed', component: UnimedPageComponent }`; link **Unimed** no rail entre Cartões e Configurações (`routerLink` + `routerLinkActive`).
**Where**: `src/app/app.routes.ts`, `src/app/layout/shell-layout.component.ts`
**Depends on**: T10
**Reuses**: Padrão de `/configuracoes` / `/cards`
**Requirement**: UNI-06

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] `/unimed` só no grupo `authGuard` (não autenticado cai no login — edge da spec)
- [x] Label **Unimed** visível entre Cartões e Configurações
- [x] Rota renderiza a página da T10

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): add Unimed route and nav item`

---

### T12: Ensure no shell + pílula + banner global

**What**: No `ShellLayoutComponent`: `ngOnInit` → `UnimedReminderStore.ensureAndLoad()`. Item Unimed ganha pílula vermelha pulsante “Pendente” quando `currentPending()` (sem botão fechar). Banner vermelho no topo de `<main>` em **todas** as rotas do shell, mensagem inequívoca (comprovante Unimed do mês ainda não informado à empresa) + link para `/unimed`. Sem controle de dispensar. `@media (prefers-reduced-motion: reduce)` remove o pulso, mantém vermelho. Se `ensureError()`, o banner/recado mostra a falha de persistência. Login page **não** chama ensure (só navega se `result.ok`).
**Where**: `src/app/layout/shell-layout.component.ts` (modify)
**Depends on**: T9, T11
**Reuses**: `--danger`; `RouterLink` já importado no shell
**Requirement**: UNI-05, UNI-10, UNI-11, UNI-12, UNI-13

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [x] Ensure roda ao montar o shell (pós-login), não no login falho (UNI-05)
- [x] Pílula + banner presentes se mês atual `pending`; ausentes se `informed` (UNI-10, UNI-11)
- [x] Informar/desfazer na tela Unimed some/reaparece pílula e banner sem logout (UNI-12) — via store da T9
- [x] Banner sem botão fechar (UNI-13)
- [x] Reduced-motion: CSS sem animação de pulso (UNI-13)
- [x] Gate da feature (última tarefa): `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(unimed): show pending pill and global banner after login ensure`

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3

Phase 1:  T1 ──→ T2 ──→ T3
Phase 2:  T4 ──→ T5 ──→ T6 ──→ T7
Phase 3:  T8 ──→ T9 ──→ T10 ──→ T11 ──→ T12
```

Execution is strictly sequential — one task at a time, in order. Total: **12 tasks**.

**Sub-agent batching (> ~8 tasks → offer required before Execute):**

- Batch A (Phases 1+2, 7 tasks): T1 … T7
- Batch B (Phase 3, 5 tasks): T8 … T12

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: Model + migration v6 | 2 files, one schema concept | ✅ Granular (cohesive) |
| T2: ensure + list | 1 class, 2 methods, 1 spec | ✅ Granular (cohesive) |
| T3: inform + undo | 2 methods on the same class | ✅ Granular |
| T4: IPC contracts | 1 file, types | ✅ Granular |
| T5: IPC handlers | 1 new file, 4 handlers of one domain | ✅ Granular |
| T6: Bootstrap wire | 2 files, same integration point | ✅ Granular (cohesive) |
| T7: Preload | 1 additive block | ✅ Granular |
| T8: UnimedApi | 1 class, 1 file | ✅ Granular |
| T9: Reminder store | 1 class, 1 file | ✅ Granular |
| T10: Unimed page | 1 component file | ✅ Granular |
| T11: Route + nav | 2 files, register-the-page | ✅ Granular (cohesive) |
| T12: Shell ensure + pill + banner | 1 component modify | ✅ Granular |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ---------------------- | ------------- | ------ |
| T1 | None | start of Phase 1 | ✅ Match |
| T2 | T1 | T1 → T2 | ✅ Match |
| T3 | T2 | T2 → T3 | ✅ Match |
| T4 | T1 | Phase 2 after Phase 1 (T3 → T4); T4 body depends on T1 (backward, earlier phase) | ✅ Match |
| T5 | T3, T4 | T4 → T5; T3 is prior phase | ✅ Match |
| T6 | T5 | T5 → T6 | ✅ Match |
| T7 | T4 | T6 → T7 sequential in phase; T7 body depends on T4 (backward) | ✅ Match |
| T8 | T7 | Phase 3 after Phase 2 (T7 → T8) | ✅ Match |
| T9 | T8 | T8 → T9 | ✅ Match |
| T10 | T9 | T9 → T10 | ✅ Match |
| T11 | T10 | T10 → T11 | ✅ Match |
| T12 | T9, T11 | T11 → T12; T9 is earlier in the same phase | ✅ Match |

No task depends on a later-phase task. All dependencies point backward or within the same phase.

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | --------------------------- | --------------- | --------- | ------ |
| T1 | Schema / models | none | none | ✅ OK |
| T2 | Domain service | unit | unit | ✅ OK |
| T3 | Domain service | unit | unit | ✅ OK |
| T4 | Shared contracts | none | none | ✅ OK |
| T5 | IPC handler | none | none | ✅ OK |
| T6 | Bootstrap wiring | none | none | ✅ OK |
| T7 | Preload | none | none | ✅ OK |
| T8 | Angular API | none | none | ✅ OK |
| T9 | Angular store | none | none | ✅ OK |
| T10 | Angular page | none | none | ✅ OK |
| T11 | Angular route + nav | none | none | ✅ OK |
| T12 | Angular shell | none | none | ✅ OK |

No violations. Domain ACs (ensure/inform/undo) are tested in T2–T3. UNI-05 / UNI-10–13 are shell/login glue with no Angular harness in this repo; they are `Done when` checks + build gate, matching the verified convention from task-03.

---

## Requirement Traceability (task mapping)

| Requirement ID | Tasks |
| -------------- | ----- |
| UNI-01 | T1, T2 |
| UNI-02 | T2 |
| UNI-03 | T2 |
| UNI-04 | T2 |
| UNI-05 | T5, T12 |
| UNI-06 | T4, T6, T7, T8, T11 |
| UNI-07 | T3, T10 |
| UNI-08 | T3, T10 |
| UNI-09 | T3, T9, T10 |
| UNI-10 | T9, T12 |
| UNI-11 | T9, T12 |
| UNI-12 | T9, T12 |
| UNI-13 | T12 |
| UNI-14 | T10 |
| UNI-15 | T3, T10 |
| UNI-16 | T3, T9, T10 |

**Coverage:** 16 total, 16 mapped, 0 unmapped.
