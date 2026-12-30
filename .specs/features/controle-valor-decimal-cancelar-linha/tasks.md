# Valor decimal e cancelar linha na Controle Tasks

**Approved**: 2026-12-30 - user: "de acordo, e vamos implementar usando o [Bot: Dev](bot:337bded4-7115-4d4d-a99d-8658e4be6ad5)  para codar e o [Bot: QA](bot:a8380966-d61e-4852-853b-7b18a277f50d) para realizar os testes e2e"
**Design**: `.specs/features/controle-valor-decimal-cancelar-linha/design.md`
**Slice gate**: `npx vitest run electron/main/domain/expense-amount.spec.ts electron/main/domain/quick-card-expense.spec.ts`
**Run all**: `npm rebuild better-sqlite3 && npx vitest run --reporter=verbose electron/main/domain/expense-amount.spec.ts electron/main/domain/quick-card-expense.spec.ts`
**Build**: `npm run build; npm test`

## Slices

- [x] **S1** Gravar na linha de cartão o valor com ponto ou vírgula - CTRL-01, CTRL-02, CTRL-03, CTRL-04
  Where: `shared/expense-amount.ts`, `shared/quick-card-expense.ts`, `electron/main/domain/expense-amount.spec.ts`, `electron/main/domain/quick-card-expense.spec.ts`, `src/app/features/month/month-page.component.ts`
- [x] **S2** Recusar na linha milhar, separador incompleto e mais de duas casas - CTRL-07
- [x] **S3** Gravar na nova despesa simples o valor com ponto ou vírgula - CTRL-05, CTRL-06, CTRL-09, CTRL-10
  Where: `src/app/features/month/expense-create-modal.component.ts`, `electron/main/domain/expense-amount.spec.ts`
- [x] **S4** Recusar na nova despesa simples o valor fora da gramática - CTRL-08
- [x] **S5** Cancelar a linha no clique fora, sem gravar e sem apagar o que já existe - CTRL-11, CTRL-12, CTRL-19, CTRL-20
  Where: `shared/quick-card-expense.ts`, `src/app/features/month/month-page.component.ts`, `electron/main/domain/quick-card-expense.spec.ts`
  Gate also runs: `npx vitest run electron/main/domain/quick-card-expense.spec.ts`
- [x] **S6** Deixar cartão, mês, CSV, pagar e estornar seguirem depois do cancelamento - CTRL-13, CTRL-14, CTRL-15, CTRL-16
- [x] **S7** Abrir despesa simples e edição, e preservar Concluir e o interior da linha - CTRL-17, CTRL-18, CTRL-21, CTRL-22
- [x] **S8** Ignorar o clique fora enquanto a gravação da linha está em curso - CTRL-23

## Checks

**C1** - Caminhada da linha: Enter com `10,50` e `10.50` grava `10.5`; `1.234,56` mantém o rascunho e mostra `"Informe um valor maior que zero"` (CTRL-01, CTRL-02, CTRL-07)
Proof: walk on `/month` after login, card selected, test sqlite via `SCONG_DB_PATH`

**C2** - Caminhada do modal de nova despesa simples: Criar com `10,50` grava `10.5`; `1.234,56` não grava (CTRL-05, CTRL-08)
Proof: walk on `/month` after login, `+ Despesa simples`, test sqlite via `SCONG_DB_PATH`

**C3** - Caminhada do clique fora: rascunho some sem mensagem, outro cartão abre, Concluir parcial continua, clique durante a gravação não cancela (CTRL-11, CTRL-13, CTRL-21, CTRL-22, CTRL-23)
Proof: walk on `/month` after login, card selected, test sqlite via `SCONG_DB_PATH`

## Handoff

