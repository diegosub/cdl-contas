# TASK-03 Backup e Restore da Base de Dados Specification

**Scope tier:** Complex
**Status:** Confirmed
**Depends on:** task-01-input, task-02-visualizacao-dashboards (schema atual do banco, `DatabaseGateway`, padrão de IPC autenticado)

## Problem Statement

O Syscong V1 guarda toda a base em um único arquivo SQLite local (`userData/syscong.sqlite`), sem nenhum mecanismo de backup ou portabilidade. Se o usuário trocar de computador, reinstalar o SO ou apenas quiser uma cópia de segurança, os dados ficam presos ao dispositivo atual — não há como levar o histórico financeiro para outra máquina. Esta feature cria uma tela de Configurações onde o usuário define uma pasta de backup, dispara backups manuais e restaura uma base a partir de um arquivo de backup (o mesmo formato gerado pelo backup), viabilizando o uso do app em outros dispositivos.

## Goals

- [ ] Usuário configura (e pode trocar) a pasta onde os backups serão salvos, via diálogo nativo do SO
- [ ] Usuário dispara um backup manual e recebe uma cópia binária íntegra e consistente do banco atual, com nome único (timestamp), na pasta configurada
- [ ] Usuário restaura a base a partir de um arquivo de backup escolhido livremente (qualquer pasta/dispositivo de origem), substituindo 100% dos dados atuais, com validação, confirmação explícita e rede de segurança (backup automático pré-restore + rollback em caso de erro)
- [ ] Um backup gerado em um dispositivo pode ser restaurado em outra instalação do Syscong, preservando todos os dados

## Out of Scope

Explicitamente excluído. Documentado para prevenir scope creep.

| Feature | Reason |
| ------- | ------ |
| Backup automático / agendado (ao fechar o app, por horário, etc.) | V1 = gatilho sempre manual (decisão do usuário nesta especificação) |
| Sincronização em nuvem / rede entre dispositivos | Fora do V1 — usuário transporta o arquivo manualmente (USB, drive, AirDrop, etc.) |
| Criptografia / senha no arquivo de backup | Fora do V1 — mesmo nível de proteção do `.sqlite` já existente hoje |
| Restore parcial / merge entre duas bases | Restore é sempre substituição total, nunca mescla |
| Limpeza / retenção automática de backups antigos na pasta | Decisão: manter todos os arquivos, sem limpeza automática (usuário gerencia manualmente) |
| Editar `spendingLimit` / `income` / `dueAlertDays` nesta tela | Já existem na tela do mês (`SettingsService`/`SettingsApi`); fora do escopo desta feature |
| Restaurar backup com `user_version` (schema) mais novo que o suportado pela versão instalada do app | Fora do V1 — só é suportado restaurar backups com schema igual ou mais antigo que o do app atual (migrations rodam para frente) |
| Multi-usuário / backups isolados por usuário | V1 é single-user em sessão em memória (AD-004) |

---

## Assumptions & Open Questions

Every ambiguity is resolved or recorded here — nothing is left silently unclear.

