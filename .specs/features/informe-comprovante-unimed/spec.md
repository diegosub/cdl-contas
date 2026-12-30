# Informe de Comprovante Unimed Specification

**Scope tier:** Large  
**Status:** Confirmed (user proceeded to Tasks; Design skipped)  
**Depends on:** task-01-input (auth, shell, SQLite, IPC autenticado), AD-001…AD-004

## Problem Statement

Todo mês o usuário precisa informar o comprovante Unimed à empresa. Sem um recado persistente no Syscong, isso depende de memória e é fácil esquecer. Esta feature cria um registro mensal (pendente / informado / não informado), garante o pendente do mês atual ao entrar no sistema, e deixa a pendência visível no item de menu Unimed.

## Goals

- [ ] Ao autenticar, o mês corrente tem exatamente um registro; se não existia, nasce como `pendente`
- [ ] O usuário marca o mês como informado em um clique (grava a data/hora) e consegue desfazer em um clique
- [ ] Com o mês atual `pendente`, o menu Unimed mostra uma pílula vermelha pulsante; some na hora em que o mês atual é informado
- [ ] A tela lista o histórico; na virada de mês, pendências antigas passam a `não informado` e ainda podem ser informadas atrasado

## Out of Scope

Explicitamente excluído. Documentado para prevenir scope creep.

| Feature | Reason |
| ------- | ------ |
| Anexar PDF/foto do comprovante | O registro é o recado de que o informe foi feito, não o arquivo |
| Enviar e-mail / WhatsApp à empresa | Fora do app; o usuário informa por fora e só registra aqui |
| Outros lembretes (plano odontológico, IR, etc.) | Feature só de Unimed |
| Notificação nativa do SO / agendamento em background | V1 = alerta visual no app após login |
| Backfill de meses anteriores à primeira execução | Só passam a existir registros a partir do primeiro login com a feature |
| Excluir / arquivar / editar a data manualmente | Sem formulário; data = instante do clique |
| Multi-usuário / um registro por pessoa | V1 single-user (AD-004) |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here — nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| Campos do registro | `yearMonth` + `status` + `informedAt` (null se não informado) | Discussão: status + data; um clique, sem observação | y (discuss) |
| Como marcar informado | Botão único; `informedAt` = agora (relógio local) | Discussão: one-click | y (discuss) |
| Desfazer | Um clique, sem confirmação | Discussão: undo_click | y (discuss) |
| Desfazer no mês atual | `informado` → `pendente`, `informedAt` = null | Discussão área 1 | y (discuss) |
| Desfazer em mês passado | `informado` → `não informado` (não `pendente`); `informedAt` = null | `pendente` só é válido no mês corrente; senão a próxima entrada reclassificaria na hora | n — default do agente |
| Tela | Hero do mês atual + lista só dos meses anteriores; sem setas prev/next | Discussão: current_plus_list + no_nav | y (discuss) |
| Virada de mês | Todo `pendente` com `yearMonth` < mês corrente vira `não informado` | Discussão (resposta livre do usuário) | y (discuss) |
| Informar atrasado | Mês `não informado` ainda pode ser marcado informado (`informedAt` = agora) | Discussão: inform_late | y (discuss) |
| Alerta onde | Só no item de menu Unimed (pílula + destaque vermelho). Sem banner no topo das telas | 2026-09-04: usuário pediu remover o banner global | y (user) |
| Visual do menu | Pílula vermelha pulsante com texto “Pendente”; item do menu ganha fundo vermelho quando pendente | Discussão: pill_pulse; reforço visual após tirar o banner | y (user) |
| Quando o alerta some | Imediatamente ao informar o mês atual (pílula no menu) | Discussão: on_inform; banner removido | y (user) |
| Banner global | Fora de escopo — alerta só no menu | Pedido explícito pós-UAT | y (user) |
| Quando garantir o registro | Após login bem-sucedido, uma vez por sessão | Discussão: after_login. Sessão V1 não sobrevive a cold start (AD-004), então cada abertura do app + login reexecuta | y (discuss) |
| App aberto na virada | Não detecta à meia-noite; próxima entrada (próximo login) ajusta | Discussão: on_next_entry | y (discuss) |
| Idempotência | No máximo um registro por `yearMonth` (unique). Se já existe, ensure **não** altera `informado` / `não informado`. Só cria se faltar o mês atual e só reclassifica `pendente` antigo → `não informado` | Discussão: never_dup | y (discuss) |
| Relógio / mês corrente | Calendário civil da máquina, `yearMonth` = `AAAA-MM` (mesmo formato do resto do app) | Consistência com Controle/Dashboards | n — default do agente |
| Nome do menu e rota | Label **Unimed**, rota `/unimed` | Curto no rail; domínio óbvio | n — default do agente |
| Posição no menu | Entre **Cartões** e **Configurações** | Cadastro operacional, não configuração | n — default do agente |
| Histórico vazio | Primeira execução: só o hero do mês atual; lista anterior mostra estado vazio discreto (“Nenhum mês anterior ainda”) | Não há backfill | n — default do agente |
| Ordem da lista | Meses anteriores em ordem decrescente (`yearMonth` DESC) | O mais recente primeiro | n — default do agente |
| Falha no ensure após login | Login conclui; shell autenticado abre; erro de persistência aparece na tela Unimed; não cria duplicata na retry | Banner global removido; recado fica na tela do domínio | y (user) |
| Auth | Leitura e mutação exigem sessão (AD-004), igual aos demais cadastros | Decisão de produto V1 | y (AD-004) |
| `prefers-reduced-motion` | Pílula permanece vermelha e legível, sem pulso | Acessibilidade; o recado visual não depende da animação | n — default do agente |
| Idioma da UI | Português (Brasil); status na UI: Pendente / Informado / Não informado | Padrão do app | n — default do agente |