**Settled mid-build:** none
**Dispatched:** QA e2e S1 at 76bc0f723bf84b979a3aae662472263c68383c84, returned; Dev S3 at e51c2d7f936f379c872c3e33bac3318d0f4015a0, returned; QA e2e S3 at 5cb7a7d06683520f68729eed2c33ae31a06718a2, returned; Dev S4 at 5cb7a7d06683520f68729eed2c33ae31a06718a2, returned; QA e2e S4 at 77b59a7de12d8c87cae87c5cc32a6f44e883cf00, returned; Dev S5 at 77b59a7de12d8c87cae87c5cc32a6f44e883cf00, returned; QA e2e S5 at 2feeb5f4f83c9914affc7e667b9472f7ced6de94, returned; Dev S6 at 2feeb5f4f83c9914affc7e667b9472f7ced6de94, returned; QA e2e S6 at 46c1c623ccb9cb8c42cea8ab6629a1e342f90e78, returned; Dev S7 at 46c1c623ccb9cb8c42cea8ab6629a1e342f90e78, returned; Dev S7 tests CTRL-17 CTRL-18 CTRL-21 at d9e6c52b2f0f2100f036a8ccb4833f9bcb783e9a, returned; QA e2e S7 at 81425d697b44fa651f31948b5bd6f930c445e786, returned; Dev S8 at 81425d697b44fa651f31948b5bd6f930c445e786, returned; QA e2e S8 at 28cbe0527d5082dacaea6a17b11ef3b3474d9aaf, returned; Verifier at 28cbe0527d5082dacaea6a17b11ef3b3474d9aaf, returned
**Walked:** S1 on /tmp/scong-s1-qa.sqlite after 76bc0f7, login admin/123, path /month: + on QA S1 Card, Enter with 10,50 / 10.50 / 10,5 / 10 showed R$ 10,50, R$ 10,50, R$ 10,50 and R$ 10,00; sqlite amounts 10.5, 10.5, 10.5, 10.0; total R$ 41,50. S3 on /tmp/scong-qa-s3-5cb7a7d.sqlite after 5cb7a7d, login admin/123, path /month: + Despesa simples, Criar with 10,50 / 10.50 / 10,5 / 10 showed R$ 10,50, R$ 10,50, R$ 10,50 and R$ 10,00; sqlite amounts 10.5, 10.5, 10.5, 10.0. S4 on /tmp/scong-qa-s4-77b59a7-final.sqlite after 77b59a7, login admin/123, path /month: + Despesa simples, Criar with 1.234,56 / 10,50.1 / 10. / 10, / 10.123 kept the modal open, kept the typed amount, showed "O valor deve ser um número maior que zero", and created no expense; then 10,50 saved amount 10.5. S5 on /tmp/scong-s5-qa.sqlite after 2feeb5f, login admin/123, path /month: card selected, saved "S5 existente" 25.0, opened line with draft "S5 rascunho" 12.50, click on empty indicators area hid the line, hid Concluir, restored + Despesa, showed no cancel message; sqlite kept only S5 existente 25.0; + Despesa reopened an empty line without reload. S6 on /tmp/scong-s6-ctrl.sqlite after 46c1c62, login admin/123, path /month: with the line open, another card cancelled the line and stayed selected; previous or next month cancelled the line and changed the month; Importar CSV cancelled the line and opened the import modal; pay and unpay cancelled the open lines and ran; sqlite kept only "S6 recorded expense" 45.67 unpaid; invoice 2027-01 paid 0; no draft saved; no block message. S7 on /tmp/scong-s7-qa-f5b5ed15.sqlite after 81425d6, login admin/123, path /month: category, description, amount, line message and Concluir kept the line open; empty Concluir closed without saving; complete Concluir with 10,50 saved and closed; partial Concluir kept the line and showed "Informe a categoria"; + Despesa simples cancelled the line and opened the simple modal; click on the saved expense cancelled the line and opened card edit; sqlite kept only "S7 gravada propositalmente" 10.5; no draft saved. S8 on /tmp/scong-s8-ctrl23-verify2.sqlite after 28cbe05, login admin/123, path /month: during save of 10,50, click on next month left the screen on 2026-12 with the line and draft still open; after save the line closed and the month did not change; sqlite kept only "CTRL23 10.50 confirmed" 10.5; after save, a new draft cancelled on next month and the month advanced to 2027-01. C1 on /tmp/scong-c1-ctrl07.sqlite after 28cbe05, login admin/123, path /month: card C1 Card selected, Enter with 10,50 and 10.50 showed R$ 10,50 and R$ 10,50; sqlite amounts 10.5 and 10.5; Enter with 1.234,56 kept the draft, showed "Informe um valor maior que zero", and created no third expense
