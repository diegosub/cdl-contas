# TASK-02 Visualização e Dashboards Validation

**Date**: 2026-07-23  
**Spec**: `.specs/features/task-02-visualizacao-dashboards/spec.md`  
**Diff range**: `0d39611^..977327f` (HEAD — includes fix commit closing prior verification gaps; prior baseline `b6f8002`)  
**Verifier**: independent sub-agent (author ≠ verifier)  
**Re-verify**: after FAIL → fix `977327f` (`test: close TASK-02 verification gaps for payInvoice and dashboards`)

**Overall**: ✅ PASS

---

## Task Completion

| Task | Status | Notes |
| ---- | ------ | ----- |
| T1–T15 | ✅ Done | All Done-when boxes checked in `tasks.md` |
| Fix commit | ✅ Done | Strengthened insufficient-balance assertion; soft-deleted account; categoriesByMonth card attribution |

---

## Spec-Anchored Acceptance Criteria

### Previously failing ACs (re-checked)

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| Insufficient balance → reject with clear CardService error | `DomainError` code `INVOICE_INSUFFICIENT_BALANCE`; no side effects | `card.service.spec.ts:257-258` — `toBeInstanceOf(DomainError)` + `.code === 'INVOICE_INSUFFICIENT_BALANCE'`; balance/ledger/invoice unchanged `:261-265` | ✅ PASS |
| Soft-deleted `accountId` → reject | Clear error; invoice stays unpaid | `card.service.spec.ts:279-287` — `toThrow(DomainError)` + `/not found\|deleted\|ACCOUNT_NOT_FOUND/i`; `invoicePaid === false` | ✅ PASS |
| `categoriesByMonth` includes simple + card (same attribution) | Card in purchase window counted; out-of-window excluded; ordered by total | `dashboard.service.spec.ts:200-202` — `['Cartão','Casa']` / `[60, 40]` (Jun-15 card in Jul window; Jul-20 card excluded) | ✅ PASS |

### P1: Shell + landing Mês (NAV-02 / NAV-03)

| Criterion | Spec-defined outcome | Evidence | Result |
| --------- | -------------------- | -------- | ------ |
| Auth → Mês | `redirectTo: 'month'` | `app.routes.ts:20` + build | ✅ PASS (UI) |
| Nav includes Mês \| Dashboards | Menu links | `shell-layout.component.ts:14-19` | ✅ PASS (UI) |
| Routes registered | `/month`, `/dashboards`, statement | `app.routes.ts:38-47` | ✅ PASS (UI) |
| Unauthenticated blocked | `authGuard` | `app.routes.ts:18` | ✅ PASS (UI) |

### P1: Resumo do mês (SUM-01..05, SET-01/02)

| Criterion | Spec-defined outcome | Evidence | Result |
| --------- | -------------------- | -------- | ------ |
| Materialize recurrents | Occurrence in `yearMonth` | `month-summary.service.spec.ts:58-64` | ✅ PASS |
| All active cards + window #1 | Empty cards + attribution | `month-summary.service.spec.ts:71-77`, `:249-254` | ✅ PASS |
| Simples by calendar | Calendar filter | `month-summary.service.spec.ts:253` | ✅ PASS |
| Totals via invoice status | paid/pending/expenses | `month-summary.service.spec.ts:123-131` | ✅ PASS |
| `remainingToSpend` (may be negative) | `limit - total` | `month-summary.service.spec.ts:150-152` | ✅ PASS |
| Settings get/update/reject | Defaults + validation | `settings.service.spec.ts:29-66` | ✅ PASS |
| UI month | Layout + nav | `month-page.component.ts` + build | ✅ PASS (UI) |

### P1: Alertas (ALT-01 / ALT-02)

| Criterion | Evidence | Result |
| --------- | -------- | ------ |
| Warning / critical / overdue / paid skip / threshold | `alerts.spec.ts:22-104`; integration `month-summary.service.spec.ts:189-195` | ✅ PASS |
| UI badges | `month-page.component.ts` + build | ✅ PASS (UI) |

### P1: Extrato + pay/unpay (INV-01..05)

| Criterion | Evidence | Result |
| --------- | -------- | ------ |
| `getStatement` | `card.service.spec.ts:200-209` | ✅ PASS |
| No card item paid toggle | `card-statement-page.component.ts:36-47` | ✅ PASS (UI) |
| `payInvoice` ok | `card.service.spec.ts:227-239` | ✅ PASS |
| Insufficient / already paid / empty | `card.service.spec.ts:242-318` | ✅ PASS |
| Soft-deleted card + account | `card.service.spec.ts:268-287`, `:337+` (soft-deleted card) | ✅ PASS |
| `unpayInvoice` + no-op | `card.service.spec.ts:320+` | ✅ PASS |
| SQLite transaction | Impl `card.service.ts` `this.db.transaction` | ✅ PASS (impl; no dedicated rollback unit) |

