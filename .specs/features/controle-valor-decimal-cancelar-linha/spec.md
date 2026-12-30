# Valor decimal e cancelar linha na Controle Specification

**Approved**: 2026-12-30 - user: "siga, usando a squad1 para seguir o fluxo"
**Scope tier:** Medium  
**Depends on:** tela Controle (`/month`), cadastro rápido de cartão, modal de despesa simples, AD-001…AD-004

## Problem Statement

Na tela Controle, o cadastro de uma nova despesa recusa valor com vírgula. Quem lança no dia a dia precisa separar os centavos com ponto ou com vírgula. Na linha de cadastro de despesa de cartão, clicar fora hoje não cancela: a linha permanece e a troca de cartão, mês ou CSV fica bloqueada com mensagem.

## Goals

- [ ] Nova despesa de cartão na linha e nova despesa simples aceitam `10`, `10,5`, `10.50` e equivalentes com um único separador decimal
- [ ] `10,50` e `10.50` gravam o mesmo valor `10.5`
- [ ] Clicar fora da linha apaga o rascunho, não mostra mensagem e deixa o clique seguir o uso normal da tela
- [ ] Clicar fora nunca grava a despesa da linha

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| Modal de edição de despesa | user escolheu linha rápida e nova despesa simples; edição não é cadastro novo |
| Campos Entrada e Limite | Não são cadastro de despesa |
| Importação CSV | Já aceita vírgula em `parseBrAmount`; fora deste pedido |
| Botão Cancelar novo na linha | O pedido trata o clique fora como o cancelar |
| Tecla Escape | Não foi pedida |
| Separador de milhar (`1.234,56`) | user escolheu um único separador decimal, sem milhar |
| Cadastro rápido de despesa simples | Continua no modal atual |

---

## Must never

| # | Must never | Criterion |
| --- | --- | --- |
| N1 | Gravar um valor diferente do digitado por causa do separador | CTRL-01, CTRL-02, CTRL-05, CTRL-06 |
| N2 | Gravar a despesa ao clicar fora | CTRL-12 |
| N3 | Deixar a tela travada ou com mensagem depois de cancelar | CTRL-11, CTRL-13, CTRL-19 |
| N4 | Apagar ou alterar despesas já gravadas ao cancelar a linha | CTRL-20 |

## External behavior

None - o cadastro usa só o SQLite local e o IPC já existente de `expenses.create`; nenhum terceiro é chamado.

## Assumptions & Open Questions

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| Espaços no valor | Trim antes de interpretar; ` 10,50 ` vale `10.5` | `missingMessage` já faz trim | código |
| Mensagem de valor inválido na linha | Continua `"Informe um valor maior que zero"` | Texto já aprovado em QEXP-11 | código |
| Concluir | Permanece como hoje: vazia fecha, completa grava, parcial bloqueia | O pedido não altera Concluir | código |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 onde aceitar ponto ou vírgula: "Linha rápida do cartão e modal de nova despesa simples (Recomendado: os dois cadastros novos da Controle)" - CTRL-01, CTRL-02, CTRL-05, CTRL-06, Out of Scope
- Q2 formatos aceitos: "Inteiro, ou um separador decimal (ponto ou vírgula) com 1 ou 2 casas. Recusar milhar e os dois separadores juntos. Ex.: 10, 10,5, 10.50 (Recomendado)" - CTRL-01, CTRL-02, CTRL-03, CTRL-04, CTRL-05, CTRL-06, CTRL-07, CTRL-08, CTRL-09, CTRL-10
- Q3 clique fora em cartão, mês, CSV ou pagar: "Cancelar a linha sem mensagem e executar o clique (Recomendado: “continuar o uso do sistema normal”)" - CTRL-11, CTRL-13, CTRL-14, CTRL-15, CTRL-16, CTRL-17, CTRL-18, CTRL-19
- Q4 o que nunca pode acontecer: "Gravar um valor diferente do digitado por causa do separador; Gravar a despesa ao clicar fora; Deixar a tela travada ou com mensagem depois de cancelar; Apagar ou alterar despesas já gravadas ao cancelar a linha" - CTRL-01, CTRL-02, CTRL-05, CTRL-06, CTRL-11, CTRL-12, CTRL-13, CTRL-19, CTRL-20
- Q5 clique durante gravação: "Ignorar o clique fora até a gravação terminar (Recomendado: evita cancelar no meio do save e duplicar)" - CTRL-23
- Q6 o que não conta como clique fora: "Categoria, descrição, valor, a mensagem da linha e o botão Concluir (Recomendado)" - CTRL-21, CTRL-22

