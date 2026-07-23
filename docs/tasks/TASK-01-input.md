# TASK-01 — Etapa de Input (cadastros)

| Campo | Valor |
| ----- | ----- |
| ID | TASK-01 |
| Título | Input: fundação + cadastros + despesas |
| Tipo | Task humana (entrega ponta a ponta) |
| Depende de | TDD aprovado ([`docs/TDD-syscong.md`](../TDD-syscong.md)) |
| Bloqueia | TASK-02 |
| Estimativa | ~12–14 dias úteis |
| Status | TODO |
| Owner | TBD |
| Fonte | TDD syscong — Escopo “Etapa de input” + decisões #2 e #3 (parte simples) |

---

## Objetivo

Entregar o app desktop utilizável para **cadastrar e gerenciar** categorias, contas, cartões e despesas (simples/cartão/recorrentes), com login local e persistência SQLite offline. Ao final, um humano consegue autenticar e registrar a base de dados financeira — sem ainda depender da tela de mês/dashboards.

## Escopo incluso

### Fundação (pré-requisito desta task)
- [ ] Bootstrap Angular + Electron + IPC + SQLite gateway
- [ ] Schema/migrations: `users`, `categories`, `accounts`, `account_ledger`, `cards`, `card_invoices`, `expenses`, `settings`
- [ ] Seed login V1: `admin` / `123`
- [ ] Tela de login + guard de rotas
- [ ] Shell autenticado com navegação para telas de cadastro

### Cadastros
- [ ] CRUD **Categorias**
- [ ] CRUD **Contas** (saldo + extrato básico via ledger)
- [ ] CRUD **Cartões** (limite, vencimento, dia de virada, quantidade gasta)
- [ ] CRUD **Despesas**
  - campos: data, categoria, descrição, valor, recorrente, tipo `simple` \| `card`
  - cartão exige `cardId`; simples pode ter `accountId`
- [ ] **Marcar paga / não paga** somente em despesa **simples** (`expenses.markPaid`)
  - ao pagar: ledger `out` + debitar saldo (se houver conta)
  - ao desmarcar: estorno do ledger
- [ ] Rejeitar `markPaid` em despesa de cartão (validação)
- [ ] **Recorrência**: materializar ocorrência ao listar/abrir por `yearMonth` (idempotente; decisão #2)

### Fora desta task (vai para TASK-02)
- Tela de detalhe do mês (agrupamentos, alertas, limite/entrada)
- Pagar / estornar **fatura** do cartão
- Dashboards comparativos (6 meses e categorias)
- Empacotamento/release macOS final (pode haver smoke local aqui; release gate na TASK-02)

## Contratos IPC a entregar

| Operação | Notas |
| -------- | ----- |
| `auth.login` / `auth.logout` | Credenciais fixas V1 |
| `categories.*` | CRUD |
| `accounts.*` | CRUD |
| `cards.list/create/update/delete` | Sem `payInvoice` ainda |
| `expenses.*` | CRUD + `markPaid` só simple |
| Materialização recorrente | Interno ao listar por mês |

## Done when (aceitação humana)

1. App sobe offline (Electron + Angular) e autentica com `admin`/`123`.
2. Dá para criar/editar/excluir categorias, contas e cartões.
3. Dá para criar despesa simples e de cartão com os campos do TDD.
4. Toggle “Paga?” funciona só em simples e reflete no saldo/extrato da conta.
5. Tentativa de pagar despesa de cartão item a item falha com erro claro.
6. Ao reabrir um mês, despesa recorrente não duplica (idempotência).
7. Dados persistem após fechar/reabrir o app (SQLite em `userData`).

## Critérios de verificação sugeridos

- Checklist manual dos 7 itens acima
- Testes unitários/integração mínimos: `markPaid` simple vs card; recorrência idempotente; ledger ao pagar simples

## Referências no TDD

- Escopo → Etapa de input
- Decisões #2 (recorrência), #3 (pagamento simples)
- Modelo de dados e IPC (exceto `monthSummary`, `dashboard.*`, `cards.payInvoice`)