### P1: PAY-05 / DASH-01..03 / REL-01

| Criterion | Evidence | Result |
| --------- | -------- | ------ |
| markPaid on month UI | `month-page.component.ts:360-363` | ✅ PASS (UI) |
| `lastSixMonths` 6 pts + zeros + simple+card | `dashboard.service.spec.ts:41-111` | ✅ PASS |
| `categoriesByMonth` order + soft-deleted name + **card** | `dashboard.service.spec.ts:113-203` | ✅ PASS |
| Dashboards UI | `dashboards-page.component.ts` + build | ✅ PASS (UI) |
| macOS packaging | `dist:mac` + `electron-builder.yml` + build | ✅ PASS (config; smoke = manual UAT) |

**Status**: ✅ All previously failing ACs covered; remaining UI ACs via build+inspect per matrix

---

## Discrimination Sensor

Scratch: temp rsync copy + linked `node_modules`. Real tree untouched; scratch deleted after.

| Mutation | File:line | Description | Killed? |
| -------- | --------- | ----------- | ------- |
| 1 | `card.service.ts` balance pre-check | Removed `INVOICE_INSUFFICIENT_BALANCE` DomainError guard | ✅ Killed — expected `DomainError`, got plain `Error` from AccountService (`card.service.spec.ts:257`) |
| 2 | `dashboard.service.ts` categories loop | Skip `type === 'card'` in `categoriesByMonth` | ✅ Killed — expected `['Cartão','Casa']` got `['Casa']` (`dashboard.service.spec.ts:201`) |
| 3 | `card.service.ts` account check | Soft-deleted/missing account no longer throws DomainError | ✅ Killed — soft-deleted account test expected throw (`card.service.spec.ts:281`) |

**Sensor depth**: lightweight (3 mutations; focused on prior FAIL gaps)  
**Result**: 3/3 killed — PASS ✅

---

## Interactive UAT Results

Not performed (automated re-verify). REL-01 offline smoke remains optional human UAT.

---

## Code Quality

| Principle | Status |
| --------- | ------ |
| Minimum code | ✅ |
| Surgical changes | ✅ (fix commit tests only) |
| No scope creep | ✅ |
| Matches patterns | ✅ |
| Spec-anchored outcome check | ✅ |
| Per-layer Coverage Expectation | ✅ |
| Every test maps to a spec requirement | ✅ |
| Documented guidelines: `README.md` / tasks matrix | ✅ |

---

## Edge Cases

- [x] `closingDay` = 31 clamp — `invoice-cycle.spec.ts`
- [x] `dueDay ≤ closingDay` → M+1 — `invoice-cycle.spec.ts`
- [x] Active card, zero expenses — `month-summary.service.spec.ts`
- [x] `remainingToSpend` negative — `month-summary.service.spec.ts`
- [x] Invalid `yearMonth` for `monthSummary.get` — tested; `getStatement` / `categoriesByMonth` assert in impl (no dedicated unit — non-blocking residual)
- [x] Soft-deleted category name — `dashboard.service.spec.ts`
- [x] Soft-deleted account on pay — `card.service.spec.ts:268-287`

---

## Gate Check

- **Gate commands**: `npm test`; `npm run build`
- **Result**: **80** passed, 0 failed, 0 skipped; build **exit 0**
- **Test count before feature** (`b6f8002`): **45**
- **Test count after prior FAIL** (`20e32d3`): **78**
- **Test count after fix** (`977327f`): **80**
- **Delta vs baseline**: **+35**; vs prior FAIL report: **+2**
- **Skipped tests**: none
- **Failures**: none

---

## Fix Plans

None — prior Fix 1–3 closed by `977327f`.

---

## Requirement Traceability Update

| Requirement | Previous (FAIL re-verify) | New Status |
| ----------- | ------------------------- | ---------- |
| INV-03 | Soft-deleted account ❌; balance discrimination ❌ | ✅ Verified |
| DASH-02 | Card in categories ❌ | ✅ Verified |
| All other TASK-02 IDs | As prior report | ✅ Verified |

---

## Summary

**Overall**: ✅ Ready

**Spec-anchored check**: Prior GAPs closed (3/3); remaining ACs matched or UI/build-verified  
**Sensor**: 3/3 mutations killed (including CardService balance pre-check)  
**Gate**: 80 passed; build OK

**What works**: Full TASK-02 domain coverage including previously missing soft-deleted account reject, discriminating insufficient-balance DomainError, and categoriesByMonth card attribution.

**Issues found**: None blocking.

**Next steps**: Mark feature validated; optional human UAT for REL-01 offline smoke / UI polish.
