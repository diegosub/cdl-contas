# Valor decimal e cancelar linha na Controle verification

verified_sha: 28cbe0527d5082dacaea6a17b11ef3b3474d9aaf
**Verdict**: PASS
**Proofs**: proofs.md at 28cbe05
**Verifier**: independent sub-agent (author != verifier)

## Findings

None - HEAD domain probe parsed and persisted `10,50`/`10.50` as `10.5` and refused `1.234,56`; Electron UI probe saved those amounts, cancelled the line on outside click without writing or deleting, kept the screen usable, and ignored a next-month click during save; pay/unpay/edit/simple-modal probe cancelled the line and ran the click.

## Notes

- CTRL-05, CTRL-06, CTRL-08, CTRL-09 and CTRL-10 proofs only call `parseExpenseAmount`. The HEAD modal probe typed `10,50` and stored `10.5`, and `1.234,56` left the modal open with no new row.
- CTRL-12 is named for “does not create”, but its test only asserts an inside click is ignored. The UI probe filled a complete `10,50` draft, clicked outside, and sqlite kept the previous rows.
- CTRL-13 to CTRL-18 tests only assert `outsideClick` closes the line. HEAD clicks on another card, next month, Importar CSV, pagar, estornar, a saved expense, and `+ Despesa simples` closed the line, showed no block message, and ran the click.
- CTRL-23’s unit test only calls `outsideClick` while `saving`. After Enter on `10,50`, an immediate next-month click left the month at `2026-12`; sqlite then held `Durante save` at `10.5`.
- `proofs.md` marks every row pass; the captured `Run all` tail is Node warnings only.