**Open questions:** none — all resolved or logged above.

---

## User Stories

### P1: Garantir o pendente do mês ao entrar ⭐ MVP

**User Story**: As a usuário autenticado, I want que o sistema crie o registro do mês corrente como pendente se ele ainda não existir so that eu nunca entre num mês novo sem o recado.

**Why P1**: Sem o ensure, a tela e o alerta não têm dado canônico.

**Acceptance Criteria**:

1. WHEN o login é bem-sucedido e não existe registro com `yearMonth` = mês corrente THEN the system SHALL inserir exatamente um registro com `status=pendente` e `informedAt=null`
2. WHEN o login é bem-sucedido e já existe registro para o mês corrente THEN the system SHALL não inserir outro registro e SHALL não alterar `status` nem `informedAt` desse registro
3. WHEN o login é bem-sucedido e existem registros `pendente` com `yearMonth` anterior ao mês corrente THEN the system SHALL atualizar cada um desses registros para `status=não informado`, preservando `informedAt=null`
4. WHEN o login é bem-sucedido e um mês anterior já está `informado` ou `não informado` THEN the system SHALL deixar esse registro intacto
5. WHEN o login falha THEN the system SHALL não criar nem alterar registros Unimed
6. WHEN o ensure é executado de novo na mesma sessão (retry) THEN the system SHALL permanecer idempotente: no máximo um registro por `yearMonth`

**Independent Test**: Login num mês sem registro → 1 pendente. Login de novo → continua 1. Avançar o relógio para o mês seguinte, login → mês novo pendente + mês anterior `não informado` se estava pendente.

---

### P1: Tela Unimed do mês atual ⭐ MVP

**User Story**: As a usuário, I want uma tela no menu para ver o mês atual e marcar que já informei o comprovante (ou desfazer) so that o recado vire um cadastro explícito, não só um alerta.

**Why P1**: É o lugar onde a pendência se resolve.

**Acceptance Criteria**:

