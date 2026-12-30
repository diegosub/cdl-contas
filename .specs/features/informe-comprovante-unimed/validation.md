# Informe de Comprovante Unimed Validation

**Date**: 2026-09-04
**Spec**: `.specs/features/informe-comprovante-unimed/spec.md`
**Diff range**: uncommitted working tree (Unimed files listed below)
**Verifier**: independent sub-agent (author ≠ verifier)

**In-scope files** (this feature only; backup/accounts/expense `spentAmount` ignored):

- `electron/main/services/unimed-receipt.service.ts`
- `electron/main/services/unimed-receipt.service.spec.ts`
- `electron/main/db/migrations/index.ts` (migration v6 `unimed_receipt_reports` only)
- `shared/models.ts` (`UnimedReceiptStatus`, `UnimedReceiptReport` only)
- `shared/ipc/contracts.ts` (unimed types/channels only)
- `electron/main/ipc/unimed.ts`
- `electron/main/ipc/register.ts` (unimed wiring)
- `electron/main/index.ts` (`UnimedReceiptService` wiring)
- `electron/preload/index.ts` (unimed block)
- `src/app/core/api/unimed.api.ts`
- `src/app/features/unimed/unimed-reminder.store.ts`
- `src/app/features/unimed/unimed-page.component.ts`
- `src/app/app.routes.ts` (unimed route)
- `src/app/layout/shell-layout.component.ts` (menu, pill, banner, `ngOnInit` ensure)

---

## Task Completion

| Task | Status     | Notes   |
| ---- | ---------- | ------- |
| T1   | ✅ Done    | Model + v6 migration present; `CURRENT_SCHEMA_VERSION` derived from array (now 6). Atomic commit deferred (dirty tree). |
| T2   | ✅ Done    | `ensure` + `list` + 6 unit cases. |
| T3   | ✅ Done    | `inform` + `undo` + 6 more unit cases (12 total). |
| T4   | ✅ Done    | `SyscongApi.unimed` + `IpcChannels.unimed.*`. |
| T5   | ✅ Done    | Authenticated IPC handlers; no IPC unit tests (matrix). |
| T6   | ✅ Done    | Wired in `index.ts` / `register.ts`. |
| T7   | ✅ Done    | Preload `syscongApi.unimed` block. |
| T8   | ✅ Done    | `UnimedApi` thin client. |
| T9   | ✅ Done    | Store signals; no Angular tests (matrix). |
| T10  | ✅ Done    | Page implemented; no Angular tests (matrix). |
| T11  | ✅ Done    | `/unimed` under `authGuard`; menu between Cartões and Configurações. |
| T12  | ✅ Done    | Shell `ensureAndLoad`, pill, banner, reduced-motion CSS; no Angular tests (matrix). |

All 12 tasks are implemented in the working tree. Commits were deferred (unrelated dirty tree). Implementation inspection ≠ test evidence.

---

## Spec-Anchored Acceptance Criteria

23 WHEN/THEN criteria from `spec.md`. Evidence-or-zero: only `file:line` + assertion expression counts. UI/glue ACs have no Angular/IPC test harness (`vitest.config.ts` includes only `electron/main/**/*.spec.ts`). `tasks.md` assigned UNI-05 / UNI-06 / UNI-10–14 to Tests: none / build-gate-only — that is **not** inherited as coverage. Those rows are ❌ GAP.