| Assumption / decision | Chosen default | Rationale | Confirmed? |
| --------------------- | --------------- | --------- | ---------- |
| Gatilho do backup | Somente manual, botão "Fazer backup agora" | Simplicidade V1; usuário decidiu explicitamente | y |
| Onde persistir o caminho da pasta de backup configurada | Fora do banco, em arquivo de config do Electron em `userData` (não na tabela `settings` do SQLite) | Se ficasse dentro do banco, restaurar um backup de outro device sobrescreveria a config local deste device | y |
| Formato/nome do arquivo de backup | Cópia binária consistente do `.sqlite` (via API de backup nativa do `better-sqlite3`, segura mesmo em modo WAL), nome `syscong-backup-AAAA-MM-DD-HHmmss.sqlite` | Simplicidade, sem dependências extras (zip), e uso da API oficial garante consistência sem lock manual | y |
| Backup de segurança automático antes de um restore | Sim, sempre, na pasta de backup configurada (ou pasta padrão de fallback — ver abaixo) | Restore é destrutivo; precisa de rede de segurança / possibilidade de desfazer | y |
| Como aplicar o restore após concluído | App fecha e reabre sozinho (`app.relaunch()` + `app.exit()`) | Conexão do banco é singleton aberta no boot; reabrir do zero é o caminho mais simples e seguro | y |
| Validação do arquivo escolhido para restore | Estrita: assinatura de cabeçalho SQLite + presença das tabelas centrais do schema Syscong; se inválido, bloqueia e mantém base atual intacta | Evita corromper a base atual com um arquivo qualquer escolhido por engano | y |
| Retenção de backups antigos na pasta | Manter todos, sem limpeza automática | Simplicidade V1; usuário decide quando limpar manualmente | y |
| Nome da tela e rota | "Configurações" em `/configuracoes`, com link novo na navegação lateral (`shell-layout.component.ts`) | Consistente com nomenclatura em português das demais telas (Categorias, Cartões, Dashboards) | n — não discutido, default do agente |
| Pasta de fallback para o backup de segurança pré-restore quando nenhuma pasta de backup está configurada | `userData/backups/` | Evita bloquear um restore urgente (ex.: reinstalação limpa em device novo) só por falta de config prévia | n — não discutido, default do agente |
| Filtro do diálogo nativo de seleção de arquivo para restore | Sugere `*.sqlite`, mas permite "todos os arquivos" | Usuário pode ter renomeado/copiado o arquivo sem extensão ao transportar entre devices | n — não discutido, default do agente |
| Colisão de nome de arquivo de backup no mesmo segundo | Sobrescreve o arquivo existente com esse nome | Caso extremo de baixíssimo impacto (gatilho é manual, um clique por vez) | n — não discutido, default do agente |
| Usuário escolhe para restore o mesmo arquivo que já é o banco ativo | Tratado como no-op seguro: sistema detecta mesmo caminho, avisa e não executa nada | Proteção óbvia contra erro de seleção do usuário | n — não discutido, default do agente |
| Sessão de login após o restore/relaunch | Reiniciada (usuário precisa logar de novo) | Consistente com AD-004 (sessão em memória, não persistida) — comportamento já existente em qualquer cold start | n — não discutido, default do agente |

**Open questions:** none — all resolved or logged above.

---

## User Stories

### P1: Configurar pasta de backup ⭐ MVP

**User Story**: Como usuário do Syscong, quero escolher em qual pasta os backups da minha base serão salvos, para saber sempre onde encontrar meus arquivos de backup.

**Why P1**: Pré-requisito para qualquer backup manual funcionar.

**Acceptance Criteria**:

1. WHEN o usuário abre a tela de Configurações THEN o sistema SHALL exibir o caminho da pasta de backup atualmente configurada, ou uma mensagem clara de que nenhuma pasta foi configurada ainda.
2. WHEN o usuário clica em "Escolher pasta" THEN o sistema SHALL abrir o diálogo nativo de seleção de pastas do sistema operacional.
3. WHEN o usuário seleciona uma pasta no diálogo THEN o sistema SHALL persistir esse caminho imediatamente em um arquivo de configuração fora do banco de dados (em `userData`), sem exigir um botão "Salvar" separado, e atualizar a tela com o novo caminho.
4. WHEN o usuário cancela o diálogo de seleção de pasta THEN o sistema SHALL manter inalterado o caminho previamente configurado.
5. WHEN nenhuma pasta de backup está configurada THEN o sistema SHALL manter o botão "Fazer backup agora" desabilitado, com texto/tooltip orientando a configurar a pasta primeiro.

**Independent Test**: Abrir Configurações sem nada configurado → ver estado vazio e botão de backup desabilitado; escolher uma pasta → ver caminho exibido e botão de backup habilitado; fechar e reabrir o app → caminho continua configurado.

---

### P1: Realizar backup manual ⭐ MVP

**User Story**: Como usuário do Syscong, quero clicar em um botão e gerar uma cópia de segurança da minha base atual na pasta configurada, para poder levá-la a outro dispositivo ou me proteger de perda de dados.

**Why P1**: É a entrega central da feature — sem isso não existe arquivo para restaurar em outro device.

**Acceptance Criteria**:

1. WHEN o usuário clica em "Fazer backup agora" com uma pasta válida configurada THEN o sistema SHALL gerar uma cópia binária consistente do banco atual (via API de backup do `better-sqlite3`, segura mesmo com `journal_mode = WAL`) na pasta configurada, com nome `syscong-backup-AAAA-MM-DD-HHmmss.sqlite`.
2. WHEN o backup termina com sucesso THEN o sistema SHALL exibir uma mensagem de sucesso citando o nome do arquivo gerado.
3. WHEN a pasta configurada não existe mais, não é gravável, ou não há espaço em disco suficiente THEN o sistema SHALL exibir uma mensagem de erro clara e SHALL manter o banco original intacto e em uso normal (nenhum estado inconsistente).
4. WHEN dois backups são disparados dentro do mesmo segundo (mesmo nome de arquivo resultante) THEN o sistema SHALL sobrescrever o arquivo existente com esse nome.

