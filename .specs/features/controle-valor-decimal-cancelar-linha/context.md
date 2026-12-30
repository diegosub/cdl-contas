# Valor decimal e cancelar linha na Controle Context

**Gathered:** 2026-12-30
**Spec:** `.specs/features/controle-valor-decimal-cancelar-linha/spec.md`
**Status:** Spec approved 2026-12-30 — Squad1 continues the flow

---

## Feature Boundary

Na tela Controle, o valor da nova despesa de cartão na linha e da nova despesa simples aceita ponto ou vírgula como decimal. Clicar fora da linha de cartão cancela o rascunho, sem mensagem, e o clique segue o uso normal da tela. Edição, Entrada, Limite e CSV ficam de fora.

---

## Implementation Decisions

### Valor

- Escopo: linha rápida do cartão e modal de nova despesa simples. user: "Linha rápida do cartão e modal de nova despesa simples (Recomendado: os dois cadastros novos da Controle)"
- Formato: inteiro, ou um separador decimal (ponto ou vírgula) com 1 ou 2 casas. Recusar milhar e os dois separadores juntos. user: "Inteiro, ou um separador decimal (ponto ou vírgula) com 1 ou 2 casas. Recusar milhar e os dois separadores juntos. Ex.: 10, 10,5, 10.50 (Recomendado)"
- `10,50` e `10.50` gravam `10.5`

### Clique fora

- Sempre cancela: apaga a linha, sem mensagem. Pedido: "sempre se comportar como o cancelar, apagando a linha do cadastro, sem mostrar mensagem e continuando o uso do sistema normal"
- Clique em outro cartão, mês, CSV ou pagar: cancela e executa o clique. user: "Cancelar a linha sem mensagem e executar o clique (Recomendado: “continuar o uso do sistema normal”)"
- Isso substitui o bloqueio QEXP-18, QEXP-19 e QEXP-20 enquanto a linha está aberta

### Must never

- user: "Gravar um valor diferente do digitado por causa do separador; Gravar a despesa ao clicar fora; Deixar a tela travada ou com mensagem depois de cancelar; Apagar ou alterar despesas já gravadas ao cancelar a linha"

### Agent's Discretion

Nenhuma ainda.

### Declined / Undiscussed Gray Areas → Assumptions

- Clique durante gravação: ignorar até a gravação terminar. user: "Ignorar o clique fora até a gravação terminar (Recomendado: evita cancelar no meio do save e duplicar)"
- Dentro da linha: categoria, descrição, valor, mensagem e Concluir. user: "Categoria, descrição, valor, a mensagem da linha e o botão Concluir (Recomendado)"

---

## Specific References

- Tela Controle (`/month`)
- Linha de cadastro rápido na fatura do cartão
- Modal de nova despesa simples

---

## Deferred Ideas

- Aceitar ponto ou vírgula no modal de edição
- Separador de milhar
- Tecla Escape para cancelar a linha