### P1: Garantir o pendente do mês ao entrar

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| WHEN login succeeds and no record exists for current `yearMonth` THEN insert exactly one `pendente` with `informedAt=null` (UNI-01) | 1 row; `status='pending'`; `informedAt=null`; `yearMonth` = civil month of `now` | `electron/main/services/unimed-receipt.service.spec.ts:49` — `expect(current.yearMonth).toBe('2026-09')`; `:50` — `expect(current.status).toBe('pending')`; `:51` — `expect(current.informedAt).toBeNull()`; `:52` — `expect(unimed.list()).toHaveLength(1)` | ✅ PASS (trigger is `ensure()`, not login; persisted outcome matches) |
| WHEN login succeeds and a current-month record already exists THEN do not insert another and do not alter `status` or `informedAt` (UNI-02) | same `id`; unchanged `status`/`informedAt`; still 1 row | `unimed-receipt.service.spec.ts:58` — `expect(second.id).toBe(first.id)`; `:59` — `expect(second.status).toBe('pending')`; `:60` — `expect(second.informedAt).toBeNull()`; `:61` — `expect(unimed.list()).toHaveLength(1)` | ✅ PASS for **pending** existing. Current-month already-`informed` path is **not** asserted (see Edge Cases). |
| WHEN login succeeds and `pendente` rows have `yearMonth` before current THEN update each to `não informado`, keeping `informedAt=null` (UNI-03) | old row `status='not_informed'`, `informedAt=null`; new current `pending` | `unimed-receipt.service.spec.ts:73` — `expect(current.yearMonth).toBe('2026-02')`; `:74` — `expect(current.status).toBe('pending')`; `:78` — `expect(jan).toMatchObject({ id: 'jan-pending', status: 'not_informed', informedAt: null })` | ✅ PASS |
| WHEN login succeeds and a past month is already `informado` or `não informado` THEN leave that row intact (UNI-04) | informed: same `informedAt`; not_informed: same status/null | `unimed-receipt.service.spec.ts:98` — `expect(jan).toMatchObject({ id: 'jan-informed', status: 'informed', informedAt: '2026-01-20T10:00:00.000Z' })`; `:116` — `expect(jan).toMatchObject({ id: 'jan-missed', status: 'not_informed', informedAt: null })` | ✅ PASS |
| WHEN login fails THEN do not create or alter Unimed records (UNI-05) | zero Unimed writes on failed auth | no test | ❌ GAP |
| WHEN ensure runs again in the same session (retry) THEN remain idempotent: at most one row per `yearMonth` | still 1 row; same identity | `unimed-receipt.service.spec.ts:58-61` — `second.id === first.id` and `list().toHaveLength(1)` | ✅ PASS |

### P1: Tela Unimed do mês atual

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| WHEN authenticated shell is shown THEN menu item **Unimed** points to `/unimed` (UNI-06) | nav label Unimed; `routerLink="/unimed"`; between Cartões and Configurações | no test (implementation only: `shell-layout.component.ts:25-32`, `app.routes.ts:23`) | ❌ GAP |
| WHEN Unimed screen loads THEN highlight current month (pt-BR month/year) and status: pending red; informed calm + `informedAt` datetime; not_informed N/A after successful ensure (UNI-07 UI) | visible hero status treatments | no test | ❌ GAP |
| WHEN current month is `pendente` and user clicks “Marquei como informado” THEN persist `status=informado` and `informedAt` = local click instant, and UI reflects without app reload (UNI-07) | `status='informed'`; `informedAt === now.toISOString()` | Persist: `unimed-receipt.service.spec.ts:185` — `expect(result.status).toBe('informed')`; `:186` — `expect(result.informedAt).toBe(clicked.toISOString())`. UI refresh: no test | ✅ PASS (persist) / ❌ GAP (UI) |
| WHEN current month is `informado` and user undoes THEN persist `status=pendente` and `informedAt=null`, and UI returns to pending (UNI-08) | `status='pending'`; `informedAt=null` | Persist: `unimed-receipt.service.spec.ts:194` — `expect(undone.status).toBe('pending')`; `:195` — `expect(undone.informedAt).toBeNull()`. UI: no test | ✅ PASS (persist) / ❌ GAP (UI) |
| WHEN mutation fails THEN keep previous persisted status and show a clear error on screen (UNI-09) | unchanged row; visible error | Persist: `unimed-receipt.service.spec.ts:233` — `toThrow(DomainError)`; `:235` — `expect(unimed.list()).toEqual([expect.objectContaining({ status: 'pending', informedAt: null })])`. UI error: no test | ✅ PASS (persist) / ❌ GAP (UI) |

