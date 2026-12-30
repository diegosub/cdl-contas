# TASK-03 Backup e Restore da Base de Dados — Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.** Do not search for skill files by filesystem path. The skill is the source of truth for the full flow (per-task cycle, sub-agent delegation, adequacy review, Verifier, discrimination sensor).

**If the skill cannot be activated, STOP and tell the user — do not proceed without it.**

---

**Spec**: `.specs/features/task-03-backup-restore/spec.md`
**Design**: skipped (user decision) — architectural decisions folded inline into task `What`/`Where`/`Reuses` fields below
**Status**: Draft — awaiting user approval

---

## Design Decisions Folded Into Tasks (Design phase was skipped)

- **New domain module**: `electron/main/backup/` (mirrors existing `electron/main/services/` + `electron/main/domain/` split: pure/testable logic in `backup/`, Electron-glue in `ipc/backup.ts`).
- **Config storage**: `BackupConfigStore` reads/writes a small JSON file (`{ backupFolderPath, lastBackupAt }`) at a path injected via constructor (mirrors `DatabaseGateway.open(dbPath)` — never touches the SQLite DB, per spec assumption "outside_db").
- **Backup engine**: `better-sqlite3`'s native `Database#backup(destinationFile)` (confirmed present in installed `better-sqlite3@11.10.0`, typed in `@types/better-sqlite3` as `Promise<Database.BackupMetadata>`) — safe under `journal_mode = WAL`, no manual file locking needed.
- **Restore engine**: close `DatabaseGateway` → replace the file on disk → reopen + `migrate()`. Crash-safety marker file (`<dbPath>.restore-in-progress.json`) written right after the pre-restore safety backup and cleared on success/rollback, so a crash mid-restore can self-heal on next boot (spec Edge Cases).
- **Electron-specific calls (dialogs, `app.relaunch`, `shell.openPath`)** stay in `electron/main/ipc/backup.ts` / `electron/main/index.ts`, never inside `BackupService`, so the service stays unit-testable with plain `vitest` (matches how `DatabaseGateway` takes a plain `dbPath` string instead of calling `app.getPath` itself).
- **Confirmation UX for restore**: inline two-step confirmation panel in the Angular component (not a native `confirm()`, not a new modal component) — consistent with the app's custom-styled UI, avoids building a whole modal just for one destructive action.

---

## Test Coverage Matrix

> Generated from codebase sampling — confirm before Execute. Guidelines found: none (no `AGENTS.md`/lint config/testing doc) — repo convention inferred from existing test files (`electron/main/services/*.spec.ts`, `electron/main/domain/*.spec.ts`) and `vitest.config.ts` (`include: ['electron/main/**/*.spec.ts']`). No Angular test harness exists in the repo (`src/app/**` has zero `*.spec.ts` files) — this is an existing, intentional repo convention, not a gap introduced by this feature.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | --------------------- | ----------------- | ----------- |
| Domain / business logic (`electron/main/backup/*.ts`: config store, validator, filename formatter, `BackupService`, restore-recovery) | unit | All branches; 1:1 to spec ACs (P1 stories); every listed edge case that applies has a dedicated test — matches depth of existing `services/*.spec.ts` | `electron/main/backup/*.spec.ts` | `npm test` |
| IPC handlers (`electron/main/ipc/backup.ts`) | none | Thin Electron glue (dialog/app/shell calls) — repo convention: **no** existing `ipc/*.ts` file has a `.spec.ts` (verified: `auth.ts`, `cards.ts`, `categories.ts`, `dashboard.ts`, `expenses.ts`, `month-summary.ts`, `settings.ts` are all untested directly); covered indirectly via `BackupService` unit tests | `electron/main/ipc/backup.ts` | build gate only |
| App bootstrap wiring (`electron/main/index.ts`, `electron/main/ipc/register.ts`) | none | Repo convention: `index.ts` has no `.spec.ts` (couples to real Electron `app`/`BrowserWindow`) | `electron/main/index.ts`, `electron/main/ipc/register.ts` | build gate only |
| Preload bridge (`electron/preload/index.ts`) | none | Thin glue, no existing test infra for preload | `electron/preload/index.ts` | build gate only |
| Shared IPC contracts/types (`shared/ipc/contracts.ts`) | none | Types only | `shared/ipc/contracts.ts` | build gate only |
| Angular API client / page component (`src/app/**`) | none | No Angular test harness configured anywhere in this repo (pre-existing condition, not introduced here) | `src/app/**/*.ts` | build gate only (`npm run build:angular`) |

