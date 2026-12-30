# Cadastro rápido de despesa de cartão Specification

**Approved**: 2026-12-30 - user: "aprovo"
**Scope tier:** Medium  
**Depends on:** tela Controle (`/month`), `expenses.create`, AD-001…AD-004

## Problem Statement

Na tela Controle, cadastrar despesa de cartão abre um modal. Em mês com muitas despesas, abrir e fechar o modal a cada item deixa o cadastro lento. O cadastro rápido lança categoria, descrição e valor na própria fatura, em sequência.

## Goals

- [ ] Na fatura do cartão selecionado, o usuário cadastra várias despesas seguidas pela linha, só com categoria, descrição e valor
- [ ] Cada Enter com os obrigatórios preenchidos grava a despesa de cartão daquele cartão e abre outra linha vazia
- [ ] Concluir esconde a linha e devolve o +
- [ ] O modal de criação de despesa de cartão deixa de existir
- [ ] Despesa simples permanece como hoje

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Cadastro rápido de despesa simples | user: "vamos fazer a feature somente para despesa de cartões, esquece a despesa simples. A despesa simples fica como está hoje" |
| Cadastro na linha da lista da esquerda | user: "Não será feito o cadastro desse linha no momento" |
| Edição inline de despesa já gravada | user: "Sim. Só o modal de criação some; o de edição permanece (Recomendado: é onde se ajusta recorrente e cor)" |
| Importação CSV | Já existe; fora deste pedido |
| Recorrência e cor da linha na criação rápida | user: "Recorrente = não; cor da linha = nenhuma. Ajuste depois na edição pelo modal (Recomendado)" |
| Modal de criação de despesa de cartão | user: "vamos remover o modal de cadastro. Não irá mais existir o modal de cadastro" |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Gravar a linha rápida como despesa simples, ou em cartão diferente do selecionado | QEXP-05 |
| N2 | Gravar sem categoria, sem descrição, ou com valor menor ou igual a zero | QEXP-09, QEXP-10, QEXP-11 |
| N3 | Criar duas despesas iguais por um duplo Enter ou duplo clique | QEXP-13 |
| N4 | Perder o que já foi digitado na linha se a gravação falhar | QEXP-12 |

## External behavior

None - o cadastro usa só o SQLite local e o IPC já existente de `expenses.create`; nenhum terceiro é chamado.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| Data da despesa de cartão | Sem data na linha; `expenses.create` recebe `yearMonth` da tela e resolve a data como hoje | Código atual em `resolveCreateDate` | código |
| Categorias da linha | Só categorias ativas, a mesma lista do modal atual | `categories.list` já omite `deletedAt` | código |
| Falha de `expenses.create` | Mantém o rascunho e mostra `result.error.message` | Padrão atual da tela Controle | código |
| Largura da janela | A mesma janela desktop já usada na tela Controle | App Electron; sem captura nova | código |
| Lista longa da fatura | A lista continua rolando como hoje; a linha de cadastro permanece alcançável | Comportamento atual da fatura | código |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 modal na criação: "both" / "Manter os dois: linha para o dia a dia e modal para cadastro completo" - superseded by Q9; Out of Scope
- Q2 padrões e escopo: "vamos fazer a feature somente para despesa de cartões, esquece a despesa simples. A despesa simples fica como está hoje" - Out of Scope, QEXP-22
- Q3 gravar e seguir: "Enter grava, salva e cria uma nova linha com os campos. Qualquer dúvida pergunte" - QEXP-05, QEXP-08
- Q4 quando a linha aparece: "Ter um botão de + geral, para sempre que clicar aparecer a linha, e o enter sempre mostra outra linha, caso os campos obrigatórios sejam preenchidos. Quando não quiser mais adicionar, um botão de concluir, para desaparecer a linha e voltar o botão de +" - QEXP-01, QEXP-08, QEXP-14
- Q5 lista da esquerda: "Não será feito o cadastro desse linha no momento" - Out of Scope
- Q6 fatura paga: "allow" / "Continuar permitido, como o modal de hoje" - QEXP-21
- Q7 o que nunca pode acontecer: "wrong_type, wrong_card, invalid_saved, duplicate, lose_draft, paid_total" - QEXP-05, QEXP-09, QEXP-10, QEXP-11, QEXP-12, QEXP-13; paid_total retirado em Q8
- Q8 fatura paga vs total: "allow_and_change_total" / "Pode cadastrar em fatura paga, e o total dessa fatura muda (igual ao modal de hoje). Retiro a regra de nunca alterar o total" - QEXP-21
- Q9 acesso ao modal de criação: "vamos remover o modal de cadastro. Não irá mais existir o modal de cadastro" - QEXP-03, Out of Scope
- Q10 padrões do cartão: "not_recurring_no_color" / "Recorrente = não; cor da linha = nenhuma. Ajuste depois na edição pelo modal (Recomendado)" - QEXP-05, QEXP-04
- Q11 Enter incompleto: "block_keep_draft_show_error" / "Não grava, a linha permanece com o que já foi digitado, e a tela mostra o que falta (Recomendado)" - QEXP-09, QEXP-10, QEXP-11
- Q12 nova linha após Enter: "empty_focus_category" / "Vazia: categoria, descrição e valor em branco. Foco na categoria (Recomendado)" - QEXP-08
- Q13 Concluir com rascunho: "save_if_complete_else_ask" / "Se os obrigatórios estiverem preenchidos, grava e fecha. Se estiver vazia, só fecha. Se estiver parcial, não fecha e mostra o que falta (Recomendado)" - QEXP-14, QEXP-15, QEXP-16, QEXP-17
- Q14 foco ao clicar +: "description" / "Descrição" - QEXP-01
- Q15 troca com rascunho: "block_until_conclude" / "Não troca enquanto a linha estiver aberta. A tela pede para concluir ou limpar antes (Recomendado: evita lançar no cartão ou mês errado)" - QEXP-18, QEXP-19
- Q16 modal de edição: "edit_modal_yes" / "Sim. Só o modal de criação some; o de edição permanece (Recomendado: é onde se ajusta recorrente e cor)" - QEXP-04, Out of Scope
- Q17 textos de campo faltando: "three_messages" / "\"Informe a categoria\", \"Informe a descrição\" e \"Informe um valor maior que zero\", um de cada vez, na ordem categoria → descrição → valor (Recomendado)" - QEXP-09, QEXP-10, QEXP-11, QEXP-17
- Q18 texto do bloqueio: "conclude_or_clear" / "\"Conclua o cadastro da linha antes de trocar de cartão ou de mês\" (Recomendado)" - QEXP-18, QEXP-19, QEXP-20
- Q19 Importar CSV com a linha aberta: "block_csv" / "Não abre a importação, mantém o rascunho e mostra o mesmo aviso de concluir a linha antes (Recomendado)" - QEXP-20