**Independent Test**: Com pasta configurada, clicar em "Fazer backup agora" e verificar no sistema de arquivos que o `.sqlite` foi criado com o conteúdo atual do banco; apontar a pasta para um caminho inexistente/sem permissão e confirmar que aparece erro sem travar o app.

---

### P1: Restaurar base de dados a partir de arquivo ⭐ MVP

**User Story**: Como usuário do Syscong, quero restaurar minha base a partir de um arquivo de backup (gerado em qualquer dispositivo), para continuar usando o app com meu histórico completo em um computador novo ou após reinstalar.

**Why P1**: É o objetivo declarado da feature — usar o app em outros dispositivos restaurando a base.

**Acceptance Criteria**:

1. WHEN o usuário clica em "Restaurar backup" THEN o sistema SHALL abrir o diálogo nativo de seleção de arquivo, sugerindo o filtro `*.sqlite` mas permitindo escolher qualquer arquivo.
2. WHEN o usuário seleciona um arquivo THEN o sistema SHALL validar que é um banco SQLite válido (assinatura de cabeçalho) e contém as tabelas centrais do schema Syscong (`users`, `categories`, `cards`, `expenses`, `settings`); WHEN a validação falhar THEN o sistema SHALL exibir um erro claro, abortar a operação e manter a base atual intacta e em uso.
3. WHEN o arquivo escolhido é exatamente o arquivo do banco atualmente em uso (mesmo caminho resolvido) THEN o sistema SHALL tratar como no-op seguro, avisando o usuário sem executar nenhuma alteração.
4. WHEN o arquivo escolhido tem `user_version` (versão de schema) maior do que a versão suportada pela instalação atual do app THEN o sistema SHALL bloquear a restauração com mensagem explicando que é necessário atualizar o app antes de restaurar esse arquivo.
5. WHEN o arquivo é válido e compatível THEN o sistema SHALL exibir uma confirmação explícita informando que todos os dados atuais serão substituídos permanentemente, exigindo confirmação do usuário antes de prosseguir.
6. WHEN o usuário confirma a restauração THEN o sistema SHALL primeiro gerar um backup de segurança automático da base atual (nome `syscong-backup-pre-restore-AAAA-MM-DD-HHmmss.sqlite`) na pasta de backup configurada, ou em `userData/backups/` caso nenhuma pasta esteja configurada.
7. WHEN o backup de segurança é concluído THEN o sistema SHALL fechar a conexão atual do banco, substituir o arquivo do banco principal pelo conteúdo do arquivo escolhido, reabrir a conexão e aplicar as migrations pendentes para elevar o schema restaurado até a versão atual do app.
8. WHEN a restauração e as migrations terminam com sucesso THEN o sistema SHALL fechar e reabrir automaticamente o aplicativo para aplicar o estado restaurado (sessão de login reiniciada, conforme comportamento padrão de cold start).
9. WHEN ocorrer qualquer erro durante a substituição do arquivo ou durante as migrations do arquivo restaurado THEN o sistema SHALL reverter automaticamente para o backup de segurança gerado no passo 6, preservando a base original íntegra e utilizável, e SHALL exibir uma mensagem de erro ao usuário.
10. WHEN o usuário cancela a confirmação do passo 5 THEN o sistema SHALL abortar a operação sem qualquer alteração na base atual.

**Independent Test**: Gerar um backup (`.sqlite`), apagar/alterar alguns dados na base atual, restaurar o backup gerado e confirmar que os dados voltam ao estado do momento do backup; testar também com um arquivo `.txt` renomeado para `.sqlite` e confirmar que a validação rejeita sem afetar a base atual.

---

### P2: Acesso rápido à pasta de backups

**User Story**: Como usuário do Syscong, quero um atalho para abrir a pasta de backups configurada no explorador de arquivos do meu sistema, para localizar e copiar os arquivos facilmente.

**Why P2**: Conveniência — não bloqueia o fluxo central de backup/restore, mas reduz atrito para levar o arquivo a outro dispositivo.

**Acceptance Criteria**:

1. WHEN uma pasta de backup está configurada e o usuário clica em "Abrir pasta" THEN o sistema SHALL abrir essa pasta no explorador de arquivos nativo do SO (Finder/Explorer).
2. WHEN nenhuma pasta está configurada THEN o sistema SHALL manter o botão "Abrir pasta" desabilitado.

**Independent Test**: Com pasta configurada, clicar em "Abrir pasta" e verificar que o Finder abre no diretório correto.