## Gate Check Commands

> Generated from `package.json` — confirm before Execute. No `Full` row: this repo has no e2e/integration test layer.

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Quick | After tasks with unit tests only | `npm test` |
| Build | Phase completion, config/glue-only tasks, and always the last task overall | `npm test && npm run build` |

---

## Execution Plan

Phases are ordered and run sequentially — each phase completes before the next begins, and tasks within a phase execute in order.

### Phase 1: Foundations (pure, unit-tested building blocks)

```
T1 → T2 → T3
```

### Phase 2: BackupService core (backup + restore + rollback)

```
T4 → T5 → T6
```

### Phase 3: Electron wiring (contracts, IPC, bootstrap, preload)

```
T7 → T8 → T9 → T10
```

### Phase 4: Angular UI (Configurações screen)

```
T11 → T12 → T13
```

---

## Task Breakdown

### T1: `BackupConfigStore` (config fora do banco)

**What**: Classe que lê/escreve um JSON `{ backupFolderPath: string | null; lastBackupAt: string | null }` em um caminho de arquivo passado no construtor; tolerante a arquivo ausente/corrompido (retorna defaults, nunca lança).
**Where**: `electron/main/backup/backup-config-store.ts`
**Depends on**: None
**Reuses**: Padrão de injeção de caminho do `DatabaseGateway.open(dbPath)` (nada de `app.getPath` dentro da classe)
**Requirement**: BKP-01

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `get()` retorna `{ backupFolderPath: null, lastBackupAt: null }` quando o arquivo não existe (sem lançar)
- [ ] `get()` retorna defaults e não lança quando o arquivo existe mas contém JSON inválido
- [ ] `setBackupFolder(path)` persiste imediatamente (cria diretório pai com `mkdirSync(recursive: true)` se preciso) e `get()` reflete o novo valor
- [ ] `setLastBackupAt(iso)` persiste e `get()` reflete o novo valor sem apagar `backupFolderPath`
- [ ] Gate check passa: `npm test`
- [ ] Contagem de testes: pelo menos 4 casos (sem exclusões silenciosas)

**Tests**: unit
**Gate**: quick

**Commit**: `feat(backup): add BackupConfigStore for out-of-db backup settings`

---

### T2: Validador de arquivo SQLite + versão de schema atual

**What**: (a) exporta `CURRENT_SCHEMA_VERSION` (última `version` do array `migrations`) de `electron/main/db/migrations/index.ts`; (b) cria `isSqliteHeader(filePath)` (checa os 16 bytes mágicos `SQLite format 3\0`) e `inspectSqliteFile(filePath)` (abre com `better-sqlite3` em modo `readonly, fileMustExist: true`, lê `pragma('user_version')` e confere presença das tabelas centrais `users, categories, cards, expenses, settings` via `sqlite_master`).
**Where**: `electron/main/db/migrations/index.ts` (add export), `electron/main/backup/sqlite-file-validator.ts`
**Depends on**: None
**Reuses**: `applyMigrations`/`migrations` array já existente; mesmo padrão de teste com banco temporário em `os.tmpdir()` usado em `settings.service.spec.ts`
**Requirement**: BKP-07, BKP-12

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `CURRENT_SCHEMA_VERSION` exportado e igual à maior `version` em `migrations` (hoje `4`)
- [ ] `isSqliteHeader` retorna `false` para um arquivo texto comum e `true` para um `.sqlite` real gerado via `DatabaseGateway`
- [ ] `inspectSqliteFile` retorna `{ userVersion, hasCoreTables: true }` para um banco Syscong migrado
- [ ] `inspectSqliteFile` retorna `hasCoreTables: false` para um SQLite válido porém vazio (schema errado)
- [ ] `inspectSqliteFile` lança erro ao receber um caminho que não é SQLite válido (input malformado é tratado pelo chamador, não engolido aqui)
- [ ] Gate check passa: `npm test`
- [ ] Contagem de testes: pelo menos 5 casos

