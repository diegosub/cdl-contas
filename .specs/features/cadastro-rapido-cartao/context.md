# Cadastro rápido de despesa de cartão Context

**Gathered:** 2026-12-30
**Spec:** `.specs/features/cadastro-rapido-cartao/spec.md`
**Status:** Tasks drafted 2026-12-30 — awaiting tasks approval

---

## Feature Boundary

Cadastro rápido só de despesa de cartão, na fatura do cartão selecionado na tela Controle. Despesa simples e a lista da esquerda ficam como estão. O modal de criação de cartão sai. O modal de edição de cartão permanece.

---

## Implementation Decisions

### Escopo

- Só despesa de cartão. user: "vamos fazer a feature somente para despesa de cartões, esquece a despesa simples. A despesa simples fica como está hoje"
- Lista da esquerda sem cadastro na linha. user: "Não será feito o cadastro desse linha no momento"
- Modal de criação de cartão removido. user: "vamos remover o modal de cadastro. Não irá mais existir o modal de cadastro"
- Modal de edição permanece. user: "Sim. Só o modal de criação some; o de edição permanece (Recomendado: é onde se ajusta recorrente e cor)"

### Fluxo da linha

- + mostra a linha. Foco inicial na descrição. user: "Descrição"
- Enter com obrigatórios preenchidos grava e abre outra linha vazia, com foco na categoria. user: "Vazia: categoria, descrição e valor em branco. Foco na categoria (Recomendado)"
- Enter incompleto: não grava, mantém o digitado, mostra o que falta. user: "Não grava, a linha permanece com o que já foi digitado, e a tela mostra o que falta (Recomendado)"
- Mensagens: "Informe a categoria", "Informe a descrição", "Informe um valor maior que zero", nessa ordem. user escolheu three_messages
- Concluir: linha completa grava e fecha; linha vazia só fecha; linha parcial não fecha e mostra o que falta. user escolheu save_if_complete_else_ask
- user: "Ter um botão de + geral, para sempre que clicar aparecer a linha, e o enter sempre mostra outra linha, caso os campos obrigatórios sejam preenchidos. Quando não quiser mais adicionar, um botão de concluir, para desaparecer a linha e voltar o botão de +"
- user: "Enter grava, salva e cria uma nova linha com os campos. Qualquer dúvida pergunte"

### Padrões da criação rápida

- Recorrente = não; cor da linha = nenhuma. Ajuste depois na edição pelo modal. user: "Recorrente = não; cor da linha = nenhuma. Ajuste depois na edição pelo modal (Recomendado)"

### Fatura paga

- Pode cadastrar em fatura paga; o total dessa fatura muda. user: "Pode cadastrar em fatura paga, e o total dessa fatura muda (igual ao modal de hoje). Retiro a regra de nunca alterar o total"

### Troca de contexto

- Com a linha aberta, não troca cartão nem mês. user: "Não troca enquanto a linha estiver aberta. A tela pede para concluir ou limpar antes (Recomendado: evita lançar no cartão ou mês errado)"
- Texto: "Conclua o cadastro da linha antes de trocar de cartão ou de mês"
- Importar CSV com a linha aberta não abre; mantém o rascunho e mostra o mesmo aviso. user: "Não abre a importação, mantém o rascunho e mostra o mesmo aviso de concluir a linha antes (Recomendado)"

### Must never

- Tipo errado
- Cartão errado
- Gravar inválido
- Duplicar por duplo Enter/clique
- Perder rascunho se a gravação falhar

### Agent's Discretion

Nenhuma ainda.

### Declined / Undiscussed Gray Areas → Assumptions

- Nenhum. Os defaults restantes vêm do código atual e estão na spec.

---

## Specific References

- Tela Controle, painel da fatura à direita
- Campos da linha: categoria, descrição e valor
- Tipo identificado pela tabela: fatura do cartão selecionado ⇒ `type=card` + `cardId` selecionado

---

## Deferred Ideas

- Cadastro rápido de despesa simples
- Cadastro na linha da lista da esquerda
