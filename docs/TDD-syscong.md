# TDD - Sistema de Controle de Gastos (syscong)

| Campo           | Valor                                                                 |
| --------------- | --------------------------------------------------------------------- |
| Tech Lead       | TBD                                                                   |
| Product Manager | TBD                                                                   |
| Time            | TBD                                                                   |
| Epic/Ticket     | TBD                                                                   |
| Figma/Design    | N/A                                                                   |
| Status          | Draft                                                                 |
| Criado          | 2026-07-23                                                            |
| Última atualização | 2026-07-23 (plano quebrado em TASK-01 / TASK-02)                    |
| Fonte de requisitos | Documento de produto syscong (input + visualização)               |

---

## Contexto

O **syscong** (Sistema de Controle de Gastos) é uma aplicação desktop de uso pessoal para registrar, organizar e acompanhar despesas no dia a dia. O usuário precisa separar gastos por categorias, distinguir despesas simples de despesas de cartão e ter uma visão clara do mês corrente (o que já foi pago, o que falta pagar e quanto ainda pode gastar).

**Background**:
Hoje o controle costuma ser feito de forma dispersa (planilhas, apps online ou anotações). O syscong concentra cadastro e análise em um único executável local, sem depender de internet.

**Domínio**:
Finanças pessoais — contas, cartões, categorias, despesas (simples, cartão e recorrentes), indicadores mensais e dashboards comparativos.

**Stakeholders**:
- Usuário final (uso local, single-user na V1)
- Desenvolvedor(es) responsável(is) pela entrega do executável

**Restrições de produto (V1)**:
- Stack: **Angular** (UI) + **Electron** (shell desktop)
- Persistência: **SQLite** local
- Operação **100% offline** (sem APIs externas, sem sync em nuvem)
- Autenticação fixa: usuário `admin` / senha `123`

---

## Definição do Problema

### Problemas que estamos resolvendo

- **Falta de visão unificada do mês**: despesas simples e faturas de cartão ficam misturadas ou em lugares diferentes.
  - Impacto: dificuldade de saber o que falta pagar e o total comprometido no mês.
- **Ausência de estrutura por categorias e cartões**: sem categorias e sem metadados de cartão (limite, vencimento, virada), o planejamento fica frágil.
  - Impacto: risco de estourar limite e perder datas de vencimento.
- **Baixa percepção de tendência**: sem comparativo dos últimos meses e por categoria, o usuário não sabe se está gastando mais ou menos.
  - Impacto: decisões reativas em vez de preventivas.
- **Dependência de internet / SaaS**: apps online exigem conta e conectividade.
  - Impacto: fricção e risco de indisponibilidade para um uso que pode ser 100% local.

### Por que agora?

- Necessidade imediata de um controle pessoal estruturado (cadastro + dashboards).
- Decisão de entregar um **executável local** (Electron), alinhado a privacidade e uso offline.

### Impacto de NÃO resolver

- **Usuário**: continua sem visão clara de saldo disponível, faturas e tendência de gastos.
- **Produto**: não existe base para evoluir (multi-usuário, backup, regras de orçamento).
- **Técnico**: sem modelo de dados e arquitetura desktop definidos, cada tentativa reinicia do zero.

---

## Escopo

### ✅ No escopo (V1 — MVP)

**Etapa de input**
- Cadastro/edição/exclusão de **categorias**
- Cadastro/edição/exclusão de **contas** (saldo + extrato)
- Cadastro/edição/exclusão de **cartões** (limite de fatura, vencimento, dia de virada, quantidade gasta)
- Cadastro/edição/exclusão de **despesas** com: data, categoria, descrição, valor, recorrente (sim/não), paga (sim/não)
- Tipos de despesa: **simples** ou **cartão**
- Despesas **recorrentes** (geração/manifestação no mês conforme regra definida na solução técnica)
- Tela de login com credenciais fixas (`admin` / `123`)

**Etapa de visualização — Tela de detalhe (mês corrente)**
- Lista de despesas do mês, agrupada por:
  - despesas de cartão (agrupadas por cartão, com total da fatura do período)
  - despesas simples (lista com valor, sem “detalhe de extrato” além da própria despesa)
