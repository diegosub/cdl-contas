# Cadastro rápido de despesa de cartão Design

**Spec**: `.specs/features/cadastro-rapido-cartao/spec.md`
**Context**: `.specs/features/cadastro-rapido-cartao/context.md`
**Status**: Draft
**Reviewed**: review.md

---

## Architecture Overview

A tela Controle continua dona da fatura. O `+ Despesa` deixa de abrir o modal de criação e passa a abrir uma linha na própria fatura. As regras da linha (abrir, validar, montar o payload, concluir, travar cartão/mês/CSV, ignorar gravação duplicada) vivem em `shared/quick-card-expense.ts`, sem Angular e sem IPC. A página só desenha o estado, chama `expenses.create` e recarrega fatura e indicadores como hoje.

O modal `app-expense-create-modal` permanece para despesa simples (criar e editar) e para editar despesa de cartão. Criação de cartão pelo modal deixa de ter caminho na tela.

```mermaid
sequenceDiagram
    actor U as Usuario
    participant P as MonthPage
    participant R as quick-card-expense
    participant API as expenses.create
    participant S as ExpenseService

    U->>P: + Despesa
    P->>R: openLine()
    R-->>P: linha aberta, foco descricao
    U->>P: Enter
    P->>R: submitEnter(draft)
    alt rascunho incompleto
        R-->>P: manter rascunho, mensagem
    else rascunho completo
        R-->>P: payload type=card
        P->>API: create(payload)
        API->>S: create
        S-->>API: despesa
        API-->>P: ok
        P->>R: afterEnterSave()
        R-->>P: linha vazia, saving falso, foco categoria
        P->>P: refresh fatura e indicadores
    end
```

A data continua resolvida no main: o payload leva `yearMonth` da tela e omite `date`, e `ExpenseService.resolveCreateDate` aplica a janela do ciclo (`electron/main/services/expense.service.ts:339`).

---

## Code Reuse Analysis

### Existing Components to Leverage

| Component | Location | How to Use |
| --------- | -------- | ---------- |
| Tela Controle | `src/app/features/month/month-page.component.ts` | Hospeda a linha, o +, Concluir, o bloqueio de cartão/mês/CSV e o `refresh()` após gravar |
| Modal de despesa | `src/app/features/month/expense-create-modal.component.ts` | Continua para simples e para edição; deixa de ser aberto em modo criação de cartão |
| `ExpensesApi.create` | `src/app/core/api/expenses.api.ts` | Único caminho de gravação da linha |
| `ExpenseService.create` | `electron/main/services/expense.service.ts` | Persiste `type=card`, resolve data por `yearMonth`, força `paid=false` em cartão |
| `CategoriesApi.list` | `src/app/core/api/categories.api.ts` | A página já carrega categorias ativas em `loadCategories()` |
| Totais da fatura e do mês | `loadStatement()` / `refresh()` | Depois do create ok, o mesmo recarregamento que o modal usa em `onExpenseSaved()` |

### Integration Points

| System | Integration Method |
| ------ | ------------------ |
| IPC `expenses.create` | Payload montado por `shared/quick-card-expense.ts`; sessão e validação de domínio seguem AD-002 e AD-004 |
| SQLite | Sem schema novo; `ExpenseService.create` já grava cartão |
| Vitest | Testes do módulo puro em `electron/main/domain/quick-card-expense.spec.ts`, no include atual `electron/main/**/*.spec.ts` |

---

## Components

### quick-card-expense

