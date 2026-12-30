# Valor decimal e cancelar linha na Controle Design

**Spec**: `.specs/features/controle-valor-decimal-cancelar-linha/spec.md`
**Context**: `.specs/features/controle-valor-decimal-cancelar-linha/context.md`
**Status**: Draft
**Reviewed**: review.md

---

## Architecture Overview

O valor digitado na linha de cartão e no modal de nova despesa simples passa por um parser puro em `shared/expense-amount.ts`. O parser aceita só a gramática de CTRL-01 a CTRL-10 e devolve o número que `expenses.create` já grava. A linha continua em `shared/quick-card-expense.ts`: `missingMessage` e `buildCreateInput` leem o texto com esse parser. O clique fora da linha também é regra desse módulo: cancela o rascunho, não grava e não deixa mensagem. A página Controle classifica o alvo do clique, aplica o cancelamento e deixa o clique seguir o handler atual. O bloqueio `contextChange` sai do caminho de cartão, mês, CSV, pagar e estornar.

O modal de edição permanece com `type="number"` e `Number(this.amount)`. Entrada, Limite e CSV ficam como estão. `parseBrAmount` do CSV não muda: ele aceita só vírgula e sinal negativo, fora da gramática desta feature.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant P as MonthPage
    participant A as expense-amount
    participant R as quick-card-expense
    participant M as ExpenseCreateModal
    participant API as expenses.create

    U->>P: Enter na linha com 10,50
    P->>R: missingMessage / buildCreateInput
    R->>A: parseExpenseAmount("10,50")
    A-->>R: 10.5
    R-->>P: payload amount 10.5
    P->>API: create(payload)

    U->>P: clique fora da linha
    P->>R: outsideClick(state, inside=false)
    R-->>P: linha fechada, rascunho vazio, sem mensagem
    P->>P: o mesmo clique segue selectCard, mes, CSV, pagar ou o handler do alvo

    U->>M: Criar despesa simples com 10,50
    M->>A: parseExpenseAmount("10,50")
    A-->>M: 10.5
    M->>API: create amount 10.5
