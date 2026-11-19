# Progress

## Estado Atual

concluido

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | ok |
| 3. implement | ok |
| 4. test/qa | ok |
| 5. roadmap | ok |

## Packages Concluidos

Package 1: Score 1 em `evaluations/package-1.md` (revisao independente encerrada em 2026-11-19; ver evaluations/acceptance-review-packages-1-4.md).
Package 2: Score 1 em `evaluations/package-2.md` (revisao independente encerrada em 2026-11-19; ver evaluations/acceptance-review-packages-1-4.md).
Package 3: Score 1 em `evaluations/package-3.md` (revisao independente encerrada em 2026-11-19; ver evaluations/acceptance-review-packages-1-4.md).

Package 4: Score 1 em `evaluations/package-4.md`, verificado por subagente independente em 2026-11-19.

Package 5: Score 1 em `evaluations/package-5.md`, acceptance-check independente concluido.

## Package Atual

Nenhum; packages 1 a 5 concluidos.

## Decisoes Tecnicas

- Correcao do Package 3: refechar um package antigo estendia a janela sobre packages posteriores e contava tokens em dobro (inclusive entre specs). Medicao passa a ser por segmento incremental, excluindo intervalos ja atribuidos em qualquer `usage.json`.

- Armazenamento em `usage.json` na pasta da spec, porque a evaluation e reescrita a cada `package close`.
- Preco gravado por package no fechamento; o dashboard so estima com o preco atual quando nao ha preco gravado.
- Default de preco `null` (sem preco inventado); custo aparece como nao configurado.

## Sensores Executados

`node ./bin/pbq.mjs contract check . --spec spec-261118-5dd7-consumo-tokens-tempo --package 1` em 2026-11-18: exit 0.
`node ./bin/pbq.mjs contract check . --spec spec-261118-5dd7-consumo-tokens-tempo --package 2` em 2026-11-18: exit 0; gravou `startedAt` do package 2.
`node ./bin/pbq.mjs package close . --spec spec-261118-5dd7-consumo-tokens-tempo --package 2` em 2026-11-18: segunda execucao exit 0, `npm-run-test` e `pbq-analyze` passaram; Score 1.
`node ./bin/pbq.mjs contract check . --spec spec-261118-5dd7-consumo-tokens-tempo --package 3` em 2026-11-18: exit 0.
`node ./bin/pbq.mjs package close . --spec spec-261118-5dd7-consumo-tokens-tempo --package 3` em 2026-11-18: exit 0, `npm-run-test` e `pbq-analyze` passaram; Score 1; registros legados dos packages 1 e 2 lidos como segmento unico.
`node ./bin/pbq.mjs package close . --spec spec-261118-5dd7-consumo-tokens-tempo --package 1` em 2026-11-18: exit 0, `npm-run-test` e `pbq-analyze` passaram; Score 1. Consumo registrado em `usage.json` pela propria feature (inicio = criacao de `spec.md`, pois o contract check rodou antes da feature existir).

## Falhas Anteriores

Package 2, primeira tentativa de `package close` em 2026-11-18: Score 0, `pbq-analyze` falhou por Package Atual divergente (roadmap=1, progress=2); `npm-run-test` passou. Roadmap corrigido e gate repetido com Score 1.

## Riscos Acumulados

- Medicao real do Package 1: ~98% dos tokens sao leitura de cache; preco medio unico superestima o custo se calibrado por preco de input.

## Pendencias

- Revisao independente dos packages 1 a 4 concluida em 2026-11-19; evidencia compartilhada da suite completa em evaluations/acceptance-review-packages-1-4.md.
- Trabalho fora de qualquer janela (antes do primeiro `contract check` e entre fechamento e proximo `contract check`) nao e atribuido.
- Preco real ainda nao informado pelo usuario; editar DASHBOARD_TOKEN_PRICE_HISTORY no inicio de bin/pbq.mjs. Valor inicial null preserva custo desconhecido.

## Contexto Para Retomada