- Clique no cartão → detalhe/extrato das despesas daquele cartão + ação **Pagar fatura** / estornar
- Indicadores do mês:
  - total de despesas do mês
  - o que já foi pago (simples `paid` + faturas `card_invoices.paid`)
  - o que falta pagar
  - alerta quando a data da despesa (ou vencimento da fatura) está próxima
- Pagamento:
  - despesa **simples**: marcar paga/não paga individualmente
  - despesa de **cartão**: somente via pagamento da **fatura** do cartão (não item a item)
- Inputs de referência (sem regras de bloqueio no sistema):
  - **Valor limite para saídas** (indicador)
  - **Valor de entrada**
- Cálculos exibidos:
  - entrada (input)
  - total de saídas (soma)
  - quanto ainda pode gastar (baseado no limite para saídas)

**Dashboards comparativos**
- Barras: gastos dos **últimos 6 meses**
- Por mês: categorias com maior valor de despesa (simples + cartão)

**Plataforma**
- App Angular empacotado com Electron
- SQLite local, funcionamento offline

### ❌ Fora do escopo (V1)

- Multi-usuário / cadastro de usuários reais
- Autenticação segura (hash, 2FA, recuperação de senha) além do login fixo
- Sync em nuvem, multi-dispositivo ou uso de internet
- Importação OFX/CSV de bancos
- Orçamento com bloqueio automático de gastos (o limite é só indicador)
- Notificações push do SO (além de alerta visual na UI)
- App mobile / PWA publicada
- Multi-moeda
- Relatórios PDF/Excel exportáveis
- Backup automático em nuvem

### 🔮 Considerações futuras (V2+)

- Autenticação real e troca de senha
- Backup/restore do arquivo SQLite
- Regras de orçamento (alertas por categoria)
- Importação de extratos
- Pagamento parcial de fatura / rateio entre contas
- Ação avançada de conciliação conta × fatura

---

## Solução Técnica

### Visão geral da arquitetura

Aplicação **desktop offline** com três camadas lógicas:

1. **Renderer (Angular)**: telas de login, cadastro, detalhe do mês e dashboards
2. **Main process (Electron)**: ciclo de vida do app, IPC seguro, acesso ao filesystem e ao SQLite
3. **Persistência (SQLite)**: único banco local por instalação do usuário

Não haverá backend remoto. Toda “API” é um **contrato de serviços locais** expostos via IPC (Electron) para o Angular.

**Componentes-chave**:

| Componente | Responsabilidade |
| ---------- | ---------------- |
| `AuthService` | Valida credenciais fixas da V1 e controla sessão em memória |
| `CategoryService` | CRUD de categorias |
| `AccountService` | CRUD de contas, saldo e lançamentos de extrato |
| `CardService` | CRUD de cartões e cálculo de gasto/fatura do período |
| `ExpenseService` | CRUD de despesas, recorrência, marcação paga/não paga |
| `MonthSummaryService` | Agrega totais do mês, pagos, pendentes, alertas de proximidade |
| `DashboardService` | Séries dos últimos 6 meses e ranking de categorias por mês |
| `SettingsService` | Persiste `limiteSaidas` e `valorEntrada` (indicadores) |
| `DatabaseGateway` | Abre/migra SQLite e executa queries (somente no main process) |

**Diagrama de arquitetura**:

```mermaid
graph TB
    subgraph Desktop["Executável Electron"]
        UI["Angular Renderer<br/>Login / Cadastro / Detalhe / Dashboards"]
        IPC["IPC Bridge<br/>contratos tipados"]
        Main["Electron Main Process<br/>Services + DatabaseGateway"]
        DB[("SQLite local")]
    end

    UI -->|invoke| IPC
    IPC --> Main
    Main -->|SQL| DB
```

### Fluxo de dados (exemplos)

**Cadastro de despesa**
1. Usuário preenche formulário no Angular
2. Renderer chama `expense.create(payload)` via IPC
3. Main valida campos e tipo (`simple` | `card`)
4. Persiste em SQLite; se cartão, associa `cardId` e atualiza agregado de gasto do cartão quando aplicável
5. Retorna despesa criada para a UI

**Tela de detalhe do mês**
1. UI solicita `monthSummary.get(yearMonth)` + `settings.get()`
2. Service agrega despesas do mês, agrupa por cartão / simples
3. Calcula pagos, pendentes, total e alertas de proximidade
4. UI exibe listas + indicadores (entrada, saídas, restante do limite)