**Tests**: unit
**Gate**: quick

**Commit**: `feat(backup): add sqlite backup file validator and expose current schema version`

---

### T3: Formatador de nome de arquivo de backup

**What**: Funções puras `formatBackupTimestamp(date: Date): string` (`AAAA-MM-DD-HHmmss`) e `buildBackupFileName(kind: 'backup' | 'pre-restore', date: Date): string` (`syscong-backup-<ts>.sqlite` / `syscong-backup-pre-restore-<ts>.sqlite`).
**Where**: `electron/main/backup/backup-filename.ts`
**Depends on**: None
**Reuses**: Nenhuma dependência externa (mesmo estilo dos helpers puros em `electron/main/domain/`)
**Requirement**: BKP-04

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `formatBackupTimestamp` produz exatamente `AAAA-MM-DD-HHmmss` para uma data fixa injetada (ex.: `2026-08-01T08:56:12.000Z` → `2026-08-01-085612`, usando hora local do processo, mesmo padrão de `toISOString`-like usado no resto do domínio)
- [ ] `buildBackupFileName('backup', date)` retorna `syscong-backup-2026-08-01-085612.sqlite`
- [ ] `buildBackupFileName('pre-restore', date)` retorna `syscong-backup-pre-restore-2026-08-01-085612.sqlite`
- [ ] Gate check passa: `npm test`
- [ ] Contagem de testes: pelo menos 3 casos

**Tests**: unit
**Gate**: quick

**Commit**: `feat(backup): add deterministic backup file name formatter`

---

### T4: `BackupService` — status, configurar pasta e backup manual

**What**: Classe `BackupService(gateway: DatabaseGateway, configStore: BackupConfigStore, opts: { dbPath: string })` com `getStatus()`, `setBackupFolder(folderPath: string)` e `createBackup(): Promise<{ fileName: string; filePath: string }>` (usa `gateway.getDb().backup(dest)` de T-nenhum/nativo + `buildBackupFileName` de T3 + `configStore` de T1).
**Where**: `electron/main/backup/backup.service.ts`
**Depends on**: T1, T3
**Reuses**: Padrão de classe de serviço com `DomainError` (`electron/main/domain/errors.ts`), mesmo estilo de `SettingsService`
**Requirement**: BKP-01, BKP-02, BKP-03, BKP-04, BKP-05

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `getStatus()` retorna `{ backupFolderPath, lastBackupAt }` vindos do `configStore` (spec P1-1 AC1, P3 AC1/AC2)
- [ ] `setBackupFolder(path)` delega ao `configStore.setBackupFolder` e reflete imediatamente em `getStatus()` (spec P1-1 AC3)
- [ ] `createBackup()` lança `DomainError('BACKUP_NO_FOLDER', ...)` quando `backupFolderPath` é `null` (spec P1-1 AC5)
- [ ] `createBackup()` lança `DomainError('BACKUP_FOLDER_UNAVAILABLE', ...)` quando a pasta configurada não existe/não é gravável (checar com `fs.accessSync(dir, fs.constants.W_OK)` antes do backup) (spec P1-2 AC3)
- [ ] `createBackup()` bem-sucedido: gera arquivo real no disco com o nome de `buildBackupFileName('backup', now)`, atualiza `lastBackupAt` via `configStore.setLastBackupAt`, e o banco original continua aberto e utilizável depois (spec P1-2 AC1/AC2)
- [ ] Duas chamadas de `createBackup()` no mesmo segundo (mesmo nome resultante) sobrescrevem o arquivo existente sem lançar (spec P1-2 AC4) — testar injetando a mesma `Date` duas vezes
- [ ] Gate check passa: `npm test`
- [ ] Contagem de testes: pelo menos 7 casos

**Tests**: unit
**Gate**: quick

**Commit**: `feat(backup): add BackupService folder config and manual backup`

---

### T5: `BackupService.validateRestoreFile`