Packages 1 a 3 fechados com Score 1 no gate; `usage.json` final (6,32M tokens, ~11 min ativos medidos). Falta acceptance-check independente.

## Revisao de 2026-11-19

Validacao manual independente das alteracoes locais: npm test exit 0; analyze exit 0 (0 violacoes, 38 warnings); sintaxe e diff check passaram. Entrega parcial frente ao pedido: tracking por bug ausente; coleta automatica somente Claude Code. Evidencias e limites em evaluations/validacao-2026-11-19.md. Scores historicos preservados; esta revisao nao executou package close.


## Package 4 - 2026-11-19

Etapa atual: contract (validacao). Pedido do usuario autoriza tracking faltante por bug/Codex e precos por vigencia. Packages anteriores preservados; testes planejados no contrato 4.

Contrato 4 aprovado por subagente independente (contract_check), exit 0 em 2026-11-19. Implementacao pronta para verificacao: bugs, Codex, precos por vigencia e fixtures de integracao. Etapa atual: test/qa.

## Encerramento - 2026-11-19

Todos os packages concluidos. Verificacao independente acceptance_check: teste direcionado exit 0; gate package 4 exit 0, npm-run-test e pbq-analyze passaram (0 violacoes, 38 warnings preexistentes). Evaluation package-4.md Score 1; revisao independente dos contratos 1 a 3 e da evidencia compartilhada encerrou a pendencia historica. Sem bypass.

Novo tracking: investigacao por bug (usage start/record), correcao vinculada por --bug, fontes Claude Code e Codex. Preco por vigencia UTC no array DASHBOARD_TOKEN_PRICE_HISTORY, USD por token; eventos detalhados cruzam vigencias, manual/legado usa endedAt. Custos explicitos anteriores preservados, estimativas recalculadas no dashboard sem escrever dados antigos. README e skill bug atualizados; nenhuma dependencia adicionada.

Falha encontrada na verificacao: fixture inicialmente nao cadastrava sensor para package close. Corrigida com sensor real de fixture; nenhum gate foi relaxado. Correcao adicional: arredondar custo apenas apos somar eventos para preservar fracoes.

Risco residual: atribuicao por janela, nao por prompt; sessoes simultaneas podem disputar a mesma janela. Preco inicial nao configurado (null); consumo/custo ausente permanece desconhecido.

Contexto final para retomada: implementacao aprovada e roadmap concluido. O usuario precisa apenas informar seus valores reais no array e gerar o dashboard. O fechamento atualizou usage.json do package 4 automaticamente; os dados historicos foram preservados.

## Package 5 - Revisao Cursor

Etapa atual: contract-check. Revisao solicitada pelo usuario; corrigir documentacao e isolamento de fonte/origem Cursor. Contrato package-5.md delimita suporte manual medido e testes de integracao.

Contrato 5 aprovado por cursor_contract (subagente independente), exit 0. Implementacao e fixtures Cursor prontas para acceptance-check.

## Encerramento Package 5 - 2026-11-19

cursor_acceptance (subagente de contexto fresco) aprovou: node tests/pbq-usage.mjs exit 0, gate package close 5 exit 0, npm-run-test e pbq-analyze passaram (0 violacoes, 38 warnings existentes), git diff --check exit 0. Score 1 e revisao independente em evaluations/package-5.md. Sem bypass.

Skill bug sincronizada em template/.agents/.claude e testada em instalacao Cursor-only. Selecao --agent valida antes de efeitos, filtra fonte Claude/Codex, Cursor fica unavailable/null sem medida e aceita --tokens medidos; agent persiste no segmento e agents e exposto no dashboard. Start guarda preferencia, record herda quando flag ausente, start repetido nao altera selecao. Package close recebe --agent por execucao. Default auto preserva compatibilidade. Precos por vigencia preservados.

Limitacao explicita: sem coletor automatico nativo Cursor nesta versao; suporte manual medido. Documentacao consultada: https://cursor.com/docs/hooks.md. Nao se assumiu esquema de tokens em transcripts/hooks nao validado. Medicao automatica Cursor permanece evolucao futura, nao declarada como entregue.
