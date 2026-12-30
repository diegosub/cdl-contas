# Verificação no app

Depois de cada alteração que mude o que o app faz ou mostra (código, tela, recurso ou comportamento), teste de ponta a ponta a funcionalidade alterada no app Electron. Só declare a tarefa concluída depois que esse fluxo passar.

Alteração só de documentação ou de spec não exige esse passo.

## Teste e2e

Não use o arquivo SQLite real do app (`scong.sqlite` em `userData`, no macOS em `~/Library/Application Support/scong/`). Crie um arquivo SQLite de teste, separado, e use somente esse arquivo nos testes e2e. Aponte o app para ele com `SCONG_DB_PATH`. Não abra, não copie por cima e não grave no SQLite de uso.

No app que acabou de atualizar (`npm start` com `SCONG_DB_PATH` apontando para o SQLite de teste), percorra o fluxo da funcionalidade como a pessoa usuária: abra a tela, execute a ação e confira o resultado visível. Cubra também estado vazio, erro e as outras telas que leem o mesmo estado, quando a alteração os tocar.

No fechamento, diga o que foi exercitado e o resultado. Se o app não puder ser aberto, diga o que ficou sem verificação e não trate a tarefa como verificada.

## Build do executável e do instalador

Sempre que fizer o build para gerar o executável e o instalador (`npm run dist:mac`), o app empacotado usa o banco original (`scong.sqlite` em `userData`, no macOS em `~/Library/Application Support/scong/`). Não aponte esse build para um SQLite de teste e não deixe `SCONG_DB_PATH` definido.

Antes desse build, apague qualquer SQLite de teste que exista, inclusive arquivos `-wal` e `-shm` ao lado. Isso inclui os bancos de e2e em `/tmp` (`scong-*.sqlite`) e qualquer outro SQLite criado só para teste. Não apague o `scong.sqlite` original de `userData`.

# Testes

## Continue os testes unitários com Vitest, como o repositório já faz.

- Comando: `npm test` (`vitest run`)
- Arquivos: `electron/main/**/*.spec.ts`
- Configuração: `vitest.config.ts`

Regras de domínio, serviços e helpers puros ganham teste unitário. A caminhada no app Electron cobre o que a tela mostra e o teste unitário não alcança.