**What**: Método `validateRestoreFile(filePath: string): { userVersion: number }` que aplica, nesta ordem: (1) checagem de mesmo arquivo (`path.resolve(filePath) === path.resolve(dbPath)`), (2) existência do arquivo, (3) `isSqliteHeader`, (4) `inspectSqliteFile` + `hasCoreTables`, (5) `userVersion > CURRENT_SCHEMA_VERSION`.
**Where**: `electron/main/backup/backup.service.ts` (modify)
**Depends on**: T2, T4
**Reuses**: `isSqliteHeader`/`inspectSqliteFile` de T2, `CURRENT_SCHEMA_VERSION` de T2
**Requirement**: BKP-06 (validação), BKP-07, BKP-12

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] Lança `DomainError('RESTORE_SAME_FILE', ...)` quando `filePath` resolve para o mesmo caminho do `dbPath` atual (spec P1-3 AC3)
- [ ] Lança `DomainError('RESTORE_INVALID_FILE', ...)` para arquivo inexistente, para um `.txt` renomeado, e para um SQLite válido sem as tabelas centrais (spec P1-3 AC2)
- [ ] Lança `DomainError('RESTORE_SCHEMA_TOO_NEW', ...)` quando `userVersion` do arquivo é maior que `CURRENT_SCHEMA_VERSION` (spec P1-3 AC4) — testar com um banco cujo `user_version` foi manualmente elevado via `pragma('user_version = 999')`
- [ ] Retorna `{ userVersion }` sem lançar para um backup Syscong válido e compatível (gerado via `DatabaseGateway` + `migrate()`)
- [ ] Base atual permanece intacta e utilizável após qualquer rejeição (nenhum arquivo é tocado nesta etapa)
- [ ] Gate check passa: `npm test`
- [ ] Contagem de testes: pelo menos 5 casos

**Tests**: unit
**Gate**: quick

**Commit**: `feat(backup): add restore file validation to BackupService`

---

### T6: `BackupService.restore()` + recuperação de restore interrompido

**What**: (a) `restore-recovery.ts` com `restoreMarkerPath(dbPath)`, `writeRestoreMarker(dbPath, safetyBackupPath)`, `clearRestoreMarker(dbPath)`, `removeWalSidecars(dbPath)` e `recoverFromInterruptedRestore(dbPath): void` (se o marker existir, copia o `safetyBackupPath` de volta sobre `dbPath` quando esse arquivo de segurança existir, depois sempre remove o marker); (b) `BackupService.restore(filePath: string): Promise<void>` que: valida (T5) → gera backup de segurança via `gateway.getDb().backup(safetyPath)` na pasta configurada ou na `fallbackBackupFolder` injetada no construtor → grava o marker → fecha o gateway, remove sidecars WAL, copia `filePath` sobre `dbPath`, reabre e migra → em caso de sucesso limpa o marker e atualiza `lastBackupAt`; em caso de qualquer erro na cópia/migração, reverte automaticamente copiando `safetyPath` de volta, reabre+migra o original, limpa o marker e lança `DomainError('RESTORE_FAILED', ...)`.
**Where**: `electron/main/backup/restore-recovery.ts` (new), `electron/main/backup/backup.service.ts` (modify)
**Depends on**: T5
**Reuses**: `DatabaseGateway.close()/open()/migrate()`, `buildBackupFileName('pre-restore', ...)` de T3
**Requirement**: BKP-09, BKP-10, BKP-11

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] Caminho feliz: após `restore(filePath)`, o `dbPath` no disco tem o conteúdo do arquivo restaurado migrado para `CURRENT_SCHEMA_VERSION`, o gateway está reaberto e utilizável, `lastBackupAt` foi atualizado, e nenhum arquivo de marker permanece (spec P1-3 AC6/AC7/AC9... AC9 aqui = sucesso; rollback é o próximo item)
- [ ] Antes de tocar no arquivo principal, um backup de segurança real (`syscong-backup-pre-restore-*.sqlite`) é criado na pasta configurada (ou em `fallbackBackupFolder` se nenhuma pasta estiver configurada) (spec P1-3 AC6)
- [ ] Caminho de erro: se a cópia/migração do arquivo restaurado falhar (simular com um arquivo que passa na validação prévia mas foi corrompido entre a validação e a cópia, ou mockando `gateway.migrate` para lançar), o `dbPath` final contém o conteúdo do backup de segurança (rollback), o gateway está aberto e utilizável, o marker foi removido, e é lançado `DomainError('RESTORE_FAILED', ...)` (spec P1-3 AC9)
- [ ] `recoverFromInterruptedRestore(dbPath)` restaura `dbPath` a partir do `safetyBackupPath` gravado no marker quando chamado com um marker + arquivo de segurança presentes no disco, e remove o marker
- [ ] `recoverFromInterruptedRestore(dbPath)` é no-op seguro (não lança) quando não há marker no disco
- [ ] `recoverFromInterruptedRestore(dbPath)` remove o marker mesmo se o `safetyBackupPath` referenciado não existir mais (best-effort, não lança)
- [ ] Gate check passa: `npm test`
- [ ] Contagem de testes: pelo menos 7 casos