- **Purpose**: Máquina de estado e regras da linha, testável sem UI.
- **Location**: `shared/quick-card-expense.ts`
- **Interfaces**:
  - `openLine(): QuickLineState` — linha visível, rascunho vazio, foco `description` (QEXP-01)
  - `classifyDraft(draft): 'empty' \| 'partial' \| 'complete'`
  - `missingMessage(draft): string \| null` — primeira falta na ordem categoria, descrição, valor (QEXP-09, QEXP-10, QEXP-11, QEXP-17)
  - `buildCreateInput(draft, cardId, yearMonth): ExpenseCreateInput` — `type=card`, `cardId` recebido, `yearMonth`, `recurring=false`, `rowColor=null`, `paid=false`, descrição com trim, `amount` convertido do texto do campo (QEXP-05)
  - `beginSave(state): QuickLineState \| 'ignored'` — se `saving` já é verdadeiro, ignora (QEXP-13)
  - `saveFailed(state, message): QuickLineState` — mantém o rascunho, zera `saving` e mostra a mensagem do IPC (QEXP-12)
  - `afterEnterSave(state): QuickLineState` — troca o rascunho por um vazio, zera `saving`, foco `category` (QEXP-08)
  - `conclude(state): 'close' \| 'save' \| 'blocked'` — vazio fecha; completo grava; parcial bloqueia (QEXP-14, QEXP-15, QEXP-17)
  - `afterConcludeSave(): QuickLineState` — linha fechada e `saving` falso (QEXP-16)
  - `contextChange(state): { allowed: boolean, message: string \| null }` — com linha aberta, recusa e devolve `Conclua o cadastro da linha antes de trocar de cartão ou de mês` (QEXP-18, QEXP-19, QEXP-20)
- **Dependencies**: tipo `ExpenseCreateInput` em `shared/ipc/contracts.ts`
- **Reuses**: mensagens e defaults da spec; nenhum serviço novo

`QuickLineState` é o tipo único da seção Data Models: `open`, `draft`, `saving`, `message` e `focus`. `draft.amount` guarda o texto digitado no campo, inclusive vazio e valor não numérico. A linha só aceita categoria, descrição e valor (QEXP-23).

### MonthPageComponent

- **Purpose**: Mostrar a linha na fatura selecionada e aplicar o resultado da máquina.
- **Location**: `src/app/features/month/month-page.component.ts`
- **Interfaces**:
  - `+ Despesa` chama `openLine` quando há cartão selecionado
  - Enter e Concluir passam pelo módulo; create só ocorre com payload completo
  - `selectCard`, `prevMonth`, `nextMonth`, `openImportModal`, `payCard` e `unpayCard` consultam `contextChange` antes de mudar cartão, mês ou abrir o CSV
  - `openEditCard` continua abrindo o modal com rascunho (QEXP-04)
  - `openSimpleModal` continua abrindo o modal simples (QEXP-22)
- **Dependencies**: `ExpensesApi`, `CategoriesApi`, `quick-card-expense`
- **Reuses**: `refresh()`, `loadStatement()`, lista de categorias já carregada, `error()` da página para a mensagem da linha

Sem cartão selecionado, o painel direito segue em `Selecione um cartão para ver a fatura` e a linha não existe (QEXP-02).

`openCardModal()` deixa de ser chamado. O template do modal só abre quando `modalMode()` é `simple`, ou quando `modalMode()` é `card` e `editingDraft()` não é nulo (QEXP-03).

### ExpenseCreateModalComponent

- **Purpose**: Criar despesa simples e editar simples ou cartão.
- **Location**: `src/app/features/month/expense-create-modal.component.ts`
- **Interfaces**: as atuais de edição e de criação simples
- **Dependencies**: as atuais
- **Reuses**: o componente inteiro; o modo criação de cartão fica sem chamador na tela Controle

---

## Data Models

Nenhuma tabela nova. O rascunho da linha é só estado de tela:

```typescript
type QuickLineDraft = {
  categoryId: string;
  description: string;
  amount: string;
};

type QuickLineState = {
  open: boolean;
  draft: QuickLineDraft;
  saving: boolean;
  message: string | null;
  focus: 'description' | 'category' | null;
};
```

O create enviado ao IPC:

```typescript
{
  yearMonth: string;
  categoryId: string;
  description: string; // trim
  amount: number;
  recurring: false;
  paid: false;
  type: 'card';
  cardId: string;
  rowColor: null;
}
```

---

## Error Handling

A ordem antes de qualquer IPC é: linha aberta, `saving` falso, `missingMessage` nulo, então `beginSave`, então `expenses.create`. `saving` permanece verdadeiro desde `beginSave` até o rascunho ser trocado ou a linha fechada. Falha do IPC chama `saveFailed` e não limpa o rascunho. Sucesso de Enter chama `afterEnterSave` primeiro (rascunho vazio e `saving` falso) e só então `refresh()`. Sucesso de Concluir chama `afterConcludeSave` primeiro e só então `refresh()`. Assim um segundo Enter ou Concluir durante o recarregamento não regrava o rascunho já salvo.

