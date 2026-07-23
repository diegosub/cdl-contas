# Syscong

Sistema de Controle de Gastos — aplicativo **desktop offline** para registrar despesas pessoais (simples e de cartão), contas, categorias e, na V1 completa, visão do mês e dashboards.

Stack: **Angular 19** (UI) + **Electron 34** (shell) + **SQLite** (`better-sqlite3`). Sem backend remoto e sem necessidade de internet em runtime.

---

## Pré-requisitos

- **Node.js** 20+ (LTS recomendado)
- **npm** 10+
- macOS (alvo oficial do V1; Windows é opcional no futuro)

Ferramentas nativas para compilar `better-sqlite3` (Xcode Command Line Tools no macOS):

```bash
xcode-select --install
```

---

## Instalação

```bash
git clone <url-do-repo> syscong
cd syscong
npm install
```

O `postinstall` roda `electron-rebuild` para recompilar `better-sqlite3` contra o Electron.

Se o app falhar ao abrir o banco com erro de módulo nativo:

```bash
npm run rebuild:electron
```

---

## Como rodar (desenvolvimento)

Build completo (Angular + TypeScript do Electron) e sobe o app:

```bash
npm start
```

Equivalente a:

```bash
npm run build
npm run electron
```

### Scripts úteis

| Script | O que faz |
| ------ | --------- |
| `npm run build` | Compila Angular (`dist/syscong`) + Electron (`dist-electron`) |
| `npm run build:angular` | Só o frontend Angular |
| `npm run build:electron` | Só o main/preload Electron |
| `npm run electron` | Abre o Electron usando o build já gerado (`main` em `dist-electron/...`) |
| `npm start` | `build` + `electron` |
| `npm run dist:mac` | Build + empacota macOS (`.dmg`/`.zip` em `release/`) |
| `npm test` | Rebuild do native module + suite Vitest |
| `npm run rebuild:electron` | Recompila `better-sqlite3` para o Electron |

> **Nota:** não há `ng serve` acoplado ao Electron no fluxo oficial. A UI é carregada via `loadFile` do HTML em `dist/syscong/browser/`. Após mudanças no Angular ou no `electron/`, rode `npm start` (ou `build` + `electron`) de novo.

---

## Login (V1)

| Campo | Valor |
| ----- | ----- |
| Usuário | `admin` |
| Senha | `123` |

Credenciais fixas de produto (dívida técnica documentada no TDD). A sessão fica só em memória: ao fechar o app, é preciso logar de novo.

---

## Banco de dados

- Arquivo: `syscong.sqlite`
- Local padrão: diretório `userData` do Electron (macOS tipicamente `~/Library/Application Support/syscong/`)
- Override para testes/ferramentas locais:

```bash
SYSCONG_DB_PATH=/caminho/para/arquivo.sqlite npm start
```

Migrations rodam na abertura do app (`PRAGMA user_version`). Faça backup do `.sqlite` antes de experimentos destrutivos.

---

## Como gerar o executável

Empacotamento oficial **macOS** via `electron-builder`:

```bash
npm run dist:mac
```

Isso roda `npm run build` e gera artefatos em `release/` (`.dmg` e `.zip`). Assinatura de código fica desligada por padrão (`CSC_IDENTITY_AUTO_DISCOVERY=false`) para builds locais.

**Windows (opcional):** o `electron-builder.yml` inclui target `nsis`, mas não faz parte do fluxo V1. Em uma máquina Windows: `npm run build && npx electron-builder --win`.

### Smoke offline (após o `.dmg`)

1. Instale/abra o app a partir de `release/` (sem rede, se quiser validar offline).
2. Login: `admin` / `123`.
3. Confirme que cadastros, mês e dashboards abrem e persistem em `userData` (`syscong.sqlite`).
4. Feche e reabra o app: dados do SQLite devem continuar (sessão em memória exige novo login).

O SQLite fica em `userData` do Electron — nunca dentro do asar. Se o módulo nativo falhar no app empacotado, confira `asarUnpack` de `better-sqlite3` no `electron-builder.yml`.

---

## Testes

```bash
npm test
```

- Runner: **Vitest**
- Foco atual: domínio/services no processo Electron (`electron/main/**/*.spec.ts`)
- UI/IPC: smoke manual + gate de build (`npm run build`)

---

## Estrutura do repositório

```
syscong/
├── src/                 # Angular (renderer)
├── electron/
│   ├── main/            # Main process: DB, services, IPC
│   └── preload/         # contextBridge → window.syscongApi
├── shared/              # Contratos IPC / tipos compartilhados
├── docs/                # TDD e tasks humanas
├── .specs/              # Spec-driven (feature TASK-01, STATE, lessons)
├── dist/                # Build Angular (gerado)
└── dist-electron/       # Build Electron (gerado)
```

Arquitetura resumida: UI Angular → IPC tipado → serviços no main → SQLite. Sem SQL e sem `nodeIntegration` no renderer.

---

## Documentação

| Documento | Conteúdo |
| --------- | -------- |
| [`docs/TDD-syscong.md`](docs/TDD-syscong.md) | Design técnico, regras de domínio, riscos |
| [`docs/tasks/TASK-01-input.md`](docs/tasks/TASK-01-input.md) | Task humana: fundação + cadastros |
| [`docs/tasks/TASK-02-visualizacao-dashboards.md`](docs/tasks/TASK-02-visualizacao-dashboards.md) | Task humana: mês + dashboards + release |
| [`.specs/features/task-01-input/`](.specs/features/task-01-input/) | Spec / design / tasks atômicas / validação |
| [`.specs/STATE.md`](.specs/STATE.md) | Decisões ativas e handoff |

---

## Status do produto

| Entrega | Status |
| ------- | ------ |
| TASK-01 — Input (login, CRUDs, despesas, recorrência, pagar simples) | Implementada (validação PASS no specs) |
| TASK-02 — Detalhe do mês, pagar fatura, dashboards, instalador macOS | Implementada (validação PASS no specs) |

---

## Troubleshooting

| Problema | O que tentar |
| -------- | ------------ |
| Erro ao carregar `better-sqlite3` | `npm run rebuild:electron` e depois `npm start` |
| Janela em branco | Confirme que `npm run build` gerou `dist/syscong/browser/index.html` |
| Dados “sumiram” | Verifique se não usou outro `SYSCONG_DB_PATH` ou outro perfil de `userData` |
| `npm test` falha no native module | O script já chama `npm rebuild better-sqlite3`; se persistir, reinstale deps |

---

## Licença / uso

Projeto privado (`private: true`). Uso pessoal local; dados financeiros ficam só na máquina do usuário.
