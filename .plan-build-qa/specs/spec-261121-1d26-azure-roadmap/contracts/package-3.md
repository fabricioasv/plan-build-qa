# Contract: Package 3

## Objetivo

Registrar pendencia no de-para depois de editar uma spec e reconciliar a revisao com o mesmo work item, preservando alteracoes manuais no Azure.

## Arquivos Permitidos

bin/azure-links.mjs, bin/pbq.mjs, AGENTS.md, CLAUDE.md, templates/adapters/skills/{spec,backlog-sync}/SKILL.md e espelhos principais em .agents/skills, templates/harness/OVERVIEW.md e seu espelho, README.md, .plan-build-qa/manifest.json, tests/pbq-mcp.mjs, registros desta spec e roadmap.

## Mudancas Permitidas

Estado por chave/destino, revisao local, merge dos campos publicados, instrucao gerenciada no init e update e cobertura CLI. Preservar IDs, aliases e adaptadores mestre/referencia.

## Criterios de Aceite

- AGENTS.md e CLAUDE.md orientam registrar pendencia quando Azure estiver configurado. Init e update preservam texto local, dry-run e repeticao.
- Alterar uma spec vinculada grava pendente no de-para mantendo o ID. Alteracao entre preparo e confirmacao nao e marcada sincronizada por engano.
- O apply usa o ID existente, preserva campos remotos alheios e alteracoes exclusivamente remotas; conflito simultaneo fica pendente. Preview e leitura sao sem escrita.
- Registros antigos e migracoes de IDs continuam utilizaveis. Testes de integracao pela CLI cobrem edicao, merge, conflito, confirmacao e instrucao instalada.

## Testes Planejados

Integracao em tests/pbq-mcp.mjs para os criterios acima. E2E com Azure autenticado exige credenciais externas. Regras de merge sao testadas pela interface usada pelo agente.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| npm-run-test | global | medium | npm run test | Regressao de CLI e agentes |
| pbq-analyze | global | fast | node ./bin/pbq.mjs analyze . | Coerencia |

## Rollback

Reverter o pacote e atualizar os adaptadores. Preservar de-para, IDs e work items publicados.