## User Stories

### P1: Aceitar ponto ou vírgula no valor da nova despesa ⭐ MVP

**User Story**: As a usuário na tela Controle, I want informar o valor com ponto ou vírgula so that eu lanço a despesa no formato que eu uso.

**Why P1**: Sem isso, `10,50` continua recusado no cadastro novo.

**Acceptance Criteria**:

1. **CTRL-01** WHEN a linha de cartão tem categoria, descrição e valor `10,50`, e o usuário pressiona Enter THEN the system SHALL criar a despesa de cartão com amount `10.5`
2. **CTRL-02** WHEN a linha de cartão tem categoria, descrição e valor `10.50`, e o usuário pressiona Enter THEN the system SHALL criar a despesa de cartão com amount `10.5`
3. **CTRL-03** WHEN a linha de cartão tem categoria, descrição e valor `10,5`, e o usuário pressiona Enter THEN the system SHALL criar a despesa de cartão com amount `10.5`
4. **CTRL-04** WHEN a linha de cartão tem categoria, descrição e valor `10`, e o usuário pressiona Enter THEN the system SHALL criar a despesa de cartão com amount `10`
5. **CTRL-05** WHEN o usuário cria uma despesa simples nova com valor `10,50` THEN the system SHALL gravar essa despesa com amount `10.5`
6. **CTRL-06** WHEN o usuário cria uma despesa simples nova com valor `10.50` THEN the system SHALL gravar essa despesa com amount `10.5`
7. **CTRL-07** IF o valor da linha de cartão é `1.234,56`, `10,50.1`, `10.`, `10,` ou tem mais de 2 casas decimais THEN the system SHALL não criar a despesa, manter o rascunho e mostrar `"Informe um valor maior que zero"`
8. **CTRL-08** IF o valor da nova despesa simples é `1.234,56`, `10,50.1`, `10.`, `10,` ou tem mais de 2 casas decimais THEN the system SHALL não criar a despesa
9. **CTRL-09** WHEN o usuário cria uma despesa simples nova com valor `10,5` THEN the system SHALL gravar essa despesa com amount `10.5`
10. **CTRL-10** WHEN o usuário cria uma despesa simples nova com valor `10` THEN the system SHALL gravar essa despesa com amount `10`

**Independent Test**: Na linha, Enter com `10,50` e com `10.50` grava `10.5`; no modal de despesa simples, Criar com `10,50` grava `10.5`; `1.234,56` não grava.

### P1: Clicar fora cancela a linha ⭐ MVP

**User Story**: As a usuário com a linha de cadastro aberta, I want clicar fora para cancelar so that eu volto a usar a tela sem concluir nem ver mensagem.

**Why P1**: É o segundo pedido: clique fora = cancelar, sem mensagem, uso normal.

**Acceptance Criteria**:

11. **CTRL-11** WHILE a linha de cadastro de cartão está visível, WHEN o usuário clica fora dessa linha THEN the system SHALL ocultar a linha, descartar categoria, descrição e valor, ocultar Concluir, mostrar o + e não mostrar mensagem
12. **CTRL-12** WHILE a linha de cadastro de cartão está visível, WHEN o usuário clica fora dessa linha THEN the system SHALL NOT criar despesa a partir do rascunho
13. **CTRL-13** WHILE a linha de cadastro de cartão está visível, WHEN o usuário clica em outro cartão THEN the system SHALL cancelar a linha como em CTRL-11 e selecionar esse cartão
14. **CTRL-14** WHILE a linha de cadastro de cartão está visível, WHEN o usuário aciona mês anterior ou mês seguinte THEN the system SHALL cancelar a linha como em CTRL-11 e trocar o mês
15. **CTRL-15** WHILE a linha de cadastro de cartão está visível, WHEN o usuário aciona Importar CSV THEN the system SHALL cancelar a linha como em CTRL-11 e abrir o modal de importação
16. **CTRL-16** WHILE a linha de cadastro de cartão está visível, WHEN o usuário aciona pagar ou estornar fatura THEN the system SHALL cancelar a linha como em CTRL-11 e executar esse pagar ou estornar
17. **CTRL-17** WHILE a linha de cadastro de cartão está visível, WHEN o usuário aciona + Despesa simples THEN the system SHALL cancelar a linha como em CTRL-11 e abrir o modal de nova despesa simples
18. **CTRL-18** WHILE a linha de cadastro de cartão está visível, WHEN o usuário clica numa despesa já gravada THEN the system SHALL cancelar a linha como em CTRL-11 e abrir a edição dessa despesa
19. **CTRL-19** WHEN o cancelamento por clique fora conclui THEN the system SHALL aceitar a próxima ação da tela Controle sem exigir recarregar a página
20. **CTRL-20** WHEN o usuário cancela a linha por clique fora THEN the system SHALL manter inalteradas as despesas já gravadas do mês
21. **CTRL-21** WHILE a linha de cadastro de cartão está visível, WHEN o usuário usa categoria, descrição, valor, a mensagem da linha ou Concluir THEN the system SHALL NOT tratar esse uso como clique fora
22. **CTRL-22** WHEN o usuário aciona Concluir THEN the system SHALL manter o comportamento atual: linha vazia fecha, linha completa grava e fecha, linha parcial permanece e mostra a primeira falta
23. **CTRL-23** WHILE a gravação da linha está em andamento, WHEN o usuário clica fora da linha THEN the system SHALL ignorar esse clique e manter a gravação em curso

**Independent Test**: Abrir a linha, preencher um rascunho, clicar noutro cartão: a linha some, sem mensagem, o outro cartão abre e nenhuma despesa nova aparece. Concluir parcial continua mostrando a falta.

---

## Implicit-requirement sweep

| Dimension | Resolution |
| --------- | ---------- |
| Input validation & bounds | CTRL-01 a CTRL-10 |
| Failure / partial-failure | CTRL-07, CTRL-08; falha de `expenses.create` permanece QEXP-12 |
| Idempotency / duplicate | CTRL-23 |
| State-transition integrity | CTRL-11 a CTRL-22 |
| Remaining dimensions | N/A for this scope: auth continua o gate IPC atual; sem TTL; sem terceiro; sem observabilidade nova |

## Sources

- Pedido: "Na tela de controle, no cadastro de uma nova despesa, não é permitido o valor com vírgula. Para separar os decimais deve ser permitido ponto ou vírgula; Caso esteja na linha de cadastro de nova despesa, e clicar fora, sempre se comportar como o cancelar, apagando a linha do cadastro, sem mostrar mensagem e continuando o uso do sistema normal"
- Tela atual: `src/app/features/month/month-page.component.ts`, `src/app/features/month/expense-create-modal.component.ts`, `shared/quick-card-expense.ts`
- Spec anterior da linha: `.specs/features/cadastro-rapido-cartao/spec.md` (QEXP-11, QEXP-13, QEXP-14 a QEXP-20)
- Sem captura de desenho; critérios descrevem o que o usuário vê e faz, não o layout