1. WHEN o shell autenticado é exibido THEN the system SHALL mostrar o item de menu **Unimed** apontando para `/unimed`
2. WHEN a tela Unimed carrega THEN the system SHALL destacar o mês corrente (mês/ano em português) e o status atual de forma imediatamente legível: pendente com tratamento vermelho; informado com tratamento calmo/sucesso e a data/hora de `informedAt`; não informado não se aplica ao mês corrente após um ensure bem-sucedido
3. WHEN o mês corrente está `pendente` e o usuário aciona “Marquei como informado” THEN the system SHALL persistir `status=informado` e `informedAt` = instante local do clique, e a UI SHALL refletir isso sem recarregar o app
4. WHEN o mês corrente está `informado` e o usuário aciona desfazer THEN the system SHALL persistir `status=pendente` e `informedAt=null`, e a UI SHALL voltar ao estado pendente
5. WHEN a mutação falha THEN the system SHALL manter o status anterior na persistência e exibir erro claro na tela

**Independent Test**: Abrir Unimed no mês novo → vermelho + botão informar → clicar → data aparece e status informado → desfazer → volta a pendente.

---

### P1: Alerta vermelho no menu ⭐ MVP

**User Story**: As a usuário, I want ver no menu que o comprovante do mês ainda não foi informado so that eu saiba que há pendência sem um recado em todas as telas.

**Why P1**: O valor do feature é o recado no menu.

**Acceptance Criteria**:

1. WHEN o mês corrente está `pendente` THEN the system SHALL exibir no item de menu Unimed uma pílula vermelha pulsante com o texto “Pendente” e destacar o próprio item em vermelho
2. WHEN o mês corrente não está `pendente` (`informado`) THEN the system SHALL não exibir a pílula nem o destaque vermelho no menu
3. WHEN o usuário informa o mês corrente a partir da tela Unimed THEN a pílula SHALL desaparecer imediatamente, sem exigir logout
4. WHEN o usuário desfaz o informe do mês corrente THEN a pílula SHALL reaparecer imediatamente
5. WHEN o ambiente pede `prefers-reduced-motion: reduce` THEN the system SHALL manter a pílula vermelha e legível, sem animação de pulso
6. WHEN qualquer tela autenticada está aberta THEN the system SHALL **não** exibir banner/faixa de pendência Unimed no topo do conteúdo

**Independent Test**: Login com mês pendente → pílula no menu Unimed em Controle/Dashboards/etc., sem faixa no topo. Informar em Unimed → pílula some. Desfazer → volta.

---

### P2: Histórico e informe atrasado

**User Story**: As a usuário, I want ver os meses anteriores e ainda poder marcar um mês esquecido como informado so that o histórico mostre o que passou e o que foi regularizado tarde.

**Why P2**: O mês atual já funciona no P1; o histórico completa o ciclo de vida.

**Acceptance Criteria**:

1. WHEN a tela Unimed carrega e existem registros com `yearMonth` anterior ao mês corrente THEN the system SHALL listá-los abaixo do hero, mais recente primeiro, com status (Informado + data, ou Não informado)
2. WHEN não existe nenhum mês anterior THEN the system SHALL mostrar estado vazio discreto na lista, sem fingir meses inventados
3. WHEN um item `não informado` recebe “Marquei como informado” THEN the system SHALL persistir `status=informado` e `informedAt` = agora, sem alterar o mês corrente
4. WHEN um item passado `informado` é desfeito THEN the system SHALL persistir `status=não informado` e `informedAt=null` (não `pendente`)
5. WHEN o mês corrente está `informado` e só um mês passado está `não informado` THEN the system SHALL **não** mostrar a pílula no menu (alerta é só do mês atual)

**Independent Test**: Ter agosto `não informado` e setembro informado → sem pílula. Informar agosto atrasado → agosto mostra data. Desfazer agosto → volta a não informado.

---

## Edge Cases

- WHEN o relógio local está em 31/01 23:59 e o próximo login é 01/02 THEN the system SHALL tratar fevereiro como mês corrente (criar pendente) e reclassificar janeiro `pendente` para `não informado`
- WHEN o registro do mês corrente já está `informado` e o usuário loga de novo THEN the system SHALL não reabrir como `pendente`
- WHEN dois cliques rápidos em “Marquei como informado” THEN the system SHALL permanecer com um único registro `informado` (idempotente; segunda mutação é no-op ou o mesmo resultado)
- WHEN o usuário não autenticado tenta a rota `/unimed` THEN the system SHALL redirecionar para login (mesmo `authGuard` do shell)
- WHEN o ensure falha após login THEN the system SHALL deixar o usuário no shell e sinalizar a falha na tela Unimed; retry posterior do ensure não duplica `yearMonth`