**Dashboard 6 meses**
1. UI solicita `dashboard.lastSixMonths()`
2. Service soma despesas por mês (simples + cartão)
3. Retorna série para gráfico de barras

### Contratos locais (IPC) — superfície principal

| Canal / operação | Descrição | Request | Response |
| ---------------- | --------- | ------- | -------- |
| `auth.login` | Autentica V1 | `{ username, password }` | `{ ok: boolean }` |
| `auth.logout` | Encerra sessão | — | `{ ok: true }` |
| `categories.list/create/update/delete` | CRUD categorias | conforme operação | entidade / lista |
| `accounts.list/create/update/delete` | CRUD contas | conforme operação | entidade / lista |
| `cards.list/create/update/delete` | CRUD cartões | conforme operação | entidade / lista |
| `cards.getStatement` | Extrato do cartão no período | `{ cardId, yearMonth }` | despesas + totais + status fatura |
| `cards.payInvoice` | Paga a fatura do cartão (única forma de “pagar” cartão) | `{ cardId, yearMonth, accountId }` | fatura atualizada + ledger |
| `cards.unpayInvoice` | Estorna pagamento da fatura | `{ cardId, yearMonth }` | fatura + estorno ledger |
| `expenses.list/create/update/delete` | CRUD despesas | filtros / payload | entidade / lista |
| `expenses.markPaid` | Alterna pago — **somente** `type=simple` | `{ id, paid }` | entidade ou erro 400 se cartão |
| `monthSummary.get` | Visão do mês | `{ yearMonth }` | resumo agregado |
| `settings.get/update` | Limite saídas + entrada | `{ spendingLimit?, income? }` | settings |
| `dashboard.lastSixMonths` | Comparativo mensal | — | `[{ yearMonth, total }]` |
| `dashboard.categoriesByMonth` | Categorias por mês | `{ yearMonth }` | `[{ categoryId, name, total }]` |

**Exemplo de payload — criar despesa**:

```json
{
  "date": "2026-07-15",
  "categoryId": "cat-uuid",
  "description": "Mercado",
  "amount": 250.4,
  "recurring": false,
  "paid": true,
  "type": "simple",
  "cardId": null,
  "accountId": "acc-uuid"
}
```

**Exemplo de resposta — resumo do mês**:

```json
{
  "yearMonth": "2026-07",
  "totalExpenses": 4200.0,
  "totalPaid": 1800.0,
  "totalPending": 2400.0,
  "spendingLimit": 5000.0,
  "income": 8000.0,
  "remainingToSpend": 800.0,
  "alerts": [
    { "expenseId": "exp-1", "date": "2026-07-25", "daysUntil": 2, "severity": "warning" }
  ],
  "cardGroups": [
    {
      "cardId": "card-1",
      "cardName": "Nubank",
      "invoiceTotal": 1500.0,
      "expenseCount": 12,
      "invoicePaid": false,
      "dueDate": "2026-07-17"
    }
  ],
  "simpleExpenses": [
    {
      "id": "exp-2",
      "description": "Aluguel",
      "amount": 2000.0,
      "paid": false,
      "date": "2026-07-10"
    }
  ]
}
```

**Regra de `remainingToSpend` (V1)**:

```
remainingToSpend = spendingLimit - totalExpenses
```

(`spendingLimit` e `income` são apenas indicadores; `income` é exibido, mas não entra em regra de bloqueio.)

**Regra de pagos / pendentes no mês (V1)**:

```
totalPaid    = soma(simples paid=true) + soma(faturas card_invoices.paid=true)
totalPending = soma(simples paid=false) + soma(faturas card_invoices.paid=false)
totalExpenses = totalPaid + totalPending
```

Despesas de cartão **nunca** entram em `totalPaid`/`totalPending` via `expenses.paid` — só via status da fatura.

### Modelo de dados (SQLite)

**Tabelas principais**