### P1: Alerta vermelho no menu e banner global

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| WHEN current month is `pendente` THEN red pulsing pill with text “Pendente” on Unimed nav (UNI-10) | pill visible; text `Pendente`; pulse animation | no test | ❌ GAP |
| WHEN current month is `pendente` THEN persistent red banner on all shell routes, unambiguous “comprovante Unimed do mês ainda não foi informado à empresa”, link to `/unimed` (UNI-11) | banner on every authenticated route; no dismiss | no test | ❌ GAP |
| WHEN current month is not `pendente` (`informado`) THEN show neither pill nor banner (UNI-11/UNI-12) | pill/banner absent | no test | ❌ GAP |
| WHEN user informs current month from Unimed THEN pill and banner disappear immediately, no logout (UNI-12) | `currentPending` false; UI updates in-session | no test | ❌ GAP |
| WHEN user undoes current-month inform THEN pill and banner reappear immediately (UNI-12) | `currentPending` true again | no test | ❌ GAP |
| WHEN `prefers-reduced-motion: reduce` THEN pill and banner stay red and readable, without pulse animation (UNI-13) | `animation: none` on pill; still `--danger` | no test | ❌ GAP |
| WHEN banner is visible THEN no dismiss/close control; it only disappears when current month is not `pendente` (UNI-13) | no close button | no test | ❌ GAP |

### P2: Histórico e informe atrasado

| Criterion (WHEN X THEN Y) | Spec-defined outcome | `file:line` + assertion | Result |
| ------------------------- | -------------------- | ----------------------- | ------ |
| WHEN Unimed loads and prior `yearMonth` rows exist THEN list them below the hero, most recent first, with status (Informado + date, or Não informado) (UNI-14) | history UI; DESC; no current month duplicated | Domain order only: `unimed-receipt.service.spec.ts:138` — `expect(listed.map((r) => r.yearMonth)).toEqual(['2026-03', '2026-01'])`. Screen list: no test | ❌ GAP (UI). Domain `list()` DESC is asserted but the AC is the page. |
| WHEN no prior month exists THEN discrete empty state, no invented months (UNI-14) | copy “Nenhum mês anterior ainda”; no fake rows | Domain: `unimed-receipt.service.spec.ts:139` — `expect(listed.some((r) => r.yearMonth === '2026-02')).toBe(false)` (does not invent Feb). Empty-state UI: no test | ❌ GAP (UI) |
| WHEN a `não informado` item is marked informed THEN persist `status=informado` and `informedAt=now`, without changing current month (UNI-15) | late row informed; current still pending | `unimed-receipt.service.spec.ts:208` — `expect(late.status).toBe('informed')`; `:209` — `expect(late.informedAt).toBe(clicked.toISOString())`; `:210` — `expect(late.yearMonth).toBe('2026-08')`; `:211` — `expect(…september.id).toMatchObject({ status: 'pending', informedAt: null })` | ✅ PASS |
| WHEN a past `informado` item is undone THEN persist `status=não informado` and `informedAt=null` (not `pendente`) (UNI-16) | `status='not_informed'`; `informedAt=null` | `unimed-receipt.service.spec.ts:226` — `expect(undone.status).toBe('not_informed')`; `:227` — `expect(undone.informedAt).toBeNull()`; `:228` — `expect(undone.yearMonth).toBe('2026-08')` | ✅ PASS |
| WHEN current month is `informado` and only a past month is `não informado` THEN do not show pill or banner (UNI-16) | alert tied only to current `pending` | no test | ❌ GAP |

**Status**: ❌ Gaps present

**Tally**: 10/23 ACs have spec-matching test assertions for the persisted outcome; 13 ACs (UI/shell/login-fail/alert) have no `file:line` test evidence. Mixed persist+UI criteria (UNI-07/08/09) counted as persist PASS and UI GAP above; they do not raise the 10.