**Tests**: unit
**Gate**: quick

**Commit**: `feat(backup): add restore with automatic safety backup and crash recovery`

---

### T7: Tipos e canais IPC de backup em `shared/ipc/contracts.ts`

**What**: Adicionar ao contrato compartilhado: tipos `BackupStatus`, `BackupCreateResult`, `BackupChooseRestoreFileResult` (`{ canceled: true } | { canceled: false; filePath: string }`), `BackupRestoreInput = { filePath: string }`; entrada `backup: {...}` em `SyscongApi`; e `IpcChannels.backup = { getStatus, chooseFolder, createBackup, chooseRestoreFile, executeRestore, openBackupFolder }`.
**Where**: `shared/ipc/contracts.ts` (modify)
**Depends on**: None (pode rodar em paralelo com Fase 2, mas segue a ordem sequencial do plano)
**Reuses**: Mesmo padrão de `settings: {...}` já existente no arquivo
**Requirement**: suporta BKP-01 a BKP-14 (contratos usados por todas as histórias)

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `IpcChannels.backup` tem os 6 canais listados, seguindo o padrão de nomes `backup.<ação>`
- [ ] `SyscongApi.backup` declara as 6 assinaturas retornando `Promise<IpcResult<...>>`
- [ ] `npm run build:electron` (parte do gate) compila sem erro de tipos
- [ ] Gate check passa: `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): add backup IPC channel contracts and types`

---

### T8: `electron/main/ipc/backup.ts` — handlers de IPC

**What**: `registerBackupIpc(auth: AuthService, backup: BackupService, appPaths: { defaultDialogFilters }): void` com 6 handlers autenticados (padrão `requireAuth`/`toFail` de `ipc/settings.ts`):
- `backup.getStatus` → `backup.getStatus()`
- `backup.chooseFolder` → `dialog.showOpenDialog(win, { properties: ['openDirectory'] })`; se não cancelado, chama `backup.setBackupFolder(path)` e retorna o novo status
- `backup.createBackup` → `await backup.createBackup()`
- `backup.chooseRestoreFile` → `dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Backup Syscong', extensions: ['sqlite'] }, { name: 'Todos os arquivos', extensions: ['*'] }] })`; se não cancelado, chama `backup.validateRestoreFile(path)` (propaga erro via `toFail` se inválido) e retorna `{ canceled: false, filePath: path }`
- `backup.executeRestore` → `await backup.restore(input.filePath)`; em sucesso, agenda `app.relaunch(); app.exit(0);` via `setImmediate` (depois do `ipcMain.handle` já ter retornado `ok`) para que o app reabra sozinho (spec P1-3 AC8)
- `backup.openBackupFolder` → `shell.openPath(status.backupFolderPath)` (retorna `fail('BACKUP_NO_FOLDER', ...)` se não configurado)
**Where**: `electron/main/ipc/backup.ts` (new)
**Depends on**: T6, T7
**Reuses**: `requireAuth`/`toFail` de `electron/main/ipc/settings.ts`, `BrowserWindow.fromWebContents(event.sender)` para anexar o diálogo à janela correta
**Requirement**: BKP-02, BKP-06, BKP-08, BKP-10 (disparo do relaunch), BKP-13

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] Todos os 6 handlers exigem sessão autenticada (retornam `fail('AUTH_REQUIRED', ...)` quando não autenticado), igual ao padrão de `settings.ts`
- [ ] `chooseFolder`/`chooseRestoreFile` cancelados pelo usuário retornam `ok({ canceled: true })` sem chamar o serviço (spec P1-1 AC4, edge case de restore cancelado)
- [ ] Erros do `BackupService` (`DomainError`) são propagados com `code`/`message` corretos via `toFail`
- [ ] `executeRestore` só dispara `app.relaunch()`/`app.exit()` após a Promise de `backup.restore()` resolver com sucesso
- [ ] Gate check passa: `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): add backup IPC handlers with native dialogs and relaunch`