- `users` (V1 seed: `admin` — senha em claro apenas na V1, documentado como dívida técnica)
- `categories` — id, name, color?, createdAt, updatedAt
- `accounts` — id, name, balance, createdAt, updatedAt
- `account_ledger` — id, accountId, expenseId?, description, amount, entryDate, direction (`in`|`out`)
- `cards` — id, name, invoiceLimit, dueDay, closingDay, spentAmount, createdAt, updatedAt
- `card_invoices` — id, cardId, yearMonth (competência do fechamento), total, paid, paidAt?, accountId?, createdAt, updatedAt
  - Unique: `(cardId, yearMonth)`
- `expenses` — id, date, categoryId, description, amount, recurring, paid, type (`simple`|`card`), cardId?, accountId?, recurrenceRule?, parentExpenseId?, createdAt, updatedAt
  - `paid` é **relevante apenas** para `type=simple`; despesas de cartão ignoram `paid` (status vem de `card_invoices.paid`)
- `settings` — key/value (ou linha única): `spendingLimit`, `income`, `dueAlertDays` (**default = 3**)

**Índices sugeridos**
- `expenses(date)`, `expenses(cardId)`, `expenses(categoryId)`, `expenses(type)`, `expenses(paid)`
- `card_invoices(cardId, yearMonth)`, `card_invoices(paid)`
- `account_ledger(accountId, entryDate)`

**Estratégia de migração**
- Versionamento de schema no boot do Electron (`PRAGMA user_version`)
- Migrations incrementais aplicadas na abertura do app
- Backup opcional do arquivo `.sqlite` antes de migration destrutiva (V1: ao menos cópia simples em falha)

### Regras de domínio (V1)

