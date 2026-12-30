# Informe de Comprovante Unimed Context

**Gathered:** 2026-09-04  
**Spec:** `.specs/features/informe-comprovante-unimed/spec.md`  
**Status:** Locked — Design skipped; Tasks drafted

---

## Feature Boundary

Uma tela Unimed com **um registro por mês** para lembrar de informar o comprovante à empresa. Ao **login**, se o mês atual não tem registro, cria `pendente`; se tem, não mexe (exceto reclassificar pendências de meses já fechados para `não informado`). Menu dedicado; com o mês atual pendente, **pílula vermelha pulsante no nav** (sem banner no topo das telas). Sem anexo de arquivo, sem envio à empresa, sem outros lembretes.

---

## Implementation Decisions

### O registro (lifecycle)

- Guarda `status` + `informedAt` (data/hora em que marcou). Sem observação livre.
- Marcar informado = um botão, sem formulário. A data é o instante do clique.
- Desfazer = um clique, sem diálogo de confirmação.

### Tela e histórico

- Hero do mês atual em destaque + lista dos meses anteriores.
- Sem seletor prev/next de mês.
- Se o mês virar e ainda estava pendente, o status desse mês passado passa a **não informado**.
- Mês atrasado (`não informado`) ainda pode ser marcado como informado (data = agora).

### Alerta vermelho

- Só no item de menu Unimed: pílula “Pendente” com pulso + fundo vermelho no item. Sem banner no topo das telas (decisão 2026-09-04).
- Some na hora em que o mês atual é informado; volta se desfizer.
- Erro de persistência do ensure aparece na tela Unimed, não no shell.

### Quando o sistema verifica

- Depois do login bem-sucedido (uma vez por sessão).
- Virada de mês com o app aberto **não** precisa ser ao vivo; o próximo login ajusta.
- Nunca duplica: um registro por mês. Ensure não reabre um mês já informado.

### Agent's Discretion

- Layout moderno do hero e da lista (hierarquia, tipografia, cor) — pendente vermelho óbvio no hero e no menu.
- `prefers-reduced-motion`: sem pulso; pílula continua vermelha.
- Tratamento visual de Informado (calmo/sucesso) e Não informado (atenção, sem competir com o vermelho do mês atual).
- Relógio = calendário local da máquina; `yearMonth` = `AAAA-MM`.
- Label do menu **Unimed**, rota `/unimed`, entre Cartões e Configurações.
- Sem banner global.
- Desfazer em mês **passado** informado volta para `não informado`, não para `pendente` (`pendente` só no mês corrente).

### Declined / Undiscussed Gray Areas → Assumptions

Todas as linhas “Confirmed? n” na spec (nome da rota, posição no menu, banner não dispensável, desfazer passado → não informado, falha do ensure, reduced-motion, copy do vazio). Nenhuma área escolhida pelo usuário ficou sem decisão.

---

## Specific References

- “Sempre que entrar no sistema… tem registro? se não, insere pendente; se sim, não faz nada.”
- “Alerta vermelho… layout moderno e bonito… o cliente deve bater o olho e saber que está pendente.”
- 2026-09-04: “vamos tirar o alert de cima das telas, deixar só o do menu.”
- Virada de mês: pendente antigo → **não informado** automaticamente.
- Informar atrasado ainda é permitido.

---

## Deferred Ideas

None — discussion stayed within feature scope. (Anexo do comprovante e envio à empresa foram deixados fora de propósito, não adiados.)
