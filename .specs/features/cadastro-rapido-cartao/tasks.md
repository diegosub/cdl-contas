# Cadastro rápido de despesa de cartão Tasks

**Approved**: 2026-12-30 - user: "vamos usar o [Bot: Dev](bot:337bded4-7115-4d4d-a99d-8658e4be6ad5) para implementar as tasks, quero que cada slice seja uma sessão e o agente seja o [Bot: Dev](bot:337bded4-7115-4d4d-a99d-8658e4be6ad5)"
**Design**: `.specs/features/cadastro-rapido-cartao/design.md`
**Slice gate**: `npx vitest run electron/main/domain/quick-card-expense.spec.ts`
**Run all**: `npm rebuild better-sqlite3 && npx vitest run --reporter=verbose electron/main/domain/quick-card-expense.spec.ts`
**Build**: `npm run build; npm test`

## Slices

- [x] **S1** Abrir a linha e gravar a primeira despesa de cartão com Enter - QEXP-01, QEXP-05, QEXP-06, QEXP-08
  Where: `shared/quick-card-expense.ts`, `electron/main/domain/quick-card-expense.spec.ts`, `src/app/features/month/month-page.component.ts`
- [x] **S2** Sem cartão, sem modal de criação, edição e despesa simples intactas - QEXP-02, QEXP-03, QEXP-04, QEXP-22
- [x] **S3** Recusar rascunho incompleto e falha de gravação - QEXP-09, QEXP-10, QEXP-11, QEXP-12
- [x] **S4** Concluir vazio ou completo, e ignorar gravação duplicada - QEXP-13, QEXP-14, QEXP-15, QEXP-16
- [x] **S5** Concluir parcial e travar cartão, mês e CSV - QEXP-17, QEXP-18, QEXP-19, QEXP-20
- [x] **S6** Totais, fatura paga e só os três campos da linha - QEXP-07, QEXP-21, QEXP-23
  Where: `electron/main/domain/quick-card-expense.spec.ts` também afirma fatura e resumo do mês via `ExpenseService`, `CardService` e `MonthSummaryService`

## Checks

**C1** - Caminhada da tela Controle: + abre a linha, Enter grava, Concluir fecha, troca de cartão/mês/CSV bloqueada, sem cartão, sem modal de criação, edição e despesa simples intactas, totais e fatura paga (QEXP-01, QEXP-02, QEXP-03, QEXP-04, QEXP-07, QEXP-08, QEXP-14, QEXP-18, QEXP-21, QEXP-22, QEXP-23)
Proof: walk on `/month` after login, card selected

## Handoff

**Settled mid-build:** none
**Dispatched:** Verifier for cadastro-rapido-cartao at f0dd65af382c7fbd23eae76ecba293fea1e2c924, 2026-12-30
**Walked:** S1 on copied DB after d010365: + opens the line and focuses description; Enter saves S1 walk foco on Nubank; the new empty line focuses category. S2 on test sqlite copies after 9459aeb: with no active cards the panel shows "Selecione um cartão para ver a fatura" and no quick line; + on Nubank opens the line and not "Nova despesa no cartão"; click on Pague Menos opens "Editar despesa no cartão"; + Despesa simples opens "Nova despesa simples". S3 on /tmp/scong-s3-walk.sqlite after 8635dd0: Enter with empty category shows "Informe a categoria"; with category and blank description shows "Informe a descrição"; with amount empty, 0 or abc shows "Informe um valor maior que zero"; after the category was removed from the test DB, Enter shows "Categoria não encontrada: cat-s3" and keeps the draft; the invoice stayed empty. S4 on /tmp/scong-s4-verify.sqlite after 8634e82: Concluir with an empty line hides the line and restores +; Concluir with category, "S4 walk conclude" and 18.75 saves a card expense and restores +; the saved row is type=card, recurring=0, paid=0, rowColor empty. S5 on /tmp/scong-s5-verify.sqlite after df48042: Concluir with only "S5 rascunho parcial" keeps the line and shows "Informe a categoria"; clicking S5 Cartão B, previous month, next month and Importar CSV keeps S5 Cartão A, 2026-12 and the draft, shows "Conclua o cadastro da linha antes de trocar de cartão ou de mês", and does not open the CSV modal; the invoice stayed empty. S6 and feature walk on /tmp/scong-s6-walk.sqlite after f0dd65a, login admin/123, path /month: + on Cartão S6 opens a line with only Categoria, Descrição and Valor and focuses description; empty Enter shows "Informe a categoria" and saves nothing; Enter with Mercado, "S6 walk 40" and 40 shows the expense, Total R$ 40,00 and Despesas R$ 40,00, then an empty line focusing category; empty Concluir restores +; click on S6 walk 40 opens "Editar despesa no cartão"; + Despesa simples opens "Nova despesa simples"; partial Concluir and clicks on Cartão S6 B, previous month and Importar CSV keep the draft and the lock message; after paying, Enter with "S6 walk paga" and 25 keeps Paga and updates Total and Despesas to R$ 65,00.