| Tema | Decisão |
| ---- | -------- |
| Despesa simples vs cartão | `type` discrimina; cartão exige `cardId` |
| Janela de fatura | Ver decisão #1 abaixo (fechamento → vencimento) |
| Recorrência | Materializar ao abrir o mês (decisão #2); idempotente via `parentExpenseId` + `yearMonth` |
| Conta × cartão / pagamento | Só despesa **simples** usa `paid`; cartão paga via **fatura** (decisão #3) |
| “Paga?” (simples) | Flag `expenses.paid`; alimenta totais pago/pendente das simples |
| “Paga?” (cartão) | Flag `card_invoices.paid` na fatura do período; UI não permite marcar despesa de cartão individual |
| Agrupamento na tela de detalhe | Simples: por mês calendário; cartões: por fatura que **fecha** no `yearMonth` |
| Alerta de proximidade | `dueAlertDays = 3` (decisão #4); despesas e vencimento da fatura |
| Limite de saídas | Somente indicador visual; sem impedir cadastro |
| Offline | Nenhum módulo de rede obrigatório; assets e DB locais |
| OS do instalador | Release V1 = **macOS**; Windows opcional (decisão #5) |

### Decisões de domínio fechadas (ex-questões em aberto)

#### #1 — Janela de fatura (`closingDay` / `dueDay`)

Competência da fatura exibida no mês `YYYY-MM` = fatura cujo **fechamento** ocorre nesse mês.

- Seja `C = closingDay` e `D = dueDay`.
- **Período de compras** da fatura do mês M:
  - início: dia `C + 1` do mês **M−1** (inclusive)
  - fim: dia `C` do mês **M** (inclusive)
- **Data de vencimento** exibida:
  - se `D > C` → dia `D` do mês **M**
  - se `D ≤ C` → dia `D` do mês **M+1**
- Dias inválidos (ex.: 31 em fevereiro): usar o **último dia válido** do mês.
- `invoiceTotal` = soma das despesas `type=card` com `expense.date` dentro do período.
- `cards.spentAmount` = `invoiceTotal` da fatura **aberta/atual** (ciclo cujo fim ainda não passou ou o ciclo em curso).
- Na tela de detalhe do mês:
  - **simples**: `expense.date` no mês calendário selecionado
  - **cartões**: grupos da fatura que fecha no mês selecionado (não o mês calendário da compra, se a compra cair no ciclo anterior)

#### #2 — Materialização de despesas recorrentes

- Disparo: automaticamente em `monthSummary.get(yearMonth)` e em listagens de despesas filtradas por `yearMonth` (ao abrir a tela do mês).
- Sem botão “gerar” na V1.
- Template: despesa com `recurring=true` e `parentExpenseId = null`.
- Ocorrência: clone no mês alvo com `parentExpenseId = template.id`, `recurring=false` na ocorrência materializada (o template continua sendo a fonte).
- Idempotência: não criar se já existir ocorrência com o mesmo `parentExpenseId` para o `yearMonth` alvo.
- Dia: preservar o dia do `template.date`; se o dia não existir no mês, usar o último dia do mês.
- Ocorrências futuras não são geradas em lote (só o mês solicitado + meses visitados).

#### #3 — Pagamento: despesa simples vs fatura de cartão

- **Despesa simples** — única entidade que se paga individualmente:
  - `expenses.markPaid` permitido apenas se `type=simple`
  - ao criar já `paid=true`, ou ao transicionar para `paid=true` → lançar `account_ledger` (`out`) e debitar `accounts.balance` (se `accountId` presente)
  - ao desmarcar `paid=false` → estornar o lançamento vinculado (`expenseId`) e creditar o saldo
  - UI: toggle/checkbox “Paga?” só na lista/form de despesas simples
- **Despesa de cartão** — **não** se paga item a item:
  - `expenses.markPaid` em `type=card` → rejeitado (erro de validação)
  - campo `expenses.paid` irrelevante / sempre tratado como derivado da fatura
  - pagamento ocorre só pela ação **Pagar fatura** (`cards.payInvoice`)
- **Pagar fatura** (V1, obrigatório):
  - Input: `cardId`, `yearMonth` da competência, `accountId` de onde sai o dinheiro
  - Marca `card_invoices.paid = true` (cria o registro da fatura se ainda não existir, com `total` = soma das despesas do ciclo)
  - Lança **um** `account_ledger` (`out`) no valor do `invoiceTotal` e debita o saldo da conta
  - Totais do mês: fatura paga conta como “já pago”; fatura não paga como “falta pagar”
- **Estornar fatura** (`cards.unpayInvoice`):
  - `paid=false`, remove/estorna o ledger da fatura, credita saldo
- **V2** (opcional): pagamento parcial de fatura / rateio entre contas

#### #4 — Threshold de alerta

- Default: `settings.dueAlertDays = 3`
- Alertar quando `0 ≤ daysUntil ≤ dueAlertDays` (inclui “hoje”)
- Itens alertáveis na tela do mês:
  - despesa simples: `expense.date`
  - fatura de cartão: data de vencimento calculada (#1)
- Severidade: `warning` se `daysUntil > 0`; `critical` se `daysUntil = 0` ou data já passou e ainda não paga (simples: `paid=false`; cartão: `card_invoices.paid=false`)
- Editável em settings (sem UI avançada obrigatória na V1 além do default)

#### #5 — OS alvo do instalador

- **Release gate V1**: macOS (`.dmg` / zip)
- **Windows**: configuração no electron-builder permitida, mas smoke/QA obrigatório só no macOS
- **Linux**: fora do V1

### Navegação / telas Angular

1. **Login**
2. **Shell autenticado** (menu): Categorias | Contas | Cartões | Despesas | Mês (Detalhe) | Dashboards
3. **Detalhe do mês** (visão principal pós-login sugerida)
4. **Detalhe do cartão** (extrato do período)
5. **Dashboards** (6 meses + categorias do mês selecionado)

```mermaid
flowchart LR
    Login --> MesDetalhe
    MesDetalhe --> CartaoExtrato
    MesDetalhe --> Cadastros
    MesDetalhe --> Dashboards
    Cadastros --> Categorias
    Cadastros --> Contas
    Cadastros --> Cartoes
    Cadastros --> Despesas
```

### Empacotamento

- Build Angular → artefatos estáticos servidos pelo Electron
- Empacotamento com ferramenta Electron (ex.: electron-builder) gerando instalador/executável por OS alvo
- Arquivo SQLite em diretório de dados do usuário (`userData`), não dentro do asar

---

## Riscos

| Risco | Impacto | Probabilidade | Mitigação |
| ----- | ------- | ------------- | --------- |
| Credenciais fixas em texto (`admin`/`123`) | Alto (acesso local trivial) | Alto | Documentar como limitação V1; restringir a máquina pessoal; planejar hash + troca de senha na V2 |
| Corrupção / perda do SQLite | Alto | Baixo | Migrations versionadas; cópia de segurança antes de migrate; instruir backup manual do arquivo |
| Complexidade de recorrência (gerar duplicatas / pular meses) | Médio | Médio | Regra idempotente por (`parentExpenseId`, `yearMonth`); testes de borda |
| Cálculo de fatura vs dia de virada inconsistente | Médio | Médio | Regra #1 fechada (período M−1/C+1 → M/C); suite de testes com bordas (31, Fev, D≤C) |
| Bundle Electron pesado / installers por OS | Médio | Médio | CI de build por plataforma; smoke test do executável |
| Scope creep (orçamento com regras, importações) | Médio | Alto | Escopo V1 fechado; backlog V2 explícito |
| Dados financeiros sensíveis em disco sem criptografia | Médio | Médio | DB apenas em `userData`; V2 avaliar SQLCipher |

**Scoring**: Impacto Alto/Médio/Baixo · Probabilidade Alta (>50%) / Média (20–50%) / Baixa (<20%)

---

## Plano de Implementação

O V1 é entregue em **2 tasks humanas** sequenciais. Detalhamento e aceite em:

| Task | Documento | Foco | Depende de | Estimativa |
| ---- | --------- | ---- | ---------- | ---------- |
| **TASK-01** | [`docs/tasks/TASK-01-input.md`](tasks/TASK-01-input.md) | Fundação + login + CRUDs + despesas + `markPaid` simples + recorrência | TDD | ~12–14d |
| **TASK-02** | [`docs/tasks/TASK-02-visualizacao-dashboards.md`](tasks/TASK-02-visualizacao-dashboards.md) | Detalhe do mês + pagar fatura + dashboards + release macOS | TASK-01 | ~10–12d |

```mermaid
flowchart LR
    TDD[TDD aprovado] --> T1[TASK-01 Input]
    T1 --> T2[TASK-02 Visualização / Dashboards]
    T2 --> V1[V1 completo]
```

### Resumo TASK-01 — Input

| Subfase | Entregáveis |
| ------- | ----------- |
| Fundação | Angular + Electron + SQLite + IPC + login `admin`/`123` |
| Cadastros | Categorias, contas (saldo/extrato), cartões |
| Despesas | CRUD simple/card, recorrência idempotente, `markPaid` só simples |

### Resumo TASK-02 — Visualização / Dashboards

| Subfase | Entregáveis |
| ------- | ----------- |
| Mês | Agrupamento fatura (#1), totais, alertas (#4), limite/entrada |
| Fatura | `payInvoice` / `unpayInvoice` + ledger (#3) |
| Dashboards | 6 meses + categorias por mês |
| Release | Instalador macOS offline (#5) |

**Estimativa total**: ~22–26 dias úteis (~4–5 semanas).

**Dependências entre tasks**
- TASK-02 **não** inicia sem TASK-01 aceita (precisa de dados reais cadastrados).
- Decisões de domínio #1–#5 já fechadas no TDD; owners/epic (#6) ainda TBD.

---

## Considerações de Segurança

### Autenticação e autorização

- **V1**: login fixo `admin` / `123` (requisito explícito de produto)
- Sessão apenas em memória do processo Electron (sem token remoto)
- Rotas Angular protegidas por guard; main process rejeita IPC de mutação se sessão inválida (quando aplicável)
- **Dívida técnica explícita**: senha em claro / fixa não é aceitável para distribuição ampla

### Proteção de dados

- **Em trânsito**: N/A (sem rede)
- **Em repouso**: arquivo SQLite no `userData` do SO; permissões padrão do usuário do SO
- **Segredos**: nenhum cloud secret; credencial V1 hardcoded/seedada (aceite consciente)
- **PII / dados sensíveis**: descrições e valores financeiros — tratar como dados pessoais locais (LGPD: base legítima de uso pessoal no dispositivo do titular)

### Boas práticas V1

- Validação de input em todos os handlers IPC
- Queries parametrizadas (prevenir SQL injection)
- Desabilitar `nodeIntegration` no renderer; usar `contextBridge` / preload
- CSP básica no Electron
- Não logar senha

### Compliance

| Regulação | Aplicabilidade V1 | Abordagem |
| --------- | ----------------- | --------- |
| LGPD | Dados financeiros pessoais no device | Processamento local; sem envio a terceiros |
| PCI DSS | N/A | Não processa cartão de pagamento / PAN |

---

## Estratégia de Testes

| Tipo | Escopo | Meta | Abordagem |
| ---- | ------ | ---- | --------- |
| Unit | Services de domínio (totais, recorrência, alertas) | Caminhos críticos | Test runner do projeto Angular/Node |
| Integração | DatabaseGateway + SQLite em arquivo temp | CRUD + agregações | DB efêmero por suite |
| E2E / Smoke | Login → criar despesa → ver mês → dashboard | Happy path | Automação UI ou checklist manual no executável |
| Empacotamento | App abre offline, DB cria/migra | 1 smoke por OS alvo | Instalador gerado em CI/local |

### Cenários críticos

- Criar despesa simples e de cartão no mesmo mês → aparecem nos grupos corretos
- Marcar paga/não paga em despesa **simples** → atualiza totais e ledger
- Tentar `markPaid` em despesa de **cartão** → rejeitado
- `payInvoice` → marca fatura paga, debita conta uma vez pelo total; totais do mês refletem “já pago”
- `unpayInvoice` → estorna fatura e ledger
- Recorrência não duplica no mesmo `yearMonth`
- `remainingToSpend` = limite − total saídas
- Dashboard 6 meses inclui simple + card
- Categorias do mês somam ambos os tipos
- Login falha com senha errada; sucesso com `admin`/`123`
- App funciona com rede desligada

---

## Monitoramento e Observabilidade

Ambiente **local/single-user** — sem APM cloud.

| Sinal | Tipo | Uso |
| ----- | ---- | --- |
| Erros de IPC / uncaughtException | Log local | Diagnóstico de suporte |
| Falha de migration | Log + dialog | Impedir boot inconsistente |
| Duração de queries lentas (opcional) | Log | Performance local |

**Logging estruturado (arquivo local, sem dados sensíveis de senha)**:

```json
{
  "level": "error",
  "timestamp": "2026-07-23T19:00:00Z",
  "message": "migration_failed",
  "context": { "fromVersion": 1, "toVersion": 2 }
}
```

**Alertas**: dialogs na UI para falhas bloqueantes (DB, migration); sem PagerDuty.

---

## Plano de Rollback

### Estratégia de entrega

- Versionamento semântico do instalador (`1.0.0`, `1.1.0`, …)
- Migrations **sempre reversíveis** quando possível; senão, backup do `.sqlite` antes de migrar

### Gatilhos de rollback

| Gatilho | Ação |
| ------- | ---- |
| App não abre após update | Reinstalar versão anterior do instalador |
| Migration corrompe dados | Restaurar backup `.sqlite` pré-migration |
| Regressão grave de cálculo (totais/fatura) | Reverter release; hotfix com testes do cenário |

### Passos

1. Manter instalador N-1 disponível
2. Antes de migration de risco: copiar DB para `backup/syscong-YYYYMMDD.sqlite`
3. Se falha: restaurar backup + reinstalar N-1
4. Registrar causa e corrigir antes de novo release

---

## Métricas de Sucesso

| Métrica | Baseline | Alvo | Medição |
| ------- | -------- | ---- | ------- |
| Fluxo mês utilizável | N/A | Usuário registra despesas e vê totais no mesmo dia | Uso real / demo |
| Dashboards | N/A | 6 meses + categorias visíveis com dados seed/reais | QA |
| Offline | N/A | 100% das features sem rede | Teste com rede off |
| Estabilidade V1 | N/A | Zero perda de dados em smoke de migration | Checklist release |

---

## Glossário

| Termo | Descrição |
| ----- | --------- |
| **Despesa simples** | Gasto não associado a cartão de crédito |
| **Despesa de cartão** | Gasto vinculado a um cartão; entra na fatura; **não** se paga individualmente |
| **Fatura** | Ciclo do cartão no `yearMonth` de fechamento; paga/estornada como um todo (`card_invoices`) |
| **Pagar fatura** | Ação que quita todas as despesas do ciclo de uma vez e debita a conta escolhida |
| **Dia de virada (closingDay)** | Dia em que fecha a fatura do período; define o fim da janela de compras |
| **Vencimento (dueDay)** | Dia de pagamento da fatura; se `dueDay ≤ closingDay`, cai no mês seguinte ao fechamento |
| **Fatura do mês M** | Compras de `(closingDay+1)` de M−1 até `closingDay` de M |
| **Limite para saídas** | Indicador informado pelo usuário; não bloqueia operações |
| **Valor de entrada** | Indicador de receita do período; somente exibição na V1 |
| **Recorrente** | Despesa que deve se repetir em meses seguintes |
| **yearMonth** | Identificador de competência `YYYY-MM` |

---

## Alternativas Consideradas

| Opção | Prós | Contras | Decisão |
| ----- | ---- | ------- | ------- |
| **Angular + Electron + SQLite** | Offline, executável, stack pedida | Bundle maior; IPC a manter | ✅ Escolhida |
| Web app + backend | Multi-device fácil | Exige internet/servidor | Fora do requisito offline |
| PWA-only | Mais leve | Sem executável nativo; storage limitado | Não atende Electron |
| IndexedDB no renderer | Simples | Menos robusto para agregações/relatórios | SQLite preferível |

---

## Dependências

| Dependência | Tipo | Status | Risco |
| ----------- | ---- | ------ | ----- |
| Angular | UI | A definir versão | Baixo |
| Electron | Desktop shell | A definir versão | Médio (breaking changes) |
| SQLite driver (main) | Persistência | A escolher | Baixo |
| Lib de gráficos | Dashboards | A escolher | Baixo |

**Aprovações**
- [ ] Escopo V1 alinhado com solicitante
- [x] Regra de janela de fatura (virada/vencimento) fechada (#1)
- [ ] Aceite explícito do login fixo como limitação V1

---

## Questões em Aberto

| # | Questão | Decisão | Owner | Status | Data decisão |
| - | ------- | ------- | ----- | ------ | ------------ |
| 1 | Janela de fatura (`closingDay` / `dueDay`) | Período: `C+1` de M−1 → `C` de M; vencimento: `D` em M se `D>C`, senão `D` em M+1 | Produto/Dev | ✅ Resolved | 2026-07-23 |
| 2 | Quando materializar recorrência | Ao abrir mês / `monthSummary.get`; idempotente; sem botão na V1 | Produto/Dev | ✅ Resolved | 2026-07-23 |
| 3 | Conta × cartão / pagamento | Só simples usa `paid` individual; cartão paga **somente a fatura** (`payInvoice` + ledger) | Produto | ✅ Resolved | 2026-07-23 |
| 4 | Threshold de alerta | `dueAlertDays = 3` (configurável em settings) | Produto/Dev | ✅ Resolved | 2026-07-23 |
| 5 | OS do instalador V1 | Gate = macOS; Windows opcional; Linux fora | Tech Lead | ✅ Resolved | 2026-07-23 |
| 6 | Tech Lead / time / epic | Preencher metadados do header | Solicitante | 🔴 Open | TBD |

**Legenda**: 🔴 Open · 🟡 Em discussão · ✅ Resolved

Se alguma decisão #1–#5 não refletir a intenção do produto, reabrir a linha e ajustar a seção **Decisões de domínio fechadas**.

---

## Aprovação

| Papel | Nome | Status | Data | Comentários |
| ----- | ---- | ------ | ---- | ----------- |
| Tech Lead | TBD | ⏳ Pending | — | — |
| Product / Solicitante | TBD | ⏳ Pending | — | Validar decisões #1–#5 |
| Segurança | N/A V1 local | — | — | Revisar antes de distribuição ampla |

**Critérios para aprovar**
- [x] Seções obrigatórias completas
- [x] Segurança documentada (incluindo limitação do login fixo)
- [x] Riscos e mitigações
- [x] Questões 1–5 resolvidas
- [ ] Questão 6 (owners/epic) ou aceite explícito de TBD
- [ ] Estimativa e owners preenchidos

**Próximos passos após aprovação**
1. Confirmar com solicitante as decisões #1–#5 (ou pedir ajuste)
2. Preencher Tech Lead / time / epic (#6)
3. Atribuir owners em TASK-01 e TASK-02
4. Executar **TASK-01** ([`docs/tasks/TASK-01-input.md`](tasks/TASK-01-input.md))
5. Após aceite da TASK-01, executar **TASK-02** ([`docs/tasks/TASK-02-visualizacao-dashboards.md`](tasks/TASK-02-visualizacao-dashboards.md))