---

### P3: Ver data do último backup

**User Story**: Como usuário do Syscong, quero ver quando foi meu último backup, para saber se preciso gerar um novo antes de trocar de dispositivo.

**Why P3**: Informação útil, mas não bloqueia o uso da feature principal.

**Acceptance Criteria**:

1. WHEN um backup manual (ou um backup de segurança pré-restore) é concluído com sucesso THEN o sistema SHALL persistir a data/hora desse evento junto à configuração (fora do banco) e exibi-la na tela de Configurações como "Último backup: [data/hora]".
2. WHEN nenhum backup foi realizado ainda THEN o sistema SHALL exibir "Nenhum backup realizado ainda" no lugar da data.

**Independent Test**: Realizar um backup e ver o texto "Último backup" atualizar imediatamente na tela.

---

## Edge Cases

- WHEN o app é aberto pela primeira vez, sem nenhuma configuração de backup THEN a tela SHALL exibir um estado vazio claro, sem erros.
- WHEN o usuário cancela o diálogo de confirmação de restore THEN nada SHALL ser alterado na base atual.
- WHEN a pasta de backup configurada aponta para um local sem permissão de escrita ou dentro do pacote somente-leitura do app THEN a tentativa de backup SHALL falhar com mensagem de erro clara (coberto por P1 Backup manual, AC 3).
- WHEN o arquivo de backup de segurança pré-restore falha ao ser gerado (ex.: disco cheio) THEN o sistema SHALL abortar todo o restore antes de tocar no banco principal, mantendo a base atual intacta.
- WHEN o processo de restore é interrompido no meio (ex.: app fecha inesperadamente durante a cópia do arquivo) THEN, ao reabrir, o sistema SHALL detectar que o banco principal está ausente/corrompido e SHALL tentar recuperar automaticamente a partir do backup de segurança pré-restore mais recente, se existir.

---

## Requirement Traceability

Each requirement gets a unique ID for tracking across design, tasks, and validation.

| Requirement ID | Story | Phase | Status |
| -------------- | ----------- | ------ | ------- |
| BKP-01 | P1: Configurar pasta de backup | Tasks (T1, T4, T12, T13) | In Tasks |
| BKP-02 | P1: Configurar pasta de backup | Tasks (T4, T8, T12) | In Tasks |
| BKP-03 | P1: Configurar pasta de backup | Tasks (T4, T12) | In Tasks |
| BKP-04 | P1: Realizar backup manual | Tasks (T3, T4, T12) | In Tasks |
| BKP-05 | P1: Realizar backup manual | Tasks (T4, T12) | In Tasks |
| BKP-06 | P1: Restaurar base de dados a partir de arquivo | Tasks (T5, T8, T12) | In Tasks |
| BKP-07 | P1: Restaurar base de dados a partir de arquivo | Tasks (T2, T5) | In Tasks |
| BKP-08 | P1: Restaurar base de dados a partir de arquivo | Tasks (T8, T12) | In Tasks |
| BKP-09 | P1: Restaurar base de dados a partir de arquivo | Tasks (T6) | In Tasks |
| BKP-10 | P1: Restaurar base de dados a partir de arquivo | Tasks (T6, T8) | In Tasks |
| BKP-11 | P1: Restaurar base de dados a partir de arquivo | Tasks (T6) | In Tasks |
| BKP-12 | P1: Restaurar base de dados a partir de arquivo | Tasks (T2, T5) | In Tasks |
| BKP-13 | P2: Acesso rápido à pasta de backups | Tasks (T8, T12) | In Tasks |
| BKP-14 | P3: Ver data do último backup | Tasks (T4, T12) | In Tasks |

**ID format:** `BKP-[NUMBER]`

**Status values:** Pending → In Design (skipped — user decision) → In Tasks → Implementing → Verified

**Coverage:** 14 total, 14 mapped to tasks, 0 unmapped — see `.specs/features/task-03-backup-restore/tasks.md`

---

## Success Criteria

How we know the feature is successful:

- [ ] Usuário configura a pasta de backup e gera um backup manual em menos de 10 segundos, sem erros
- [ ] Um arquivo de backup gerado neste app pode ser restaurado em outra instalação limpa do Syscong, preservando 100% dos dados de negócio (categorias, cartões, despesas, faturas, settings)
- [ ] Nenhum cenário de erro durante o restore deixa a base atual em estado corrompido ou inutilizável (rollback automático sempre funciona)
- [ ] Zero regressão nas telas e fluxos existentes (Categorias, Cartões, Mês, Dashboards)
