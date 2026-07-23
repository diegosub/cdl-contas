# TASK-02 Visualização e Dashboards Specification

**Source:** [`docs/tasks/TASK-02-visualizacao-dashboards.md`](../../../docs/tasks/TASK-02-visualizacao-dashboards.md) · TDD [`docs/TDD-syscong.md`](../../../docs/TDD-syscong.md)  
**Scope tier:** Large / Complex  
**Status:** Confirmed  
**Depends on:** TASK-01 (`.specs/features/task-01-input/`) — Validated PASS

## Problem Statement

Com a base de cadastros e despesas da TASK-01 pronta, o usuário ainda não tem visão unificada do mês (faturas vs simples), não consegue pagar fatura de cartão nem comparar gastos ao longo do tempo. Sem essa etapa de visualização, a V1 não fecha o ciclo mensal de uso nem o instalador macOS offline.

## Goals

- [ ] Usuário abre o mês, vê cartões agrupados por fatura que fecha no `yearMonth` + lista de simples, com totais pago/pendente/total e alertas
- [ ] Usuário paga/estorna fatura de cartão (um ledger pelo total) e marca simples como paga na própria tela do mês
- [ ] Limite, entrada e `dueAlertDays` são editáveis; `remainingToSpend` = limite − total de saídas
- [ ] Dashboards: barras dos últimos 6 meses (âncora = mês civil de hoje) + ranking de categorias do mês
- [ ] Executável macOS abre offline e preserva dados da TASK-01

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
| ------- | ------ |
| Novos CRUDs de cadastro (categorias/contas/cartões/despesas) | Já na TASK-01 |
| Auth real / multi-usuário / sync / hash de senha | Fora do V1 |
| Pagamento parcial de fatura / rateio entre contas | V2 (TDD) |
| Orçamento com bloqueio de gastos | Limite é só indicador |
| Notificações push do SO | Só alerta visual na UI |
| Instalador Linux | Fora do V1 |
| Smoke/QA obrigatório Windows | Decisão #5 — Windows opcional, não bloqueia gate |
| Importação OFX/CSV, multi-moeda, export PDF/Excel | Fora do V1 |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here — nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | -------------- | --------- | ---------- |
| Landing pós-login | Rota default autenticada = **Mês (Detalhe)** | Discussão Specify (Q1) + TDD | y (user) |
| markPaid na tela do mês | Toggle “Paga?” em simples na tela do mês chama `expenses.markPaid` e atualiza totais | Discussão Specify (Q2) | y (user) |
| Cartões sem gasto no ciclo | Listar **todos** os cartões ativos (`deletedAt` null), mesmo com `invoiceTotal = 0` | Discussão Specify (Q3) | y (user) |
| Saldo insuficiente em `payInvoice` | Rejeitar com erro claro; **não** permitir saldo negativo | Discussão Specify (Q4) | y (user) |
| `dueAlertDays` | Editável via `settings.update` junto com limite/entrada (default seed = 3) | Discussão Specify (Q5) + TDD #4 | y (user) |
| Âncora dashboard 6 meses | Sempre termina no **mês civil de hoje** (não no seletor da tela de detalhe) | Discussão Specify (Q6) | y (user) |
| Atribuição dashboard = mesma regra do mês | Simples por calendário; cartão pela fatura que **fecha** no `yearMonth` | Consistência com decisão #1 / tela de detalhe | y (spec confirmada) |
| `categoriesByMonth` | Todas as categorias com total > 0 no mês, ordenadas por total desc (sem “top N” fixo) | Undiscussed → default | y (spec confirmada) |
| Navegação de mês | Seletor/prev-next de `yearMonth` na tela de detalhe (e seletor próprio na tela de categorias do dashboard) | Necessário para ver meses passados | y (spec confirmada) |
| `payInvoice` já paga | Rejeitar (não idempotente de sucesso); mensagem clara | Evita ledger duplicado | y (spec confirmada) |
| `unpayInvoice` não paga | No-op seguro (sem estorno fantasma) | Espelha markPaid simple | y (spec confirmada) |
| `payInvoice` com total 0 | Rejeitar (nada a pagar) | Evita ledger zero | y (spec confirmada) |
| Conta soft-deleted no pagar | Rejeitar; picker só lista contas ativas | AD-003 | y (spec confirmada) |
| Cartão soft-deleted | Não aparece em `cardGroups`; extrato/pay por id rejeita se soft-deleted | AD-003 | y (spec confirmada) |
| Ledger da fatura | Um `account_ledger` `out` sem `expenseId` (ou com referência interna à fatura se o schema permitir); estorno remove/credita o lançamento vinculado à fatura | TDD #3 | y (spec confirmada — detalhe de schema no Design) |
| Valores settings | `spendingLimit`, `income` ≥ 0; `dueAlertDays` inteiro ≥ 0 | Validação mínima | y (spec confirmada) |
| Idioma UI | Português (Brasil) | Continuidade TASK-01 | y (assumption TASK-01) |
| Windows no builder | Config electron-builder permitida; sem smoke obrigatório | TDD #5 | y (TDD) |
| Biblioteca de gráfico | SVG/barras simples no Design (UI = barras verticais 6 meses + lista categorias; prev/next no ranking) | Discuss área 4 (`1A 2A 3A 4A`) | y (user) |
| Extrato / pagar fatura (UI) | Página dedicada; select conta + “Pagar” sem confirmação extra; estornar sem confirmação; erro saldo inline | Discuss área 2 (`1A 2A 3A 4B`) | y (user) |
| Empty states | Sem simples → texto curto; cartão R$ 0 listado normal; limite/entrada mostram 0; zero alertas → omite resumo | Discuss área 3 (`1A 2A 3A 4A`) | y (user) |
| Layout tela do mês | Indicadores topo; cartões acima de simples; limite/entrada inline; badges + resumo discreto de alertas | Discuss área 1 | y (user) |