Categoria, descrição e valor inválidos nunca chegam ao IPC. O main ainda valida valor, categoria ativa e cartão; se isso falhar, a linha trata como QEXP-12.

---

## Must never

| # | Mechanism |
| --- | --- |
| N1 | `buildCreateInput` fixa `type: 'card'` e o `cardId` do cartão selecionado na página. Com a linha aberta, `contextChange` impede `selectCard`, `prevMonth`, `nextMonth`, `payCard` e `unpayCard`, então o rascunho não muda de dono. |
| N2 | `missingMessage` / `classifyDraft` leem `draft.amount` como texto e recusam categoria vazia, descrição vazia após trim e valor ausente, não numérico ou `<= 0` antes de `expenses.create`. |
| N3 | `beginSave` marca `saving`. Enter e Concluir seguintes devolvem `ignored` até `afterEnterSave`, `afterConcludeSave` ou `saveFailed`. No sucesso, o rascunho completo sai da linha antes de `refresh()`. |
| N4 | `saveFailed` conserva `draft.categoryId`, `draft.description` e `draft.amount` e só troca `message` e `saving`. |

---

## Risks & Concerns

| Concern | Location (file:line) | Impact | Mitigation |
| ------- | -------------------- | ------ | ---------- |
| `month-page.component.ts` já concentra fatura, modal, CSV e indicadores | `src/app/features/month/month-page.component.ts:887` | A linha aumenta um arquivo já grande | Regras da linha ficam em `shared/quick-card-expense.ts`; a página só liga eventos e template |
| `prevMonth` / `nextMonth` zeram o cartão selecionado | `src/app/features/month/month-page.component.ts:929` | Trocar o mês com a linha aberta perderia o contexto do rascunho | `contextChange` bloqueia mês e cartão enquanto `open` |
| `openImportModal` não olha rascunho | `src/app/features/month/month-page.component.ts:1088` | CSV abriria por cima da linha | `openImportModal` consulta `contextChange` antes de abrir |
| `payCard` / `unpayCard` selecionam o cartão pago | `src/app/features/month/month-page.component.ts:1026` | Com a linha aberta, pagar outro cartão mudaria o `cardId` do rascunho | Os dois consultam `contextChange` e, com a linha aberta, não pagam nem trocam o cartão |
| Vitest só inclui `electron/main/**/*.spec.ts` | `vitest.config.ts:5` | Teste colocado em `shared/` não rodaria | Spec do módulo em `electron/main/domain/quick-card-expense.spec.ts`, importando `shared/` |
| Angular hoje importa `shared/` quase só como tipo | `tsconfig.app.json:8` | Import de valor precisa entrar no bundle | `tsconfig.app.json` já inclui `shared/**/*.ts`; a página importa as funções |
| Criação de cartão no modal ainda existe no componente | `src/app/features/month/expense-create-modal.component.ts:412` | Um chamador residual reabriria o modal | A página só abre o modal de cartão com `editingDraft` preenchido |
| A tela Angular não tem runner de componente | `vitest.config.ts:5` | Critério só de tela não entra no Vitest | Regras da linha em `shared/quick-card-expense.ts` com teste em `electron/main/domain/`; a caminhada na tela Controle cobre o que o usuário vê |

---

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Onde as regras da linha rodam | `shared/quick-card-expense.ts` | Validação, payload, duplicata e bloqueio mudam o que a tela faz; o Vitest do repo alcança `shared/` a partir de `electron/main/domain/` |
| Persistência | `expenses.create` já existente | Sem canal IPC novo; data, `paid=false` de cartão e totais já saem do main |
| Modal | Manter o componente; cortar só a abertura de criação de cartão | Edição de cartão e despesa simples continuam no modal |
| Teste de UI Angular | Nenhum runner novo | O repo não tem teste de componente; a prova automática é o módulo puro e o create no service; a tela entra na caminhada |
