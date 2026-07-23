# TASK-02 — Visualização e Dashboards

| Campo | Valor |
| ----- | ----- |
| ID | TASK-02 |
| Título | Visualização: detalhe do mês + dashboards |
| Tipo | Task humana (entrega ponta a ponta) |
| Depende de | **TASK-01** concluída (cadastros e dados reais no SQLite) |
| Bloqueia | — (fecha V1) |
| Estimativa | ~10–12 dias úteis |
| Status | TODO |
| Owner | TBD |
| Fonte | TDD syscong — Escopo “Tela de detalhe” + “Dashboards comparativos” + decisões #1, #3 (fatura), #4, #5 |

---

## Objetivo

Entregar a **etapa de visualização**: visão do mês (totais, alertas, agrupamentos), pagamento de **fatura de cartão**, indicadores de limite/entrada e **dashboards** comparativos. Ao final, o V1 está completo para uso mensal e análise dos últimos meses, com executável macOS.

## Pré-condição

TASK-01 entregue: login, CRUDs, despesas simples/cartão/recorrentes e `markPaid` de simples funcionando.

## Escopo incluso

### Tela de detalhe do mês
- [ ] Lista do mês agrupada:
  - **Cartões**: grupos por fatura que **fecha** no `yearMonth` (decisão #1), com total da fatura
  - **Simples**: lista flat com valor (mês calendário)
- [ ] Clique no cartão → extrato das despesas daquele ciclo
- [ ] Indicadores:
  - total de despesas do mês
  - já pago / falta pagar (simples via `paid` + faturas via `card_invoices.paid`)
  - alertas de proximidade (`dueAlertDays = 3`, decisão #4)
- [ ] Inputs indicador (sem bloqueio de regra):
  - valor limite para saídas
  - valor de entrada
- [ ] Exibir: entrada, total de saídas, `remainingToSpend = limite − total saídas`

### Pagamento de fatura (cartão)
- [ ] `cards.payInvoice` — marca fatura paga, um ledger na conta escolhida pelo total
- [ ] `cards.unpayInvoice` — estorna
- [ ] UI sem toggle “paga?” em item de cartão

### Dashboards comparativos
- [ ] Gráfico de barras: gastos dos **últimos 6 meses** (simple + card)
- [ ] Por mês: categorias com maior valor (simple + card)

### Release
- [ ] Empacotamento macOS (decisão #5); smoke offline no instalador
- [ ] Windows opcional (não bloqueia gate)

### Fora desta task
- Novos CRUDs de cadastro (já na TASK-01)
- Auth real / multi-usuário / sync / Linux installer

## Contratos IPC a entregar

| Operação | Notas |
| -------- | ----- |
| `settings.get/update` | `spendingLimit`, `income`, `dueAlertDays` |
| `monthSummary.get` | Agrega mês + materializa recorrência se necessário |
| `cards.getStatement` | Extrato do ciclo + status fatura |
| `cards.payInvoice` / `cards.unpayInvoice` | Decisão #3 |
| `dashboard.lastSixMonths` | Série 6 meses |
| `dashboard.categoriesByMonth` | Ranking categorias |

## Done when (aceitação humana)

1. Na tela do mês, vê cartões agrupados com total de fatura e lista de simples.
2. Abre extrato de um cartão e consegue **Pagar fatura** / estornar; saldo da conta reflete um único lançamento do total.
3. Totais “pago / pendente / total” batem com a regra do TDD (simples + status da fatura).
4. Alertas aparecem para datas/vencimentos dentro de 3 dias (e critical no dia/atrasado).
5. Limite e entrada salvam e `remainingToSpend` calcula corretamente.
6. Dashboard 6 meses e categorias por mês incluem despesas simples e de cartão.
7. Executável macOS abre offline e mantém os dados da TASK-01.

## Critérios de verificação sugeridos

- Checklist manual dos 7 itens acima
- Testes: janela de fatura (bordas Fev/31, `D≤C`); `payInvoice` / `unpayInvoice`; agregações do dashboard; alertas

## Referências no TDD

- Escopo → Tela de detalhe + Dashboards
- Decisões #1 (fatura), #3 (pagar fatura), #4 (alerta), #5 (macOS)
- Fórmulas `remainingToSpend`, `totalPaid` / `totalPending`
