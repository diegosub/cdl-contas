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
- [ ] **S8** Ignorar o clique fora enquanto a gravação da linha está em curso - CTRL-23

## Checks

**C1** - Caminhada da linha: Enter com `10,50` e `10.50` grava `10.5`; `1.234,56` mantém o rascunho e mostra `"Informe um valor maior que zero"` (CTRL-01, CTRL-02, CTRL-07)
Proof: walk on `/month` after login, card selected, test sqlite via `SCONG_DB_PATH`

**C2** - Caminhada do modal de nova despesa simples: Criar com `10,50` grava `10.5`; `1.234,56` não grava (CTRL-05, CTRL-08)
Proof: walk on `/month` after login, `+ Despesa simples`, test sqlite via `SCONG_DB_PATH`

**C3** - Caminhada do clique fora: rascunho some sem mensagem, outro cartão abre, Concluir parcial continua, clique durante a gravação não cancela (CTRL-11, CTRL-13, CTRL-21, CTRL-22, CTRL-23)
Proof: walk on `/month` after login, card selected, test sqlite via `SCONG_DB_PATH`

## Handoff

**Settled mid-build:** none
**Dispatched:** QA e2e S1 at 76bc0f723bf84b979a3aae662472263c68383c84, returned; Dev S3 at e51c2d7f936f379c872c3e33bac3318d0f4015a0, returned; QA e2e S3 at 5cb7a7d06683520f68729eed2c33ae31a06718a2, returned; Dev S4 at 5cb7a7d06683520f68729eed2c33ae31a06718a2; redirected off worktree s4-invalid-simple-expense at f0dd65a
**Walked:** S1 on /tmp/scong-s1-qa.sqlite after 76bc0f7, login admin/123, path /month: + on QA S1 Card, Enter with 10,50 / 10.50 / 10,5 / 10 showed R$ 10,50, R$ 10,50, R$ 10,50 and R$ 10,00; sqlite amounts 10.5, 10.5, 10.5, 10.0; total R$ 41,50. S3 on /tmp/scong-qa-s3-5cb7a7d.sqlite after 5cb7a7d, login admin/123, path /month: + Despesa simples, Criar with 10,50 / 10.50 / 10,5 / 10 showed R$ 10,50, R$ 10,50, R$ 10,50 and R$ 10,00; sqlite amounts 10.5, 10.5, 10.5, 10.0