**Spec-precision gaps**: 0 (outcomes in the spec are precise). Missing tests are coverage gaps, not vague spec.

---

## Discrimination Sensor

Scratch protocol: copied `electron/main/services/unimed-receipt.service.ts` → `/tmp/unimed-receipt.service.ts.bak` (md5 `0d745427232abb1c3a0df1f7269db7dd`). Mutated the real file one fault at a time; ran `npx vitest run electron/main/services/unimed-receipt.service.spec.ts`; restored from backup between mutations and after the last. Post-restore md5 matched; tests 12/12 pass.

| Mutation | File:line | Description | Killed? |
| -------- | --------- | ----------- | ------- |
| A        | `electron/main/services/unimed-receipt.service.ts:39-46` | `ensure`: no-op the UPDATE that reclassifies old `pending` → `not_informed` | ✅ Killed — `unimed-receipt.service.spec.ts:78` `expect(jan).toMatchObject({ status: 'not_informed', informedAt: null })` (11 pass / 1 fail) |
| B        | `electron/main/services/unimed-receipt.service.ts:83-85` | `inform`: remove early return so a second inform overwrites `informedAt` | ✅ Killed — `unimed-receipt.service.spec.ts:250` `expect(again.informedAt).toBe(firstAt.toISOString())` (11 pass / 1 fail) |
| C        | `electron/main/services/unimed-receipt.service.ts:102-103` | `undo`: always set `status='pending'` (drop current-vs-past branch) | ✅ Killed — `unimed-receipt.service.spec.ts:226` `expect(undone.status).toBe('not_informed')` (11 pass / 1 fail) |

**Sensor depth**: lightweight (3 targeted behavior-level mutations as specified)
**Result**: 3/3 killed — PASS ✅

**Not injected (coverage hole, not a sensor survival):** a fault that reopens an already-`informed` **current-month** row back to `pending` on `ensure` would not be hit by the existing suite (UNI-02 fixture is pending-only; UNI-04 informed fixture is a **past** month). See ranked gap 2.

---

## Interactive UAT Results (if performed)

Not performed. This pass is the automated Verifier (spec-anchored + gate + sensor). No human walkthrough of pill/banner/hero.

| #   | Test        | Result   | Details                                         |
| --- | ----------- | -------- | ----------------------------------------------- |
| —   | Interactive UAT | ⏭️ Skip | Verifier run only; no user session |

---

## Code Quality

| Principle        | Status |
| ---------------- | ------ |
| Minimum code     | ✅     | Domain service is a small state machine; Angular is one page + one store. No extra Unimed features (no attachments, no notifications). |
| Surgical changes | ✅     | In-scope files are additive Unimed wiring. Unrelated dirty-tree work (backup, accounts, expense) was excluded from this score. |
| No scope creep   | ✅     | Matches out-of-scope table. |
| Matches patterns | ✅     | Same service / IPC / preload / `providedIn: 'root'` API pattern as settings/backup. |
| Spec-anchored outcome check (asserted values match spec) | ⚠️ | Domain asserts exact `'pending' \| 'informed' \| 'not_informed'` and ISO `informedAt`. UI ACs have no assertions. |
| Per-layer Coverage Expectation met (domain 1:1 ACs; routes happy+edge+error) | ❌ | Domain 1:1 is largely met (UNI-01…04, UNI-07 persist, UNI-08 persist, UNI-09 persist, UNI-15, UNI-16 persist + listed domain edges). Routes / shell / store: **zero** tests. `vitest.config.ts` cannot even pick up `src/app/**/*.spec.ts`. |
| Every test maps to a spec requirement — no unclaimed tests | ✅ | All 12 `it(...)` map to UNI-01…04, UNI-07…09, UNI-15…16, list DESC, double-click, or Jan→Feb. |
| Documented guidelines followed: none — strong defaults applied (`vitest.config.ts` include `electron/main/**/*.spec.ts`; no `src/app` harness) | ✅ | Repo convention cited, not used as a substitute for evidence. |

