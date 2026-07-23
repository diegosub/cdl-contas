# TASK-02 Visualização e Dashboards Context

**Gathered:** 2026-07-23
**Spec:** `.specs/features/task-02-visualizacao-dashboards/spec.md`
**Status:** Confirmed — ready for design

---

## Feature Boundary

Etapa de visualização V1: tela do mês (agrupamentos fatura/simples, totais, alertas, limite/entrada), extrato + pagar/estornar fatura, markPaid de simples no mês, dashboards (6 meses + categorias), release macOS offline. Sem novos CRUDs, sync, pagamento parcial ou instalador Linux.

---

## Implementation Decisions

### Layout da tela do mês (discutido)

- **Hierarquia:** indicadores no topo (total / pago / pendente / limite / entrada / `remainingToSpend`), depois listas
- **Ordem das listas:** grupos de **cartões** (fatura) acima; lista **simples** abaixo
- **Limite e entrada:** campos editáveis **inline** no bloco de indicadores; persistem via `settings.update` no blur/Enter
- **Alertas:** badges nos próprios itens (simples / cartão) + **resumo discreto** (não faixa grande no topo)

### Fluxo pagar/estornar fatura (discutido)

- Clique no grupo do cartão → **página dedicada** de extrato (`cardId` + `yearMonth`); volta para o mês
- No extrato: despesas do ciclo, total, status, vencimento
- **Pagar:** select de contas ativas + botão “Pagar fatura” **na mesma página** (sem modal)
- **Sem confirmação extra** ao pagar — com conta selecionada, o clique executa `payInvoice`
- Erro de saldo insuficiente (e demais rejeições) **inline** na página
- **Estornar:** botão só se fatura paga; **sem confirmação** — clique executa `unpayInvoice`
- Após sucesso: refresh do extrato; ao voltar ao mês, resumo atualizado

### Empty states (discutido)

- Mês sem simples: seção permanece com texto curto **“Nenhuma despesa simples neste mês”**
- Cartão com total 0: **continua na lista** com total R$ 0, clicável → extrato vazio (sem estilo muted especial)
- Limite/entrada em 0 (primeiro uso): campos mostram **`0`**; edição inline quando o usuário quiser
- Sem alertas: **omite** o resumo discreto por completo (não mostrar “Nenhum alerta”)

### Dashboards na UI (discutido)

- **6 meses:** barras verticais simples, rótulo `YYYY-MM` (sem valor numérico obrigatório em cima de cada barra); série sempre ancorada no mês civil de hoje
- **Categorias:** lista ordenada (nome + valor), sem gráfico
- **Seletor do ranking:** prev/next + label (mesmo padrão da tela do mês)
- **Mês sem despesas no ranking:** mensagem **“Sem despesas neste mês”**
- Biblioteca/SVG concreto: decisão técnica no Design (sem mudar contratos IPC)

### Agent's Discretion

**Outros:**
- Navegação de mês: prev/next + label `YYYY-MM` no header da tela do mês
- `dueAlertDays` editável no mesmo bloco de indicadores (campo numérico pequeno) ou adjacente aos settings inline
- Empacotamento macOS: decisão técnica no Design

### Declined / Undiscussed Gray Areas → Assumptions

| Área | Default adotado | Rationale |
| ---- | --------------- | --------- |
| Extrato / pagar / estornar | Página dedicada; select+pagar sem confirmação; estornar sem confirmação | Discutido área 2 — ver Implementation Decisions |
| Empty states | Sem simples → texto; cartão R$ 0 normal; settings 0; omite resumo se zero alertas | Discutido área 3 — ver Implementation Decisions |
| Dashboard UI | Barras verticais + lista categorias; prev/next no ranking; empty “Sem despesas neste mês” | Discutido área 4 (`1A 2A 3A 4A`) |
| Lib de gráfico / packing | Escolha técnica no Design | Agent discretion |

---

## Specific References

- Spec confirmada + layout: `1A 2A 3A 4B`
- Pagar/estornar fatura: `1A 2A 3A 4B`
- Empty states: `1A 2A 3A 4A`
- Dashboards UI: `1A 2A 3A 4A`
- Domínio: TDD decisões #1, #3, #4, #5 + TASK-02
- Continuidade visual: shell/listagens TASK-01 (PT-BR, formulários simples)

---

## Deferred Ideas

- Drawer/sheet para extrato (se V2 quiser menos navegação)
- Gráfico de pizza/treemap para categorias
- Edição de `dueAlertDays` em tela de Settings separada
- Notificações do SO
