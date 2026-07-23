# TASK-01 Input Context

**Gathered:** 2026-07-23
**Spec:** `.specs/features/task-01-input/spec.md`
**Status:** Confirmed — ready for design

---

## Feature Boundary

App desktop offline (Angular + Electron + SQLite) para autenticar localmente e cadastrar/gerenciar categorias, contas, cartões e despesas (simple/card + recorrência idempotente + `markPaid` só em simples). Sem tela de mês, dashboards, pagar fatura ou release macOS (TASK-02).

---

## Implementation Decisions

### Exclusão com dependentes (discutido)

- **Categorias:** soft-delete (`deletedAt`); some das listagens/pickers; dados e FKs das despesas permanecem
- **Cartões:** soft-delete no mesmo padrão
- **Contas:** soft-delete (agent discretion — alinhado a categorias/cartões); ledger e saldo históricos intactos; some dos pickers de nova despesa
- **Mensagens de erro:** quando uma operação for rejeitada, mensagem **específica com contagem** (ex.: “Há N despesas usando esta categoria”) — aplica-se a validações/rejeições (ex.: `markPaid` em cartão), não ao soft-delete em si (que sucede)
- Soft-deleted entities continuam resolvíveis por id para exibir nome em despesas históricas
- Despesas: exclusão permanece **hard delete** (com estorno de ledger se simples paga) — fora do escopo da discussão de cadastros mestres

### Agent's Discretion

- Contas: soft-delete (B4 → agent)
- Landing pós-login: Categorias
- Saldo inicial de conta: ledger `in` de abertura se `balance ≠ 0`
- `spentAmount`: recalcular na TASK-01 ao mutar despesas card (ciclo TDD #1)
- `expenses.list` sem `yearMonth` = todas; com `yearMonth` = materializa + filtra mês
- UI em PT-BR
- Editar simples paga (`amount`/`accountId`): estornar e relançar ledger

### Declined / Undiscussed Gray Areas → Assumptions

| Área | Default adotado | Rationale |
| ---- | --------------- | --------- |
| Landing pós-login | Rota inicial = Categorias | Cadastros são o entregável; mês é TASK-02 |
| Conta + saldo inicial | Ledger abertura `in` se ≠ 0 | Extrato coerente com saldo |
| `spentAmount` na TASK-01 | Recalcular no CRUD de despesas card | Campo exigido no CRUD de cartões |

---

## Specific References

- Fonte: `docs/tasks/TASK-01-input.md` + TDD decisões #2 e #3
- Soft-delete escolhido explicitamente para categoria (A3) e cartão (C3); conta por consistência

---

## Deferred Ideas

- Purge hard-delete definitivo de cadastros soft-deleted
- UI de settings / mês / fatura / dashboards → TASK-02
- Restore de entidade soft-deleted (não pedido na V1)