## User Stories

### P1: Abrir e encerrar a linha ⭐ MVP

**User Story**: As a usuário na tela Controle, I want abrir uma linha de cadastro na fatura do cartão so that eu começo a lançar sem modal.

**Why P1**: Sem a linha, o cadastro rápido não existe.

**Acceptance Criteria**:

1. **QEXP-01** WHEN o usuário aciona o + da fatura do cartão selecionado THEN the system SHALL mostrar uma linha com os campos categoria, descrição e valor, ocultar esse +, mostrar Concluir e focar o campo descrição
2. **QEXP-02** WHILE nenhum cartão está selecionado the system SHALL manter o painel direito sem a linha de cadastro rápido
3. **QEXP-03** WHILE a tela Controle está aberta the system SHALL NOT mostrar modal de criação de despesa de cartão
4. **QEXP-04** WHEN o usuário clica numa despesa de cartão já gravada THEN the system SHALL abrir o modal de edição atual dessa despesa
5. **QEXP-22** WHEN o usuário aciona + Despesa simples THEN the system SHALL abrir o modal atual de despesa simples
6. **QEXP-23** WHILE a linha de cadastro rápido está visível the system SHALL aceitar nessa linha somente categoria, descrição e valor

**Independent Test**: Selecionar um cartão, clicar +, ver a linha com os três campos e o foco na descrição; + Despesa simples ainda abre o modal; clicar numa despesa de cartão gravada ainda abre a edição.

### P1: Gravar com Enter ⭐ MVP

**User Story**: As a usuário com a linha aberta, I want gravar com Enter e seguir na próxima linha so that eu cadastro várias despesas seguidas.

**Why P1**: É o ganho de velocidade do pedido.

**Acceptance Criteria**:

7. **QEXP-05** WHEN a linha tem categoria escolhida, descrição com pelo menos 1 caractere após trim e valor numérico maior que 0, e o usuário pressiona Enter THEN the system SHALL criar uma despesa `type=card` com o `cardId` do cartão selecionado, o `yearMonth` da tela, `recurring=false`, `rowColor=null` e `paid=false`
8. **QEXP-06** WHEN essa criação por Enter conclui com sucesso THEN the system SHALL mostrar a nova despesa na fatura do cartão selecionado
9. **QEXP-07** WHEN essa criação por Enter conclui com sucesso THEN the system SHALL atualizar o total da fatura e os indicadores do mês para incluir o novo valor
10. **QEXP-08** WHEN essa criação por Enter conclui com sucesso THEN the system SHALL substituir o rascunho por uma nova linha com categoria, descrição e valor vazios e focar o campo categoria
11. **QEXP-09** IF o usuário pressiona Enter e a categoria está vazia THEN the system SHALL não criar despesa, manter o rascunho e mostrar "Informe a categoria"
12. **QEXP-10** IF o usuário pressiona Enter, a categoria está preenchida e a descrição após trim está vazia THEN the system SHALL não criar despesa, manter o rascunho e mostrar "Informe a descrição"
13. **QEXP-11** IF o usuário pressiona Enter, categoria e descrição estão válidas e o valor está ausente, não é número ou é menor ou igual a 0 THEN the system SHALL não criar despesa, manter o rascunho e mostrar "Informe um valor maior que zero"
14. **QEXP-12** IF `expenses.create` falha ao gravar a linha THEN the system SHALL manter categoria, descrição e valor digitados e mostrar a mensagem de erro retornada
15. **QEXP-13** WHILE uma gravação da linha está em andamento the system SHALL ignorar novo Enter e novo Concluir
16. **QEXP-21** WHEN a fatura do cartão selecionado está paga e a criação rápida grava com sucesso THEN the system SHALL atualizar o total dessa fatura para incluir o novo valor

**Independent Test**: Com a linha aberta, Enter incompleto mostra a primeira mensagem faltante e não grava; Enter completo grava, atualiza o total e abre linha vazia com foco na categoria; segundo Enter durante a gravação não duplica.

### P1: Concluir o cadastro ⭐ MVP

**User Story**: As a usuário, I want encerrar o cadastro rápido com Concluir so that a fatura volta ao estado de leitura.

**Why P1**: Sem Concluir, a linha e o + não fecham o ciclo pedido.

**Acceptance Criteria**:

17. **QEXP-14** WHEN o usuário aciona Concluir e categoria, descrição e valor estão vazios THEN the system SHALL ocultar a linha, ocultar Concluir e mostrar o +
18. **QEXP-15** WHEN o usuário aciona Concluir e a linha tem categoria escolhida, descrição com pelo menos 1 caractere após trim e valor numérico maior que 0 THEN the system SHALL criar a despesa com as mesmas regras de QEXP-05
19. **QEXP-16** WHEN essa criação por Concluir conclui com sucesso THEN the system SHALL ocultar a linha, ocultar Concluir e mostrar o +
20. **QEXP-17** IF o usuário aciona Concluir e a linha está parcial THEN the system SHALL não ocultar a linha, manter o rascunho e mostrar a primeira mensagem faltante na ordem "Informe a categoria", "Informe a descrição", "Informe um valor maior que zero"

**Independent Test**: Concluir com linha vazia devolve o +; Concluir com linha completa grava e devolve o +; Concluir com só a descrição preenchida mantém a linha e mostra "Informe a categoria".

### P1: Não trocar de contexto com a linha aberta ⭐ MVP

**User Story**: As a usuário com a linha aberta, I want que cartão e mês fiquem travados so that o rascunho não vai para o lugar errado.

**Why P1**: Trocar no meio do lançamento grava no cartão ou mês errado.

**Acceptance Criteria**:

21. **QEXP-18** WHILE a linha de cadastro rápido está visível, WHEN o usuário clica em outro cartão THEN the system SHALL manter o cartão selecionado, manter o rascunho e mostrar "Conclua o cadastro da linha antes de trocar de cartão ou de mês"
22. **QEXP-19** WHILE a linha de cadastro rápido está visível, WHEN o usuário aciona mês anterior ou mês seguinte THEN the system SHALL manter o mês atual, manter o rascunho e mostrar "Conclua o cadastro da linha antes de trocar de cartão ou de mês"
23. **QEXP-20** WHILE a linha de cadastro rápido está visível, WHEN o usuário aciona Importar CSV THEN the system SHALL não abrir o modal de importação, manter o rascunho e mostrar "Conclua o cadastro da linha antes de trocar de cartão ou de mês"

**Independent Test**: Com a linha aberta e um rascunho parcial, clicar noutro cartão, mudar o mês ou clicar Importar CSV não troca o contexto e mantém o digitado.

---

## Implicit-requirement sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | QEXP-09, QEXP-10, QEXP-11, QEXP-17 |
| Failure / partial-failure | QEXP-12 |
| Idempotency / duplicate | QEXP-13 |
| State-transition integrity | QEXP-01, QEXP-14, QEXP-18, QEXP-19 |
| Remaining dimensions | N/A for this scope: auth continua o gate IPC atual; sem TTL; sem terceiro; sem observabilidade nova |

## Sources

- Pedido inicial na conversa — cadastro rápido na tela Controle; recorte posterior: só cartão
- Tela atual: `src/app/features/month/month-page.component.ts`, `src/app/features/month/expense-create-modal.component.ts`
- Sem captura de desenho; critérios descrevem o que o usuário vê e faz, não o layout