Would a senior engineer approve the **domain** layer? Yes. Approve shipping the **P1 alert value** as verified? No — pill/banner/login-fail have no tests.

---

## Edge Cases

- [x] Relógio 31/01 → login 01/02: `ensure(new Date(2026, 1, 1))` with January `pending` → February `pending` + January `not_informed` (`unimed-receipt.service.spec.ts:64-82`). Not literally 23:59 wall-clock, but `yearMonth` comparison is what the spec requires.
- [ ] Current-month already `informado` + login/`ensure` again SHALL not reopen as `pendente`: **not tested**. Existing re-ensure case starts as `pending`. Past-month informed is UNI-04, a different row.
- [x] Two rapid “Marquei como informado” clicks: second `inform` keeps original `informedAt` (`unimed-receipt.service.spec.ts:244-250`).
- [ ] Unauthenticated `/unimed` redirects to login: route sits under `authGuard` (`app.routes.ts:17` + `auth.guard.ts:7-11`); **no test**.
- [ ] Ensure fails after login: store sets `ensureError` and still calls `list` (`unimed-reminder.store.ts:24-27`); shell shows error banner (`shell-layout.component.ts:39-46`). Retry uniqueness is covered by domain UNI-02. **UI failure path untested.**

---

## Gate Check

- **Gate command (tasks.md Build)**: `npm test && npm run build` (decomposed as requested: Unimed vitest, `npm test`, `npm run build:electron`, `npx ng build`)
- **Feature-scoped Quick** (`npx vitest run electron/main/services/unimed-receipt.service.spec.ts`): **12 passed, 0 failed, 0 skipped**
- **Full** `npm test`: **127 passed, 1 failed, 0 skipped** (128 tests, 15 files). Failure: `electron/main/services/expense.service.spec.ts:145` `expected +0 to be 150` (`spentAmount`) — **pre-existing, out of Unimed scope; not counted as this feature’s gate fail**
- **`npm run build:electron`**: pass (`tsc -p tsconfig.electron.json`, exit 0)
- **`npx ng build`**: pass (exit 0; `dist/syscong`)
- **Result (this feature)**: 12 passed, 0 failed, 0 skipped; both builds passed
- **Test count before feature**: 0 Unimed tests (files untracked / not in HEAD)
- **Test count after feature**: 12 Unimed tests
- **Delta**: +12 new tests
- **Skipped tests**: none
- **Failures**: none in Unimed specs. Suite-level: 1 unrelated expense `spentAmount` failure.

---

## Fix Plans (if issues found)

Verifier does not implement these. Ranked for the orchestrator.

### Fix 1: Cover UI/shell ACs with assertions (UNI-05, UNI-06, UNI-10–14, UNI-16 alert, UNI-07/08/09 UI)

- **Root cause**: `vitest.config.ts` only includes `electron/main/**/*.spec.ts`. Store, page, shell, routes, and login have no tests. Evidence-or-zero therefore fails for every UI SHALL, even though implementation exists.
- **Fix task**: Add a test layer that can assert Angular/store/guard outcomes (expand vitest include, or a dedicated store-unit file with a fake `UnimedApi`). Minimum assertions: `currentPending` true only when current `status==='pending'`; `ensureAndLoad` not invoked from login failure; pill/banner bound to `currentPending`; `ensureError` banner; `mutationError` on failed inform; history empty copy; `authGuard` sends `/unimed` to login.
- **Verify**: new tests fail if pill/banner/`currentPending` ignore past-month `not_informed`; fail if login page called `ensure`; fail if banner has a dismiss control.
- **Done when**: UNI-05, UNI-06, UNI-10–14, UNI-16 alert, and UNI-07/08/09 UI clauses have `file:line` assertions matching spec outcomes.
- **Priority**: Blocker (P1 alert is the feature’s value; currently unverified)