```

Ordem no clique fora: a página decide se o alvo é interno (CTRL-21). Com a linha aberta e `saving` falso, `outsideClick` fecha a linha antes do handler do alvo. Com `saving` verdadeiro, o listener de captura chama `preventDefault` e `stopPropagation` no clique fora, então nenhum handler, `routerLink` ou logout segue, e a gravação continua (CTRL-23). Concluir não passa por `outsideClick` (CTRL-22).

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| Regras da linha | `shared/quick-card-expense.ts` | Trocar `Number(draft.amount.trim())` pelo parser; acrescentar o cancelamento por clique fora; aposentar o bloqueio de `contextChange` |
| Tela Controle | `src/app/features/month/month-page.component.ts` | Ouvir o clique, classificar o alvo, cancelar e deixar `selectCard`, mês, CSV, pagar, estornar, `openSimpleModal` e `openEditCard` seguirem |
| Modal de despesa | `src/app/features/month/expense-create-modal.component.ts` | Só a criação simples lê o valor como texto e usa o parser; edição continua no campo numérico atual |
| `ExpensesApi.create` | `src/app/core/api/expenses.api.ts` | Continua o único caminho de gravação; o payload já leva `amount: number` |
| `ExpenseService.create` | `electron/main/services/expense.service.ts` | Continua recusando `amount <= 0`; não interpreta texto |
| Testes da linha | `electron/main/domain/quick-card-expense.spec.ts` | Os casos QEXP de valor com ponto seguem válidos; QEXP-18, QEXP-19 e QEXP-20 passam a afirmar o cancelamento desta spec |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| IPC `expenses.create` | Sem canal novo. Linha e modal enviam o número já parseado. AD-001, AD-002 e AD-004 permanecem |
| SQLite | Sem schema novo |
| Vitest | Parser e regras da linha em `electron/main/domain/*.spec.ts`, importando `shared/` |

---

## Components

### expense-amount

- **Purpose**: Interpretar o texto do valor de um cadastro novo.
- **Location**: `shared/expense-amount.ts`
- **Interfaces**:
  - `parseExpenseAmount(raw: string): number | null` — trim; aceita inteiro ou um único separador (`.` ou `,`) com 1 ou 2 casas; devolve o número; qualquer outro texto devolve `null`
- **Dependencies**: nenhuma
- **Reuses**: a regra de trim já usada em `missingMessage`

Gramática depois do trim: `^\d+([.,]\d{1,2})?$`. A vírgula vira ponto só na conversão. `10,50` e `10.50` devolvem `10.5`. `1.234,56`, `10,50.1`, `10.`, `10,`, três casas, texto vazio, zero e negativo devolvem `null` ou um número que a regra de `> 0` ainda recusa. O parser não aceita milhar, sinal, nem os dois separadores juntos.

### quick-card-expense

- **Purpose**: Validar a linha, montar o create e cancelar o rascunho no clique fora.
- **Location**: `shared/quick-card-expense.ts`
- **Interfaces**:
  - `missingMessage(draft): string | null` — categoria, descrição e valor; valor inválido ou `<= 0` continua `"Informe um valor maior que zero"` (CTRL-07)
  - `buildCreateInput(draft, cardId, yearMonth): ExpenseCreateInput` — `amount` sai de `parseExpenseAmount`; só é chamado com rascunho completo
  - `classifyDraft` / `conclude` — usam o mesmo `missingMessage`, então Concluir completo aceita vírgula (CTRL-22)
  - `outsideClick(state, inside: boolean): QuickLineState | 'ignored'` — linha fechada ou alvo interno: `'ignored'`; `saving`: `'ignored'`; senão devolve o mesmo estado fechado de `afterConcludeSave` (CTRL-11, CTRL-12, CTRL-21, CTRL-23)
  - `contextChange` deixa de bloquear. Cartão, mês, CSV, pagar e estornar não consultam mais essa recusa
- **Dependencies**: `parseExpenseAmount`, `ExpenseCreateInput`
- **Reuses**: `afterConcludeSave` como estado fechado do cancelamento; `beginSave` / `saving` já existentes

`QuickLineDraft.amount` continua string. O cancelamento não chama IPC e não altera despesas já gravadas.

### MonthPageComponent

- **Purpose**: Ligar o clique da tela à regra de cancelamento e manter o uso normal depois dele.
- **Location**: `src/app/features/month/month-page.component.ts`
- **Interfaces**:
  - Listener de `click` em fase de captura no documento, ativo enquanto a página Controle existe
  - Alvo interno: `.quick-expense-line`, a mensagem da linha e o botão Concluir (CTRL-21)
  - Qualquer outro alvo, com a linha aberta, chama `outsideClick` antes dos handlers da página
  - `selectCard`, `prevMonth`, `nextMonth`, `openImportModal`, `payCard`, `unpayCard`, `openSimpleModal` e `openEditCard` deixam de chamar `allowQuickLineContextChange`
  - Com `saving` verdadeiro, o listener de captura para o clique fora com `preventDefault` e `stopPropagation`, de modo que navegação do shell, logout, excluir, marcar paga, editar, trocar categoria, Entrada, Limite e os handlers da página não rodam (CTRL-23)
- **Dependencies**: `quick-card-expense`, APIs atuais
- **Reuses**: os handlers atuais, que já executam a troca de cartão, mês, CSV, pagar, estornar, modal simples e edição

A linha, a mensagem e Concluir não cancelam. Clique no shell, em área vazia, no cartão já selecionado, em excluir, em Entrada ou Limite cancela a linha e o clique segue. `payCard` e `unpayCard` continuam com `stopPropagation`; a captura no documento vê o clique antes disso. Enquanto `saving` é verdadeiro, esse mesmo listener de captura interrompe o clique fora antes de qualquer um desses alvos.

### ExpenseCreateModalComponent

- **Purpose**: Aceitar ponto ou vírgula só na criação de despesa simples.
- **Location**: `src/app/features/month/expense-create-modal.component.ts`
- **Interfaces**:
  - Criação simples (`mode() === 'simple' && !isEdit()`): o campo Valor é `type="text"` `inputmode="decimal"` e guarda string
  - `save` nesse modo chama `parseExpenseAmount`; `null` ou valor `<= 0` não chama `expenses.create` e mostra em `error()` o texto já usado pelo serviço, `O valor deve ser um número maior que zero` (CTRL-08)
  - Criar e Salvar e novo usam o mesmo `save`
  - Edição simples ou de cartão permanece `type="number"` e `Number(this.amount)`
- **Dependencies**: `parseExpenseAmount`, `ExpensesApi`
- **Reuses**: o restante do formulário, `saving` e o canal `error()`

`type="number"` no Chromium não deixa a vírgula entrar no campo. Por isso só a criação simples troca o tipo do input.

---

## Data Models

Nenhuma tabela nova. O create continua com `amount: number`.

```typescript
// shared/expense-amount.ts
parseExpenseAmount(raw: string): number | null

// linha, já existente
type QuickLineDraft = {
  categoryId: string;
  description: string;
  amount: string;
};
```

No modal de criação simples, o valor do campo passa a ser string até o parse. Na edição, continua number.

---

## Error Handling

Linha: `missingMessage` usa o parser. Texto recusado não chega a `expenses.create`. Falha do IPC continua QEXP-12.

Modal de criação simples: parse antes de `saving.set(true)` e antes do IPC. Recusa fica no `error()` do modal e o rascunho permanece. Falha do IPC continua mostrando `result.error.message`.

Clique fora: não há mensagem de cancelamento. A página zera só o estado da linha.

---

## Must never

| # | Mechanism |
| --- | --- |
| N1 | `parseExpenseAmount` é a única conversão de texto para número na linha e na criação simples. `buildCreateInput` e o `save` do modal enviam esse número. `10,50` e `10.50` viram o mesmo `10.5`. |
| N2 | `outsideClick` só devolve estado fechado. Não chama `buildCreateInput` nem `expenses.create`. Com `saving`, devolve `'ignored'`. |
| N3 | O estado fechado de `outsideClick` é `afterConcludeSave`: `open` falso, rascunho vazio, `message` nulo. Os handlers de cartão, mês, CSV, pagar e estornar deixam de gravar a mensagem de bloqueio. |
| N4 | Cancelar só chama `quickLine.set` com o estado fechado. Nenhum `expenses.delete` ou `expenses.update` entra nesse caminho. |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| `missingMessage` e `buildCreateInput` usam `Number(draft.amount.trim())` | `shared/quick-card-expense.ts:38`, `shared/quick-card-expense.ts:62` | `10,50` vira `NaN` e a linha recusa o valor | Os dois passam a usar `parseExpenseAmount` |
| Campo Valor do modal é `type="number"` | `src/app/features/month/expense-create-modal.component.ts:76` | A vírgula não entra no campo | Criação simples usa `type="text"`; edição permanece number |
| `contextChange` bloqueia cartão, mês, CSV, pagar e estornar | `shared/quick-card-expense.ts:105`, `src/app/features/month/month-page.component.ts:1245` | O clique fora hoje mostra mensagem e não executa a ação | Remover o bloqueio; o listener cancela e o handler atual segue |
| QEXP-18, QEXP-19 e QEXP-20 afirmam o bloqueio | `electron/main/domain/quick-card-expense.spec.ts:200` | A suíte antiga falha quando o bloqueio sai | Os testes desta feature reescrevem esses casos para CTRL-13, CTRL-14 e CTRL-15 |
| `parseBrAmount` aceita só vírgula e negativo | `electron/main/domain/invoice-csv.ts:154` | Reusar no cadastro aceitaria formato fora de CTRL-07 e mudaria o CSV | Parser novo em `shared/expense-amount.ts`; CSV intacto |
| `payCard` / `unpayCard` chamam `stopPropagation` | `src/app/features/month/month-page.component.ts:1109` | Listener em bolha na página não veria o clique | Listener em captura no documento |
| Clique durante `expenses.create` | `src/app/features/month/month-page.component.ts:1166` | Cancelar no meio do save, trocar o cartão do rascunho, navegar pelo shell ou disparar outra ação da tela | CTRL-23: com `saving`, o listener de captura para o clique fora; `outsideClick` devolve `'ignored'` |
| Vitest não cobre Angular | `vitest.config.ts:5` | Clique e campo do modal não entram no unitário | Parser, `missingMessage`, `buildCreateInput` e `outsideClick` no Vitest; a caminhada cobre a tela |
| `month-page.component.ts` já concentra a fatura | `src/app/features/month/month-page.component.ts:959` | O listener aumenta um arquivo grande | A regra de cancelar fica em `outsideClick`; a página só classifica o alvo |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Parser | `shared/expense-amount.ts`, gramática `^\d+([.,]\d{1,2})?$` | Linha e modal precisam da mesma conversão; `parseBrAmount` não aceita ponto e aceita negativo |
| Onde o clique fora é regra | `outsideClick` em `shared/quick-card-expense.ts` | Cancelar muda o estado da linha; o Vitest alcança `shared/` |
| Como a tela vê o clique | Captura de `click` no documento, só com a página Controle montada | CTRL-11 vale para qualquer alvo fora da linha, inclusive o shell; `stopPropagation` de pagar não pode esconder o clique |
| Bloqueio QEXP-18/19/20 | Removido nesta feature | A spec aprovada manda cancelar e executar o clique |
| Edição | Campo e `Number(this.amount)` atuais | Spec coloca o modal de edição fora de escopo |
| Mensagem do modal em valor inválido | `O valor deve ser um número maior que zero` | CTRL-08 manda não criar; o serviço já usa esse texto em `VALIDATION_AMOUNT` |
| Teste de UI | Nenhum runner novo | Convenção do repo: regra pura no Vitest, tela na caminhada com `SCONG_DB_PATH` |