---

## Implicit-requirement dimensions

| Dimension | Requirement or N/A |
| --------- | ------------------ |
| Input validation & bounds | `yearMonth` `AAAA-MM`; status só nos três valores; mutações só em registro existente |
| Failure / partial-failure | Ensure falha ≠ bloquear login; mutação falha = persistência inalterada + erro na UI |
| Idempotency / retry / duplicate | Unique `yearMonth`; ensure e mark/undo idempotentes |
| Auth boundaries & rate limits | Sessão obrigatória; rate limit N/A (desktop local) |
| Concurrency / ordering | Unique constraint no SQLite; um usuário V1 |
| Data lifecycle / expiry | Sem TTL/delete nesta feature; histórico acumula |
| Observability | N/A — app desktop local, sem telemetria nesta feature |
| External-dependency failure | N/A — sem rede / Unimed API |
| State-transition integrity | Ver máquina de estados abaixo |

### Máquina de estados

```
[login] mês corrente ausente     → cria pendente
[login] pendente && mês < atual  → não informado

pendente        --inform--> informado     (informedAt = agora)
informado       --undo, mês atual--> pendente        (informedAt = null)
informado       --undo, mês passado--> não informado (informedAt = null)
não informado   --inform--> informado     (informedAt = agora)
```

Transições inválidas (ex.: criar segundo registro do mesmo mês) são rejeitadas pela unique key / no-op do ensure.

---

## Requirement Traceability

| Requirement ID | Story | Phase | Status |
| -------------- | ----- | ----- | ------ |
| UNI-01 | P1: Ensure cria pendente do mês corrente | Execute | Verified |
| UNI-02 | P1: Ensure idempotente se o mês já existe | Execute | Needs Fix |
| UNI-03 | P1: Virada — pendente antigo → não informado | Execute | Verified |
| UNI-04 | P1: Ensure não mexe em informado / não informado | Execute | Verified |
| UNI-05 | P1: Login falho não altera Unimed | Execute | Needs Fix |
| UNI-06 | P1: Menu Unimed + rota `/unimed` | Execute | Needs Fix |
| UNI-07 | P1: Hero do mês atual + mark informado (data=agora) | Execute | Needs Fix |
| UNI-08 | P1: Desfazer mês atual → pendente | Execute | Needs Fix |
| UNI-09 | P1: Erro de mutação preserva estado | Execute | Needs Fix |
| UNI-10 | P1: Pílula vermelha pulsante no menu se pendente | Execute | Needs Fix |
| UNI-11 | P1: Sem banner global no topo das telas | Execute | Implementing |
| UNI-12 | P1: Pílula some/reaparece na hora ao informar/desfazer | Execute | Needs Fix |
| UNI-13 | P1: Reduced-motion sem pulso na pílula | Execute | Needs Fix |
| UNI-14 | P2: Lista de meses anteriores + vazio | Execute | Needs Fix |
| UNI-15 | P2: Informar atrasado | Execute | Verified |
| UNI-16 | P2: Desfazer passado → não informado; alerta só do mês atual | Execute | Needs Fix |

**ID format:** `UNI-NN`  
**Coverage:** 16 total, 16 mapped to tasks (see `tasks.md`), 0 unmapped

---

## Success Criteria

- [ ] Login num mês sem registro deixa exatamente um `pendente` e a pílula visível no menu Unimed
- [ ] Um clique informa (com data visível); um clique desfaz; alerta acompanha na hora
- [ ] Login no mês seguinte reclassifica o pendente antigo para `não informado`, cria o novo pendente, e ainda permite informar o mês atrasado
- [ ] Zero duplicatas de `yearMonth` após logins e cliques repetidos
