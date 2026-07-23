# LESSONS — auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Specify/Design)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation — do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 — Every CRUD update AC needs a unit assertion on the persisted fields and side-effect invariants, not only create/list/delete
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: CAT/ACC/CARD/EXP update ACs — validation.md (electron/main/services)
- last seen: 2026-07-23T20:33:53Z

### L-002 — Spec-bounded numeric fields (e.g. day-of-month 1-31) must be validated in the service and covered by a rejecting unit test
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: Edge dueDay/closingDay 1-31 — validation.md; card.service.ts create (electron/main/services)
- last seen: 2026-07-23T20:33:53Z

### L-003 — Domain guard branches that reject invalid FKs or no-op state transitions need explicit assertions, not just implementation presence
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: Edge invalid FK + markPaid unpaid no-op — validation.md (electron/main/services)
- last seen: 2026-07-23T20:33:53Z

### L-004 — When the spec requires resolving a historical name, assert the name string, not only that the soft-deleted row is readable
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: CARD soft-deleted name resolve — card.service.spec.ts:77 (electron/main/services)
- last seen: 2026-07-23T20:33:53Z

### L-005 — Every CRUD update path must have a unit test asserting persisted field values, not only create/list/delete
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: validation.md:CAT/ACC/CARD/EXP update ACs (pre-fix) (electron/main/services)
- last seen: 2026-07-23T20:42:57Z

### L-006 — Validate bounded numeric domain fields (e.g. day-of-month 1-31) in the service create/update path with rejecting unit tests
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: validation.md:dueDay/closingDay edge (pre-fix) (electron/main/services)
- last seen: 2026-07-23T20:42:57Z

### L-007 — Reject nonexistent foreign keys on create with specific error codes and assert those codes in unit tests
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: validation.md:invalid FK edge (pre-fix) (electron/main/services)
- last seen: 2026-07-23T20:42:57Z

### L-008 — When resolving soft-deleted entities for history, assert the identifying fields (e.g. name), not only deletedAt
- signal: `spec_precision_gap` · recurrence: 1 feature(s) · scope: `electron/main/services` · harmful: 0
- features: task-01-input
- evidence: validation.md:card soft-delete name resolve (pre-fix) (electron/main/services)
- last seen: 2026-07-23T20:42:57Z

## Quarantined (failed when applied — ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