---

### T9: Wire `BackupService` no bootstrap do app (`index.ts` + `register.ts`)

**What**: Em `electron/main/index.ts`: adicionar `resolveBackupConfigPath()` (`SYSCONG_BACKUP_CONFIG_PATH` env override, senão `path.join(app.getPath('userData'), 'backup-config.json')`), `resolveFallbackBackupFolder()` (`path.join(app.getPath('userData'), 'backups')`), instanciar `BackupConfigStore`/`BackupService`, chamar `recoverFromInterruptedRestore(dbPath)` no início de `bootDatabase()` (antes de `gateway.open`), e incluir `backup` no objeto passado a `registerIpcHandlers`. Em `electron/main/ipc/register.ts`: adicionar `backup: BackupService` a `IpcDeps` e chamar `registerBackupIpc(deps.auth, deps.backup)`.
**Where**: `electron/main/index.ts` (modify), `electron/main/ipc/register.ts` (modify)
**Depends on**: T8
**Reuses**: Padrão exato de `resolveDbPath()`/`bootDatabase()` já existente
**Requirement**: suporta BKP-01 a BKP-14 (fiação da aplicação)

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `bootDatabase()` chama `recoverFromInterruptedRestore(dbPath)` antes de abrir o gateway
- [ ] `registerIpcHandlers` recebe e registra o novo domínio `backup` sem quebrar os domínios existentes
- [ ] `SYSCONG_BACKUP_CONFIG_PATH` permite override do caminho de config (mesmo padrão de `SYSCONG_DB_PATH`), útil para testes/execução local
- [ ] Gate check passa: `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): wire BackupService into app bootstrap and ipc registry`

---

### T10: Expor `backup` na ponte do preload

**What**: Adicionar `backup: { getStatus, chooseFolder, createBackup, chooseRestoreFile, executeRestore, openBackupFolder }` ao objeto `api` em `electron/preload/index.ts`, cada método chamando `ipcRenderer.invoke(IpcChannels.backup.<canal>, ...)`.
**Where**: `electron/preload/index.ts` (modify)
**Depends on**: T7
**Reuses**: Mesmo padrão de `settings: {...}` já existente no arquivo
**Requirement**: suporta BKP-01 a BKP-14

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `window.syscongApi.backup` expõe os 6 métodos com as assinaturas de `SyscongApi.backup` (T7)
- [ ] `npm run build:electron` compila sem erro de tipos (preload implementa `SyscongApi` integralmente)
- [ ] Gate check passa: `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): expose backup API on preload bridge`

---

### T11: `BackupApi` (cliente Angular)

**What**: `@Injectable({ providedIn: 'root' }) class BackupApi` com métodos `getStatus()`, `chooseFolder()`, `createBackup()`, `chooseRestoreFile()`, `executeRestore(input)`, `openBackupFolder()`, cada um delegando a `window.syscongApi.backup.*`.
**Where**: `src/app/core/api/backup.api.ts` (new)
**Depends on**: T10
**Reuses**: Padrão exato de `src/app/core/api/settings.api.ts`
**Requirement**: suporta BKP-01 a BKP-14

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] Todos os 6 métodos implementados e tipados a partir de `shared/ipc/contracts.ts`
- [ ] Gate check passa: `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): add Angular BackupApi client`

---

### T12: Tela de Configurações — backup e restore