### Fix 2: Assert `ensure` does not reopen an informed current month (UNI-02 + edge)

- **Root cause**: Idempotency test only re-runs `ensure` on a `pending` current row. A regression that reset `informed` → `pending` on the current month would survive.
- **Fix task**: In `unimed-receipt.service.spec.ts`, inform the current month, call `ensure` again with a later date in the same month, expect same `id`, `status='informed'`, original `informedAt`.
- **Verify**: that new test fails if `ensure` overwrites an existing current-month informed row.
- **Done when**: the listed edge case has a spec-matching assertion.
- **Priority**: Major (data-integrity; domain hole)

### Fix 3: Login-fail isolation (UNI-05)

- **Root cause**: Isolation is architectural (ensure only in `ShellLayoutComponent.ngOnInit`; failed login never mounts shell) and is not asserted. IPC `requireAuth` is also untested.
- **Fix task**: Test that failed `AuthApi.login` does not call `unimed.ensure`, and/or that Unimed IPC returns `AUTH_REQUIRED` without calling the service.
- **Verify**: test fails if ensure is invoked on invalid credentials.
- **Done when**: UNI-05 has `file:line` evidence.
- **Priority**: Major (P1 AC)

---

## Requirement Traceability Update

`spec.md` was **not** edited (Verifier may only write `validation.md`). Recommended statuses:

| Requirement | Previous Status | New Status   |
| ----------- | --------------- | ------------ |
| UNI-01   | Implementing    | ✅ Verified (domain tests) |
| UNI-02   | Implementing    | ⚠️ Partial (pending re-ensure only) |
| UNI-03   | Implementing    | ✅ Verified |
| UNI-04   | Implementing    | ✅ Verified |
| UNI-05   | Implementing    | ❌ Needs Fix (no evidence) |
| UNI-06   | Implementing    | ❌ Needs Fix (no evidence) |
| UNI-07   | Implementing    | ⚠️ Partial (persist verified; hero/UI refresh not) |
| UNI-08   | Implementing    | ⚠️ Partial (persist verified; UI not) |
| UNI-09   | Implementing    | ⚠️ Partial (persist verified; UI error not) |
| UNI-10   | Implementing    | ❌ Needs Fix (no evidence) |
| UNI-11   | Implementing    | ❌ Needs Fix (no evidence) |
| UNI-12   | Implementing    | ❌ Needs Fix (no evidence) |
| UNI-13   | Implementing    | ❌ Needs Fix (no evidence) |
| UNI-14   | Implementing    | ❌ Needs Fix (UI; domain `list()` DESC only) |
| UNI-15   | Implementing    | ✅ Verified |
| UNI-16   | Implementing    | ⚠️ Partial (past undo verified; alert-only-current-month not) |

---

## Summary

**Overall**: ❌ Not Ready

**Spec-anchored check**: 10/23 ACs matched spec outcome | 13 evidence gaps | 0 spec-precision gaps
**Sensor**: 3/3 mutations killed
**Gate**: 12 Unimed tests passed, 0 failed; `build:electron` pass; `ng build` pass. Full `npm test` 127/128 with 1 pre-existing expense `spentAmount` failure (out of scope).

**What works**: Domain state machine (`ensure` / `inform` / `undo` / `list`) matches spec field values. Tests kill the three specified mutants. Electron and Angular builds succeed. Implementation of menu, pill, banner, reduced-motion, and page exists but is unverified.

**Issues found**:
1. UI/shell/login ACs (UNI-05, UNI-06, UNI-10–14, UNI-16 alert, UNI-07/08/09 UI) have no test evidence.
2. `ensure` idempotency is not asserted for an already-informed current month.
3. Unauthenticated `/unimed` and ensure-failure banner paths are untested.

**Next steps**: Do not mark the feature verified. Route Fix 1–3 to an implementer; re-verify (max 3 fix→re-verify loops). Do not treat `tasks.md` “Tests: none” as coverage.