**Open questions:** none — all resolved or logged above.

---

## User Stories

### P1: Shell + landing Mês ⭐ MVP

**User Story**: As a usuário autenticado, I want achar Mês e Dashboards no menu e cair na tela do mês após o login so that o fluxo principal da V1 começa na visão mensal.

**Why P1**: Fecha a navegação do TDD e muda o landing herdado da TASK-01.

**Acceptance Criteria**:

1. WHEN o usuário autentica com sucesso THEN system SHALL redirecionar para a rota do **Mês (Detalhe)** (não Categorias)
2. WHEN o usuário está autenticado THEN system SHALL exibir navegação: Categorias \| Contas \| Cartões \| Despesas \| **Mês** \| **Dashboards**
3. WHEN o usuário seleciona Mês ou Dashboards THEN system SHALL navegar para a tela correspondente
4. WHEN o usuário não está autenticado THEN system SHALL bloquear essas rotas (mesmo guard da TASK-01)

**Independent Test**: Login → cai em Mês → navega Dashboards e cadastros → logout bloqueia.

---

### P1: Resumo do mês (agrupamentos + totais + settings) ⭐ MVP

**User Story**: As a usuário, I want ver o mês agrupado (faturas de cartão + simples) com totais, limite, entrada e restante so that sei o que gastei e o que ainda posso gastar.

**Why P1**: Coração da etapa de visualização.

**Acceptance Criteria**:

1. WHEN a UI chama `monthSummary.get({ yearMonth })` THEN system SHALL materializar recorrentes desse `yearMonth` (mesma regra #2 da TASK-01) antes de agregar
2. WHEN o resumo é montado THEN system SHALL incluir em `cardGroups` **todos** os cartões ativos, cada um com `invoiceTotal` = soma das despesas `type=card` cuja `date` cai na janela de compras da fatura que **fecha** em `yearMonth` (decisão #1), `invoicePaid`, `dueDate`, `expenseCount`
3. WHEN o resumo é montado THEN system SHALL listar em `simpleExpenses` as despesas `type=simple` com `date` no mês calendário `yearMonth`
4. WHEN os totais são calculados THEN system SHALL aplicar:
   - `totalPaid` = soma(simples `paid=true`) + soma(`invoiceTotal` das faturas com `card_invoices.paid=true`)
   - `totalPending` = soma(simples `paid=false`) + soma(`invoiceTotal` das faturas com `paid=false`)
   - `totalExpenses` = `totalPaid` + `totalPending`
   - despesas de cartão **nunca** entram via `expenses.paid`
5. WHEN `settings` tem `spendingLimit` e `income` THEN system SHALL expor esses valores no resumo e calcular `remainingToSpend = spendingLimit - totalExpenses`
6. WHEN o usuário atualiza `spendingLimit`, `income` e/ou `dueAlertDays` via `settings.update` THEN system SHALL persistir e refletir na próxima leitura (`settings.get` / `monthSummary.get`)
7. WHEN `spendingLimit` ou `income` < 0, ou `dueAlertDays` não for inteiro ≥ 0 THEN system SHALL rejeitar com erro claro
8. WHEN a UI do mês carrega THEN system SHALL exibir grupos de cartão (com total), lista de simples, totais pago/pendente/total, entrada, saídas e `remainingToSpend`
9. WHEN o usuário navega para outro `yearMonth` (prev/next ou seletor) THEN system SHALL recarregar o resumo daquele mês

**Independent Test**: Criar simples + card no ciclo → abrir mês → ver grupos/totais → editar limite/entrada → `remainingToSpend` bate.

---

### P1: Alertas de proximidade ⭐ MVP

**User Story**: As a usuário, I want ver alertas quando uma despesa simples ou o vencimento da fatura está perto (ou atrasado e não pago) so that não perco vencimentos.

**Why P1**: Decisão #4; item de aceite humano.

**Acceptance Criteria**:

1. WHEN `daysUntil` de uma despesa simples não paga satisfaz `0 ≤ daysUntil ≤ dueAlertDays` THEN system SHALL incluir alerta com severidade `warning` se `daysUntil > 0`, e `critical` se `daysUntil = 0`
2. WHEN a data da despesa simples não paga já passou THEN system SHALL incluir alerta `critical` (atrasado)
3. WHEN o vencimento (`dueDate` da fatura, decisão #1) de uma fatura não paga satisfaz as mesmas regras THEN system SHALL incluir alerta equivalente (referenciando a fatura/cartão)
4. WHEN a despesa simples está `paid=true` ou a fatura está `paid=true` THEN system SHALL **não** emitir alerta para aquele item
5. WHEN `dueAlertDays` é atualizado em settings THEN system SHALL usar o novo threshold no próximo `monthSummary.get`
6. WHEN a UI do mês carrega THEN system SHALL exibir os alertas retornados (visual na tela; sem push do SO)

**Independent Test**: Simples com vencimento em 2 dias + fatura vencendo hoje não paga → warning + critical; após pagar, somem.

---

### P1: Extrato do cartão + pagar/estornar fatura ⭐ MVP

**User Story**: As a usuário, I want abrir o extrato da fatura do ciclo e pagar (ou estornar) com um único lançamento na conta so that o cartão só se paga pela fatura.

**Why P1**: Fecha decisão #3 (parte fatura); aceitação humana #2/#3.

**Acceptance Criteria**:

1. WHEN o usuário clica em um cartão no mês THEN system SHALL abrir extrato via `cards.getStatement({ cardId, yearMonth })` com despesas do ciclo, `invoiceTotal`, status `paid` e `dueDate`
2. WHEN a UI de extrato/lista de cartão é exibida THEN system SHALL **não** oferecer toggle “Paga?” por item de despesa de cartão
3. WHEN o usuário confirma **Pagar fatura** com `accountId` válido e saldo ≥ `invoiceTotal` > 0 THEN system SHALL (`cards.payInvoice`):
   - criar/atualizar `card_invoices` `(cardId, yearMonth)` com `total = invoiceTotal`, `paid=true`, `paidAt`, `accountId`
   - lançar **um** `account_ledger` `out` no valor do total e debitar `accounts.balance`
   - refletir a fatura como paga nos totais do mês
4. WHEN `accounts.balance < invoiceTotal` THEN system SHALL rejeitar `payInvoice` com erro claro (sem alterar fatura nem ledger)
5. WHEN a fatura já está `paid=true` THEN system SHALL rejeitar novo `payInvoice` com erro claro
6. WHEN `invoiceTotal = 0` THEN system SHALL rejeitar `payInvoice`
7. WHEN o usuário **estorna** (`cards.unpayInvoice`) uma fatura paga THEN system SHALL marcar `paid=false`, estornar/remover o ledger da fatura e creditar o saldo da conta
8. WHEN `unpayInvoice` é chamado e a fatura não está paga (ou não existe paga) THEN system SHALL ser no-op seguro
9. WHEN `accountId` ou `cardId` é inválido/soft-deleted THEN system SHALL rejeitar com erro claro
10. WHEN pay/unpay ocorre THEN system SHALL executar mutação em transação SQLite (rollback se ledger/saldo falhar)

**Independent Test**: Extrato → pagar com conta ok → saldo −total uma vez → totais “já pago” → estornar → saldo volta; tentar pagar com saldo insuficiente falha.

---

### P1: Marcar simples paga na tela do mês ⭐ MVP

**User Story**: As a usuário, I want marcar/desmarcar despesa simples como paga na tela do mês so that atualizo pendências sem ir à lista de Despesas.

**Why P1**: Decisão do Specify (Q2); alimenta totais do mês.

**Acceptance Criteria**:

1. WHEN o usuário alterna “Paga?” em uma simples na tela do mês THEN system SHALL chamar `expenses.markPaid` (contrato TASK-01) e atualizar ledger/saldo conforme regras já validadas
2. WHEN o markPaid sucede THEN system SHALL refrescar o resumo do mês (totais, alertas, item)
3. WHEN a despesa é `type=card` THEN system SHALL não exibir toggle de pago na UI do mês (pagamento só via fatura)

**Independent Test**: Na tela do mês, marcar simples → totalPaid sobe / pending desce; saldo da conta reflete.

---

### P1: Dashboards comparativos ⭐ MVP

**User Story**: As a usuário, I want ver gastos dos últimos 6 meses e o ranking de categorias de um mês so that comparo tendência e composição.

**Why P1**: Fecha escopo “Dashboards” do TDD / TASK-02.

**Acceptance Criteria**:

1. WHEN a UI chama `dashboard.lastSixMonths()` THEN system SHALL retornar exatamente 6 pontos `[{ yearMonth, total }]`, terminando no **mês civil de hoje**, com `total` = gastos simple+card daquele mês pela **mesma atribuição da tela de detalhe** (simples calendário; cartão por fatura que fecha no mês)
2. WHEN um mês da série não tem despesas THEN system SHALL retornar `total = 0` (não omitir o ponto)
3. WHEN a UI chama `dashboard.categoriesByMonth({ yearMonth })` THEN system SHALL retornar categorias com total > 0 naquele mês (simple+card, mesma atribuição), ordenadas por `total` desc, cada item com `categoryId`, `name`, `total`
4. WHEN a tela Dashboards carrega THEN system SHALL exibir gráfico de barras dos 6 meses e o ranking de categorias (com seletor de mês para o ranking)
5. WHEN despesas de cartão e simples existem no período THEN system SHALL incluir ambas nas agregações

**Independent Test**: Popular 3 meses com simple+card → barras batem; categorias do mês somam ambos os tipos.

---

### P1: Release macOS offline ⭐ MVP

**User Story**: As a usuário, I want um instalável macOS que abre offline com meus dados so that uso o app sem Node/dev server.

**Why P1**: Decisão #5; fecha V1.

**Acceptance Criteria**:

1. WHEN o pipeline/local de build de release roda THEN system SHALL gerar artefato macOS (`.dmg` e/ou zip) via electron-builder (ou equivalente documentado)
2. WHEN o app empacotado é aberto sem rede THEN system SHALL iniciar, autenticar, e ler/gravar SQLite em `userData` preservando dados já existentes da TASK-01
3. WHEN configuração Windows existe no builder THEN system SHALL tratá-la como opcional — **não** bloqueia o gate de aceite se não houver smoke Windows

**Independent Test**: Gerar instalador macOS → instalar/abrir offline → login → ver mês/dashboard com dados prévios.

---

## Edge Cases

- WHEN `closingDay` = 31 e o mês tem menos dias THEN system SHALL clampar janela/vencimento ao último dia válido (já coberto em `invoice-cycle`; regressão obrigatória)
- WHEN `dueDay ≤ closingDay` THEN system SHALL colocar `dueDate` no mês **M+1** (decisão #1)
- WHEN cartão ativo sem despesas no ciclo THEN system SHALL aparecer em `cardGroups` com `invoiceTotal = 0`, `expenseCount = 0`, `invoicePaid` conforme registro existente ou `false` se ainda não há fatura
- WHEN `remainingToSpend` fica negativo (gastos > limite) THEN system SHALL exibir o valor negativo (sem bloquear cadastro)
- WHEN `yearMonth` inválido (formato ≠ `YYYY-MM`) THEN system SHALL rejeitar `monthSummary.get` / `getStatement` / `categoriesByMonth` com erro claro
- WHEN rede está desligada THEN system SHALL funcionar normalmente (100% offline)
- WHEN payInvoice e unpayInvoice concorrem na mesma fatura THEN system SHALL serializar via SQLite single-writer (single-user); estado final consistente paid ou unpaid
- WHEN categoria da despesa foi soft-deleted THEN system SHALL ainda resolver `name` no ranking/extrato (mesmo padrão TASK-01)

---

## Implicit-Requirement Dimensions Sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | `yearMonth` `YYYY-MM`; settings ≥ 0; `dueAlertDays` inteiro ≥ 0; FKs ativas em payInvoice; `invoiceTotal > 0` para pagar |
| Failure / partial-failure states | `payInvoice` / `unpayInvoice` em transação SQLite; rejeição por saldo insuficiente sem side effects |
| Idempotency / retry / duplicate handling | Recorrência via `monthSummary.get` (idempotente); `payInvoice` em fatura já paga → reject; `unpayInvoice` não paga → no-op |
| Auth boundaries & rate limits | Mesmo gate TASK-01 (sessão em memória); rate limits N/A (local single-user) |
| Concurrency / ordering | Single-user desktop; SQLite serializa writers |
| Data lifecycle / expiry | Soft-delete cadastros mestres continua; faturas persistem por `(cardId, yearMonth)`; sem TTL |
| Observability | Log local de erros IPC/migration/packaging; sem APM |
| External-dependency failure | N/A — sem rede/APIs externas (offline) |
| State-transition integrity | Fatura unpaid→paid só via `payInvoice` com saldo ok; paid→unpaid via `unpayInvoice`; simples paid via `markPaid`; sem toggle item a item em cartão |

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| NAV-02 | P1: Shell + landing Mês | Tasks | In Tasks |
| NAV-03 | P1: Rotas Mês + Dashboards no menu | Tasks | In Tasks |
| SUM-01 | P1: `monthSummary.get` + materialização recorrente | Tasks | In Tasks |
| SUM-02 | P1: `cardGroups` — todos cartões ativos + janela #1 | Tasks | In Tasks |
| SUM-03 | P1: `simpleExpenses` por calendário | Tasks | In Tasks |
| SUM-04 | P1: Fórmulas `totalPaid` / `totalPending` / `totalExpenses` | Tasks | In Tasks |
| SUM-05 | P1: UI mês — grupos, simples, totais, navegação `yearMonth` | Tasks | In Tasks |
| SET-01 | P1: `settings.get` / `settings.update` (limite, entrada, dueAlertDays) | Tasks | In Tasks |
| SET-02 | P1: `remainingToSpend = spendingLimit - totalExpenses` | Tasks | In Tasks |
| ALT-01 | P1: Alertas warning/critical (simples + fatura) | Tasks | In Tasks |
| ALT-02 | P1: Sem alerta se já pago; threshold editável | Tasks | In Tasks |
| INV-01 | P1: `cards.getStatement` extrato do ciclo | Tasks | In Tasks |
| INV-02 | P1: `cards.payInvoice` — fatura + 1 ledger + débito | Tasks | In Tasks |
| INV-03 | P1: Rejeitar saldo insuficiente / já paga / total 0 | Tasks | In Tasks |
| INV-04 | P1: `cards.unpayInvoice` estorno + no-op | Tasks | In Tasks |
| INV-05 | P1: UI sem toggle paga em item de cartão | Tasks | In Tasks |
| PAY-05 | P1: markPaid de simples na tela do mês + refresh | Tasks | In Tasks |
| DASH-01 | P1: `dashboard.lastSixMonths` (âncora = hoje) | Tasks | In Tasks |
| DASH-02 | P1: `dashboard.categoriesByMonth` ranking | Tasks | In Tasks |
| DASH-03 | P1: UI Dashboards (barras + categorias) | Tasks | In Tasks |
| REL-01 | P1: Empacotamento macOS + smoke offline | Tasks | In Tasks |
| IPC-02 | Contratos: `settings.*`, `monthSummary.get`, `cards.getStatement/payInvoice/unpayInvoice`, `dashboard.*` | Tasks | In Tasks |

**ID format:** `[CATEGORY]-[NUMBER]`  
**Coverage:** 22 total, 22 mapped to tasks, 0 unmapped

---

## Success Criteria

- [ ] Login cai na tela do Mês; menu inclui Mês e Dashboards
- [ ] Mês mostra todos os cartões ativos com total de fatura + lista de simples
- [ ] Totais pago/pendente/total batem com a regra do TDD (simples + status da fatura)
- [ ] Alertas aparecem dentro de `dueAlertDays` e critical no dia/atrasado (não pagos)
- [ ] Limite, entrada e `dueAlertDays` salvam; `remainingToSpend` correto (pode ser negativo)
- [ ] Extrato → Pagar fatura / estornar; um ledger pelo total; saldo insuficiente rejeita
- [ ] Toggle paga em simples na tela do mês funciona; ausente em itens de cartão
- [ ] Dashboard 6 meses (fim = mês civil de hoje) e categorias por mês incluem simple + card
- [ ] Executável macOS abre offline e mantém dados da TASK-01
- [ ] Testes: janela de fatura (bordas Fev/31, `D≤C`); `payInvoice`/`unpayInvoice`; agregações dashboard; alertas; saldo insuficiente

---

## IPC Contracts (entregáveis)

| Operação | Incluído |
| -------- | -------- |
| `settings.get` / `settings.update` | Sim — `spendingLimit`, `income`, `dueAlertDays` |
| `monthSummary.get` | Sim — agrega mês + materializa recorrência |
| `cards.getStatement` | Sim — extrato do ciclo + status fatura |
| `cards.payInvoice` / `cards.unpayInvoice` | Sim — decisão #3 |
| `dashboard.lastSixMonths` | Sim — série 6 meses (âncora = hoje) |
| `dashboard.categoriesByMonth` | Sim — ranking categorias |
| CRUD cadastros / `expenses.markPaid` | Já TASK-01 (reuso na UI do mês) |