**What**: Componente standalone `SettingsPageComponent` (`app-settings-page`) cobrindo: estado da pasta configurada + botão "Escolher pasta" (P1-1); botão "Fazer backup agora" (desabilitado sem pasta) + mensagem de sucesso/erro (P1-2); fluxo de restore em duas etapas — "Restaurar backup" abre o diálogo nativo via `chooseRestoreFile()`, se válido mostra um painel inline de confirmação explícita ("todos os dados atuais serão substituídos") com "Confirmar substituição"/"Cancelar", e só chama `executeRestore()` após confirmação — com mensagens de erro específicas para `RESTORE_SAME_FILE`, `RESTORE_INVALID_FILE`, `RESTORE_SCHEMA_TOO_NEW`, `RESTORE_FAILED` (P1-3); botão "Abrir pasta" desabilitado sem pasta configurada (P2); texto "Último backup: ..." ou "Nenhum backup realizado ainda" (P3).
**Where**: `src/app/features/settings/settings-page.component.ts` (new)
**Depends on**: T11
**Reuses**: Estrutura/estilo de `src/app/features/categories/categories-page.component.ts` (layout de página, `.page`, mensagens `.error`) e `FormsModule` conforme padrão do projeto
**Requirement**: BKP-01, BKP-02, BKP-03, BKP-04, BKP-05, BKP-06, BKP-08, BKP-13, BKP-14

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] Sem pasta configurada: exibe estado vazio claro e botões "Fazer backup agora"/"Abrir pasta" desabilitados (spec P1-1 AC1/AC5, P2 AC2)
- [ ] "Escolher pasta" → após seleção, caminho exibido atualiza imediatamente sem botão "Salvar" extra; cancelar o diálogo não altera nada (spec P1-1 AC2/AC3/AC4)
- [ ] "Fazer backup agora" com pasta configurada → mensagem de sucesso citando o nome do arquivo gerado; erro do serviço exibido claramente sem travar a tela (spec P1-2 AC1/AC2/AC3)
- [ ] "Restaurar backup" → seleção inválida/mesmo arquivo/schema muito novo mostram mensagem de erro específica e não avançam para a confirmação (spec P1-3 AC2/AC3/AC4)
- [ ] Arquivo válido → painel de confirmação explícita aparece; "Cancelar" fecha sem chamar `executeRestore` (spec P1-3 AC5/AC10); "Confirmar substituição" chama `executeRestore` e mostra estado de carregamento informando que o app vai reiniciar
- [ ] "Último backup" exibe a data/hora após um backup bem-sucedido, ou "Nenhum backup realizado ainda" antes do primeiro (spec P3 AC1/AC2)
- [ ] Gate check passa: `npm test && npm run build`

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): add settings page with backup and restore flows`

---

### T13: Rota `/configuracoes` e link de navegação

**What**: Adicionar `{ path: 'configuracoes', component: SettingsPageComponent }` em `src/app/app.routes.ts` (dentro do grupo protegido por `authGuard`) e um novo link `<a routerLink="/configuracoes" routerLinkActive="active">Configurações</a>` em `src/app/layout/shell-layout.component.ts`.
**Where**: `src/app/app.routes.ts` (modify), `src/app/layout/shell-layout.component.ts` (modify)
**Depends on**: T12
**Reuses**: Padrão exato das rotas/links existentes (`categories`, `cards`, `dashboards`)
**Requirement**: BKP-01

**Tools**:
- MCP: NONE
- Skill: NONE

**Done when**:
- [ ] `/configuracoes` renderiza `SettingsPageComponent` apenas para usuário autenticado (mesma guarda das demais rotas)
- [ ] Link "Configurações" aparece na navegação lateral e fica `active` na rota correspondente
- [ ] Gate check passa (última tarefa da feature): `npm test && npm run build`
- [ ] Nenhuma regressão nas rotas/telas existentes

**Tests**: none
**Gate**: build

**Commit**: `feat(backup): add settings route and navigation link`

---

## Phase Execution Map

```
Phase 1 → Phase 2 → Phase 3 → Phase 4

