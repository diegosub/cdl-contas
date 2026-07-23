# TASK-01 Input (Fundação + Cadastros + Despesas) Specification

**Source:** [`docs/tasks/TASK-01-input.md`](../../../docs/tasks/TASK-01-input.md) · TDD [`docs/TDD-syscong.md`](../../../docs/TDD-syscong.md)  
**Scope tier:** Large / Complex  
**Status:** Confirmed

## Problem Statement

O usuário precisa de um app desktop offline para registrar a base financeira (categorias, contas, cartões e despesas) antes de qualquer visão de mês ou dashboard. Sem essa etapa de input, não há dados reais para a TASK-02 (detalhe do mês, faturas e dashboards). A V1 exige Angular + Electron + SQLite local, login fixo e regras de domínio já fechadas no TDD (#2 recorrência, #3 pagamento simples).

## Goals

- [ ] App Electron + Angular sobe offline, autentica com `admin`/`123` e persiste em SQLite em `userData`
- [ ] Usuário consegue CRUD completo de categorias, contas (saldo + extrato básico) e cartões
- [ ] Usuário consegue CRUD de despesas `simple` | `card`, com recorrência idempotente por `yearMonth`
- [ ] `markPaid` funciona só em despesa simples e reflete ledger/saldo; cartão item a item é rejeitado

## Out of Scope

Explicitly excluded. Documented to prevent scope creep. Ver TASK-02.

| Feature | Reason |
| ------- | ------ |
| Tela de detalhe do mês (agrupamentos, alertas, limite/entrada) | TASK-02 |
| `monthSummary.get` | TASK-02 |
| `cards.payInvoice` / `cards.unpayInvoice` | TASK-02 (decisão #3 parte fatura) |
| `cards.getStatement` (UI de extrato do cartão) | TASK-02 |
| Dashboards (`dashboard.*`) | TASK-02 |
| Settings UI (`spendingLimit`, `income`, `dueAlertDays`) | TASK-02 (schema pode ser seedado) |
| Empacotamento/release macOS final | TASK-02 (smoke local permitido) |
| Multi-usuário, hash de senha, sync cloud | Fora do V1 |
| Importação OFX/CSV, orçamento com bloqueio | Fora do V1 |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here — nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Stack | Angular renderer + Electron main + SQLite via `DatabaseGateway` + IPC tipado | TDD / restrição de produto V1 | y (TDD) |
| Auth V1 | Credenciais fixas `admin` / `123`; sessão em memória; seed em `users` | TDD | y (TDD) |
| Recorrência (#2) | Materializar ao listar despesas por `yearMonth`; template `recurring=true` + `parentExpenseId=null`; ocorrência idempotente por (`parentExpenseId`, `yearMonth`); dia preservado (clamp fim do mês) | TDD decisão #2 | y (TDD) |
| Pagamento simples (#3) | `expenses.markPaid` só `type=simple`; ledger `out` + débito saldo ao pagar; estorno ao desmarcar; cartão rejeitado | TDD decisão #3 | y (TDD) |
| Schema inclui `card_invoices` e `settings` | Tabelas criadas/migradas na fundação; sem UI/IPC de fatura/settings nesta task | TASK-01 checklist + preparação TASK-02 | y (TASK-01) |
| Soft-delete cadastros mestres | `categories`, `accounts`, `cards` usam soft-delete (`deletedAt`); listagens/pickers omitem excluídos; FKs históricas resolvem nome; despesas = hard delete | Discuss A3/C3 + agent B | y (discuss) |
| Erros de rejeição | Mensagem específica com contagem quando operação for rejeitada | Discuss D2 | y (discuss) |
| Landing pós-login | Shell autenticado com nav Categorias \| Contas \| Cartões \| Despesas; rota inicial = Categorias | Undiscussed → default | y (assumption) |
| Conta com saldo inicial | Ao criar conta, `balance` = valor informado; se `balance ≠ 0`, cria lançamento ledger `in` de abertura (sem `expenseId`) | Undiscussed → default | y (assumption) |
| `cards.spentAmount` na TASK-01 | Recalcular ao criar/editar/excluir despesa `type=card` com base no ciclo de fatura atual (regra #1 do TDD), mesmo sem UI de fatura | Undiscussed → default | y (assumption) |
| `expenses.list` | Sem filtro: lista todas; com `{ yearMonth }`: materializa recorrentes do mês e retorna despesas daquele mês (simples por calendário; cartão por `expense.date` no mês — agregação por fatura é TASK-02) | Undiscussed → default | y (assumption) |
| Idioma da UI | Português (Brasil) | Undiscussed → default | y (assumption) |
| Editar despesa simples já paga | Se mudar `amount` ou `accountId` enquanto `paid=true`: estornar ledger antigo e relançar com novos valores | Undiscussed → default | y (assumption) |
| Criar simples já `paid=true` | Permitido; aplica ledger/débito na criação (mesmo fluxo de `markPaid`) | TDD #3 menciona “ao criar já paid=true” | y (TDD) |
| IPC mutações sem sessão | Main rejeita mutações se não autenticado (exceto `auth.login`) | TDD segurança | y (TDD) |

**Open questions:** none — all resolved or logged above.

---

## User Stories

### P1: Fundação desktop offline + login ⭐ MVP

**User Story**: As a usuário local, I want abrir o app offline, autenticar com credenciais fixas e navegar no shell de cadastros so that posso começar a registrar dados sem internet.

**Why P1**: Sem bootstrap, schema e auth, nenhum cadastro existe.

**Acceptance Criteria**:

1. WHEN o app inicia pela primeira vez THEN system SHALL criar/abrir o SQLite em `userData`, aplicar migrations (`users`, `categories`, `accounts`, `account_ledger`, `cards`, `card_invoices`, `expenses`, `settings` — incluindo `deletedAt` em categories/accounts/cards) e seedar usuário `admin` / `123`
2. WHEN o usuário informa `admin` / `123` e submete o login THEN system SHALL autenticar, criar sessão em memória e redirecionar ao shell autenticado
3. WHEN o usuário informa credenciais inválidas THEN system SHALL negar acesso e exibir erro claro (sem criar sessão)
4. WHEN o usuário não está autenticado e tenta acessar rota de cadastro THEN system SHALL redirecionar para a tela de login
5. WHEN o usuário chama `auth.logout` THEN system SHALL encerrar a sessão e exigir novo login
6. WHEN o app é fechado e reaberto THEN system SHALL manter os dados SQLite e exigir novo login (sessão não persiste)

**Independent Test**: Subir app offline → login ok → logout → login falha com senha errada → dados/schema existem em `userData`.

---

### P1: CRUD Categorias ⭐ MVP

**User Story**: As a usuário, I want criar, listar, editar e excluir categorias so that posso classificar despesas.

**Why P1**: Campo obrigatório de despesa.

**Acceptance Criteria**:

1. WHEN o usuário cria uma categoria com nome válido THEN system SHALL persistir e retornar a entidade via `categories.create`
2. WHEN o usuário edita nome (e cor opcional, se existir no schema) THEN system SHALL atualizar via `categories.update`
3. WHEN o usuário exclui uma categoria THEN system SHALL soft-delete (`deletedAt` setado) via `categories.delete`, independentemente de haver despesas vinculadas
4. WHEN `categories.list` é chamado THEN system SHALL retornar apenas categorias não soft-deleted
5. WHEN uma despesa referencia categoria soft-deleted THEN system SHALL ainda resolver o nome da categoria para exibição histórica
6. WHEN pickers de nova/edição de despesa listam categorias THEN system SHALL omitir soft-deleted

**Independent Test**: Criar 2 categorias → vincular despesa a uma → soft-delete ambas → list/picker não mostra; despesa antiga ainda exibe o nome.

---

### P1: CRUD Contas (saldo + extrato básico) ⭐ MVP

**User Story**: As a usuário, I want cadastrar contas com saldo e ver extrato básico do ledger so that sei quanto tenho e o histórico de saídas vinculadas a despesas simples.

**Why P1**: Base para `markPaid` debitar/creditar.

**Acceptance Criteria**:

1. WHEN o usuário cria uma conta com nome e saldo inicial THEN system SHALL persistir `accounts.balance` e, se saldo ≠ 0, registrar lançamento de abertura no `account_ledger` (`direction=in`)
2. WHEN o usuário edita o nome da conta THEN system SHALL atualizar sem corromper o ledger existente
3. WHEN o usuário lista contas THEN system SHALL retornar apenas contas não soft-deleted, cada uma com saldo atual
4. WHEN o usuário abre o extrato de uma conta THEN system SHALL listar lançamentos do `account_ledger` ordenados por data (ordem consistente na UI)
5. WHEN o usuário exclui uma conta THEN system SHALL soft-delete (`deletedAt`); ledger e saldo históricos permanecem
6. WHEN pickers de despesa listam contas THEN system SHALL omitir soft-deleted

**Independent Test**: Criar conta com saldo 100 → extrato mostra abertura → `markPaid` reflete `out` → soft-delete conta → some da lista/picker; extrato histórico ainda acessível se a UI permitir por id.

---

### P1: CRUD Cartões ⭐ MVP

**User Story**: As a usuário, I want cadastrar cartões com limite, vencimento, dia de virada e quantidade gasta so that posso associar despesas de cartão.

**Why P1**: Necessário para despesas `type=card`.

**Acceptance Criteria**:

1. WHEN o usuário cria cartão com `name`, `invoiceLimit`, `dueDay`, `closingDay` THEN system SHALL persistir e inicializar `spentAmount` coerente (0 se sem despesas)
2. WHEN o usuário edita metadados do cartão THEN system SHALL atualizar via `cards.update`
3. WHEN despesas `type=card` são criadas/editadas/excluídas THEN system SHALL recalcular `spentAmount` do cartão conforme ciclo atual (TDD #1)
4. WHEN o usuário exclui um cartão THEN system SHALL soft-delete (`deletedAt`), mesmo com despesas vinculadas
5. WHEN `cards.list` é chamado THEN system SHALL retornar apenas cartões não soft-deleted, com limite, vencimento, virada e `spentAmount`
6. WHEN despesa referencia cartão soft-deleted THEN system SHALL resolver o nome para exibição; pickers omitem soft-deleted
7. WHEN handlers `cards.payInvoice` / `unpayInvoice` são necessários THEN system SHALL não implementá-los nesta task (TASK-02)

**Independent Test**: Criar cartão → despesa card → `spentAmount` sobe → soft-delete cartão → some da lista/picker; despesa antiga ainda mostra o nome.

---

### P1: CRUD Despesas (simple / card) ⭐ MVP

**User Story**: As a usuário, I want cadastrar despesas simples e de cartão com os campos do TDD so that a base financeira fica registrada.

**Why P1**: Núcleo do produto de input.

**Acceptance Criteria**:

1. WHEN o usuário cria despesa com `date`, `categoryId`, `description`, `amount`, `recurring`, `type` THEN system SHALL validar e persistir
2. WHEN `type=card` THEN system SHALL exigir `cardId` válido e rejeitar payload sem cartão
3. WHEN `type=simple` THEN system SHALL permitir `accountId` opcional; `cardId` deve ser nulo/ausente
4. WHEN `type=simple` e `paid=true` na criação THEN system SHALL aplicar efeitos de pagamento (ledger + débito) se houver `accountId`
5. WHEN o usuário atualiza campos de uma despesa THEN system SHALL persistir via `expenses.update` respeitando regras de tipo
6. WHEN o usuário exclui despesa simples paga THEN system SHALL estornar ledger (se houver) antes/ao excluir e remover a despesa
7. WHEN `expenses.list` sem `yearMonth` THEN system SHALL retornar despesas existentes (sem materializar meses futuros em lote)

**Independent Test**: Criar simples com conta + card com cartão → listar → editar descrição → excluir.

---

### P1: Marcar paga / não paga (somente simples) ⭐ MVP

**User Story**: As a usuário, I want marcar despesa simples como paga ou não paga so that o saldo da conta e o extrato acompanham o pagamento.

**Why P1**: Aceite humano #4 e #5; decisão #3.

**Acceptance Criteria**:

1. WHEN `expenses.markPaid({ id, paid: true })` em despesa `type=simple` não paga THEN system SHALL setar `paid=true`, lançar `account_ledger` `out` (se `accountId`) e debitar `accounts.balance`
2. WHEN `expenses.markPaid({ id, paid: false })` em despesa simples paga THEN system SHALL setar `paid=false`, estornar o lançamento vinculado a `expenseId` e creditar o saldo
3. WHEN `expenses.markPaid` é chamado em despesa `type=card` THEN system SHALL rejeitar com erro de validação claro (equivalente a 400)
4. WHEN despesa simples sem `accountId` é marcada paga THEN system SHALL setar `paid=true` sem criar ledger nem alterar saldo de conta
5. WHEN a UI exibe despesa de cartão THEN system SHALL não oferecer toggle “Paga?” (ou o toggle deve estar desabilitado / ausente)

**Independent Test**: Simples com conta: pagar → saldo↓ + extrato `out`; desmarcar → saldo↑ + estorno; card: `markPaid` falha.

---

### P1: Recorrência idempotente por mês ⭐ MVP

**User Story**: As a usuário, I want despesas recorrentes aparecerem ao abrir/listar um mês sem duplicar so that o cadastro mensal não exige botão “gerar”.

**Why P1**: Aceite humano #6; decisão #2.

**Acceptance Criteria**:

1. WHEN existe template (`recurring=true`, `parentExpenseId=null`) e `expenses.list({ yearMonth })` é chamado THEN system SHALL materializar ocorrência no mês alvo se ainda não existir
2. WHEN a ocorrência é criada THEN system SHALL clonar dados relevantes, setar `parentExpenseId = template.id`, `recurring=false` na ocorrência, e ajustar `date` para o mesmo dia no mês (ou último dia válido)
3. WHEN `expenses.list({ yearMonth })` é chamado de novo para o mesmo mês THEN system SHALL não criar segunda ocorrência (idempotente)
4. WHEN o mês solicitado não foi visitado antes THEN system SHALL não gerar ocorrências de outros meses em lote (só o `yearMonth` pedido)
5. WHEN o template é de tipo `card` ou `simple` THEN system SHALL preservar `type` e vínculos (`cardId` / `accountId` / `categoryId`) na ocorrência

**Independent Test**: Criar recorrente → listar `2026-07` duas vezes → uma ocorrência; listar `2026-08` → outra ocorrência ligada ao mesmo template.

---

### P2: Shell de navegação dos cadastros

**User Story**: As a usuário autenticado, I want menu para Categorias, Contas, Cartões e Despesas so that consigo alternar entre cadastros sem sair do app.

**Why P2**: Melhora usabilidade; P1 já exige telas, P2 formaliza navegação.

**Acceptance Criteria**:

1. WHEN o usuário está autenticado THEN system SHALL exibir navegação para as quatro áreas de cadastro
2. WHEN o usuário seleciona um item do menu THEN system SHALL navegar para a tela correspondente
3. WHEN o usuário não está autenticado THEN system SHALL não exibir o shell de cadastros

**Independent Test**: Login → navegar pelas 4 rotas → logout bloqueia rotas.

---

## Edge Cases

- WHEN dia do template recorrente é 31 e o mês tem 30/28/29 dias THEN system SHALL usar o último dia válido do mês
- WHEN `amount` ≤ 0 ou não numérico THEN system SHALL rejeitar create/update
- WHEN `categoryId` / `cardId` / `accountId` inexistente THEN system SHALL rejeitar com erro claro
- WHEN `dueDay` ou `closingDay` fora de 1–31 THEN system SHALL rejeitar
- WHEN markPaid `paid=true` em despesa já paga (idempotente) THEN system SHALL não duplicar lançamento ledger
- WHEN markPaid `paid=false` em despesa já não paga THEN system SHALL ser no-op seguro (sem estorno fantasma)
- WHEN operação de domínio for rejeitada (ex.: `markPaid` em card, FK inválida, amount ≤ 0) THEN system SHALL retornar mensagem específica (com contagem quando aplicável)
- WHEN migration falha na abertura THEN system SHALL impedir boot inconsistente e sinalizar erro (log/dialog)
- WHEN rede está desligada THEN system SHALL funcionar normalmente (100% offline)

---

## Implicit-Requirement Dimensions Sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | Validação em handlers IPC: amount > 0, dias 1–31, FKs existentes, type discrimina cardId/accountId |
| Failure / partial-failure states | Mutações pagas (markPaid, create paid) em transação SQLite; rollback se ledger/saldo falhar |
| Idempotency / retry / duplicate handling | Recorrência: (`parentExpenseId`, `yearMonth`); markPaid idempotente |
| Auth boundaries & rate limits | Sessão em memória; mutações autenticadas; rate limits N/A (local single-user) |
| Concurrency / ordering | Single-user desktop; sem multi-writer; ordering de ledger por `entryDate` + id |
| Data lifecycle / expiry | Soft-delete (`deletedAt`) em categories/accounts/cards; hard delete em expenses (com estorno se paga); sem TTL |
| Observability | Log local de erros IPC/migration; sem APM |
| External-dependency failure | N/A — sem rede/APIs externas |
| State-transition integrity | `paid` false↔true só simple; card markPaid rejeitado; soft-delete cadastros mestres |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| BOOT-01 | P1: Fundação — schema/migrations + seed | Tasks | In Tasks |
| BOOT-02 | P1: Fundação — SQLite em `userData` + persistência | Tasks | In Tasks |
| AUTH-01 | P1: Fundação — login `admin`/`123` | Tasks | In Tasks |
| AUTH-02 | P1: Fundação — logout + sessão memória | Tasks | In Tasks |
| AUTH-03 | P1: Fundação — route guard | Tasks | In Tasks |
| AUTH-04 | P1: Fundação — IPC mutação exige sessão | Tasks | In Tasks |
| CAT-01 | P1: CRUD Categorias | Tasks | In Tasks |
| CAT-02 | P1: Categorias — soft-delete + omitir em list/picker | Tasks | In Tasks |
| ACC-01 | P1: CRUD Contas | Tasks | In Tasks |
| ACC-02 | P1: Contas — extrato ledger | Tasks | In Tasks |
| ACC-03 | P1: Contas — saldo inicial + ledger abertura | Tasks | In Tasks |
| ACC-04 | P1: Contas — soft-delete | Tasks | In Tasks |
| CARD-01 | P1: CRUD Cartões | Tasks | In Tasks |
| CARD-02 | P1: Cartões — `spentAmount` no ciclo atual | Tasks | In Tasks |
| CARD-03 | P1: Cartões — soft-delete | Tasks | In Tasks |
| EXP-01 | P1: CRUD Despesas simple/card | Tasks | In Tasks |
| EXP-02 | P1: Despesas — validação type/cardId/accountId | Tasks | In Tasks |
| EXP-03 | P1: Despesas — create paid=true aplica ledger | Tasks | In Tasks |
| PAY-01 | P1: markPaid simple → ledger + saldo | Tasks | In Tasks |
| PAY-02 | P1: unpay simple → estorno | Tasks | In Tasks |
| PAY-03 | P1: markPaid card → rejeição | Tasks | In Tasks |
| PAY-04 | P1: UI sem toggle paga em card | Tasks | In Tasks |
| REC-01 | P1: Materializar ao listar por yearMonth | Tasks | In Tasks |
| REC-02 | P1: Idempotência recorrência | Tasks | In Tasks |
| REC-03 | P1: Dia clamp fim do mês | Tasks | In Tasks |
| NAV-01 | P2: Shell nav cadastros | Tasks | In Tasks |
| IPC-01 | Contratos: `auth.*`, `categories.*`, `accounts.*`, `cards.list/create/update/delete`, `expenses.*` | Tasks | In Tasks |

**ID format:** `[CATEGORY]-[NUMBER]`  
**Coverage:** 27 total, 27 mapped to tasks, 0 unmapped

---

## Success Criteria

- [ ] App sobe offline e autentica com `admin`/`123`
- [ ] CRUD categorias, contas e cartões funciona ponta a ponta
- [ ] CRUD despesas simple e card com campos do TDD
- [ ] Toggle “Paga?” só em simples; saldo/extrato refletem pagar/desmarcar
- [ ] `markPaid` em cartão falha com erro claro
- [ ] Reabrir o mesmo `yearMonth` não duplica recorrente
- [ ] Dados persistem após fechar/reabrir o app
- [ ] Testes mínimos: markPaid simple vs card; recorrência idempotente; ledger ao pagar simples

---

## IPC Contracts (entregáveis)

| Operação | Incluído |
| -------- | -------- |
| `auth.login` / `auth.logout` | Sim |
| `categories.list/create/update/delete` | Sim |
| `accounts.list/create/update/delete` (+ leitura de ledger/extrato) | Sim |
| `cards.list/create/update/delete` | Sim — **sem** `payInvoice` / `unpayInvoice` |
| `expenses.list/create/update/delete` / `expenses.markPaid` | Sim |
| Materialização recorrente | Interno ao `expenses.list({ yearMonth })` |
| `monthSummary.*` / `dashboard.*` / `settings.*` UI | Não (TASK-02) |
