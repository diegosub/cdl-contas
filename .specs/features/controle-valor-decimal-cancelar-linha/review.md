# Valor decimal e cancelar linha na Controle Plan Review

**Reviewer**: independent sub-agent (author != reviewer)

## What this builds

On Controle, a new card expense on the invoice line and a new simple expense in the modal accept an integer or one decimal separator, point or comma, with one or two fraction digits, so `10,50` and `10.50` both store `10.5`. Forms such as `1.234,56`, `10.`, `10,`, mixed separators, or more than two decimals are refused. Clicking outside the open card line discards the draft, shows no message, and lets that click continue as card change, month change, CSV import, pay or unpay, simple-expense create, or edit. Clicking outside never saves the line. While a line save is in flight, an outside click is ignored until the save finishes.

## How the system works today, per these files

The Controle card line keeps amount as text; `missingMessage` and `buildCreateInput` convert it with `Number(draft.amount.trim())`, so `10,50` becomes `NaN` and the line shows `"Informe um valor maior que zero"`. The simple-expense modal uses `type="number"` and `Number(this.amount)` before `expenses.create`; `ExpenseService.create` then refuses a non-number or `amount <= 0`. While the line is open, `contextChange` blocks card, month, CSV, pay, and unpay and writes `"Conclua o cadastro da linha antes de trocar de cartão ou de mês"`. Other outside clicks, including `+ Despesa simples` and opening a saved expense, leave the line open. There is no document click-outside cancel and no `shared/expense-amount.ts` parser. CSV import still uses `parseBrAmount`, which accepts comma and a leading minus.

## Findings

| ID | Severity | Where | Finding | Evidence | Smallest fix | Resolution |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | Major | design.md, Architecture Overview | CTRL-23 requires an outside click during a line save to be ignored. The design only keeps cancel from running and only makes card, month, CSV, pay, unpay, `openSimpleModal`, and `openEditCard` return while `saving`. Other outside targets still receive the click: shell `routerLink` navigation, logout, delete, mark simple paid, edit simple expense, category change, and Entrada/Limite. | spec.md:63; spec.md:107; design.md:43; design.md:107; src/app/layout/shell-layout.component.ts:22-40; src/app/features/month/month-page.component.ts:187-226; src/app/features/month/month-page.component.ts:361-372; src/app/features/month/month-page.component.ts:1306-1308 | While `saving` is true, the capture listener stops the outside click so no later handler or navigation runs. | fixed - design.md Architecture Overview, MonthPageComponent and Risks: while saving, the capture listener stops the outside click with preventDefault and stopPropagation so navigation and other handlers do not run |