Phase 1:  T1 ──→ T2 ──→ T3
Phase 2:  T4 ──→ T5 ──→ T6
Phase 3:  T7 ──→ T8 ──→ T9 ──→ T10
Phase 4:  T11 ──→ T12 ──→ T13
```

Execution is strictly sequential — one task at a time, in order. Total: 13 tasks.

**Sub-agent batching (> ~8 tasks → offer required before Execute):**

- Batch A (Phases 1+2, 6 tasks): T1, T2, T3, T4, T5, T6
- Batch B (Phases 3+4, 7 tasks): T7, T8, T9, T10, T11, T12, T13

---

## Task Granularity Check

| Task | Scope | Status |
| ---- | ----- | ------ |
| T1: BackupConfigStore | 1 class, 1 file | ✅ Granular |
| T2: SQLite validator + schema version export | 1 tiny export + 1 new pure-function file, tightly coupled (validator consumes the exported constant) | ✅ Granular (cohesive) |
| T3: Backup filename formatter | 2 pure functions, 1 file | ✅ Granular |
| T4: BackupService — status/folder/backup | 1 class (3 methods), 1 file | ✅ Granular |
| T5: BackupService.validateRestoreFile | 1 method added to existing class | ✅ Granular |
| T6: BackupService.restore + recovery | 1 method + 1 new tightly-coupled helper file (marker/rollback used only by restore) | ✅ Granular (cohesive) |
| T7: IPC contracts/types | 1 file, types only | ✅ Granular |
| T8: IPC handlers | 1 new file, 6 handlers of one domain | ✅ Granular |
| T9: Wire bootstrap | 2 files, both are "register the new domain" glue (same integration point pattern used by every existing service) | ✅ Granular (cohesive) |
| T10: Preload bridge | 1 file, additive block | ✅ Granular |
| T11: BackupApi client | 1 file, 1 class | ✅ Granular |
| T12: Settings page component | 1 component file (matches existing 1-file-per-page convention) | ✅ Granular |
| T13: Route + nav link | 2 files, both are "register the new page" (same pattern as every existing route) | ✅ Granular (cohesive) |

---

## Diagram-Definition Cross-Check

| Task | Depends On (task body) | Diagram Shows | Status |
| ---- | ----------------------- | -------------- | ------ |
| T1 | None | (start of Phase 1) | ✅ Match |
| T2 | None | T1 → T2 | ✅ Match (sequential within phase, no data dependency, order kept for phase linearity) |
| T3 | None | T2 → T3 | ✅ Match (sequential within phase) |
| T4 | T1, T3 | Phase 2 starts after Phase 1 (T3 → T4) | ✅ Match |
| T5 | T2, T4 | T4 → T5 | ✅ Match |
| T6 | T5 | T5 → T6 | ✅ Match |
| T7 | None | Phase 3 starts after Phase 2 (T6 → T7) | ✅ Match |
| T8 | T6, T7 | T7 → T8 | ✅ Match |
| T9 | T8 | T8 → T9 | ✅ Match |
| T10 | T7 | T9 → T10 | ✅ Match (sequential within phase; T10 only needs T7's types, ordered after T9 for linear phase execution, no backward dependency) |
| T11 | T10 | Phase 4 starts after Phase 3 (T10 → T11) | ✅ Match |
| T12 | T11 | T11 → T12 | ✅ Match |
| T13 | T12 | T12 → T13 | ✅ Match |

No task depends on a task in a later phase. All dependencies point backward or within the same phase.

---

## Test Co-location Validation

| Task | Code Layer Created/Modified | Matrix Requires | Task Says | Status |
| ---- | ----------------------------- | ---------------- | ---------- | ------ |
| T1 | Domain (backup config store) | unit | unit | ✅ OK |
| T2 | Domain (validator) + config export | unit | unit | ✅ OK |
| T3 | Domain (filename formatter) | unit | unit | ✅ OK |
| T4 | Domain (BackupService) | unit | unit | ✅ OK |
| T5 | Domain (BackupService) | unit | unit | ✅ OK |
| T6 | Domain (BackupService + restore-recovery) | unit | unit | ✅ OK |
| T7 | Shared contracts (types only) | none | none | ✅ OK |
| T8 | IPC handler | none | none | ✅ OK |
| T9 | App bootstrap wiring | none | none | ✅ OK |
| T10 | Preload bridge | none | none | ✅ OK |
| T11 | Angular API client | none (no Angular test harness in repo) | none | ✅ OK |
| T12 | Angular page component | none (no Angular test harness in repo) | none | ✅ OK |
| T13 | Angular route + nav | none (no Angular test harness in repo) | none | ✅ OK |

No violations. All domain/business-logic tasks (T1–T6) carry unit tests satisfying the matrix's Coverage Expectation; all Electron-glue and Angular tasks (T7–T13) correctly use `none` per the repo's existing, verified convention (no `ipc/*.spec.ts`, no `index.spec.ts`, no `src/app/**/*.spec.ts` anywhere in the current codebase).
