# Contract: Package 1

Estado: concluido

## Package

1

## Objetivo

Instalar e executar o fluxo /intent para Feature e Bug do Azure Boards.

## Arquivos Permitidos

- `bin/pbq.mjs` e `bin/azure-links.mjs`
- `templates/adapters/skills/intent/SKILL.md` e `templates/adapters/skills/backlog-sync/SKILL.md`
- `.agents/skills/intent/SKILL.md`, `.agents/skills/backlog-sync/SKILL.md` e `.claude/skills/intent/SKILL.md`
- `README.md` e `tests/pbq-mcp.mjs`
- Artefatos desta spec e sua linha no roadmap.

## Mudancas Permitidas

Fluxo do agente e vinculo inicial pendente no de-para do destino verificado.

## Mudancas Proibidas

Publicacao em massa, implementacao do trabalho importado e mudancas na configuracao do projeto Azure.

## Criterios de Aceite

1. Init e update instalam /intent. A skill aceita um ID positivo e restringe a raiz a Feature e Bug antes de qualquer escrita.
2. A skill cria spec, progresso e contratos e invoca backlog-sync --apply --id somente para essa spec.
3. A integracao CLI verifica vinculo inicial, pendencia, tipo persistente, protecao contra conflito e revisao do work item original.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Suite de integracao |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Testes Planejados

Adicionar casos de instalacao e de-para a tests/pbq-mcp.mjs, incluindo rejeicao de tipos diferentes e repeticao sem substituir a baseline.

## Rollback

Reverter o package. Preservar vinculos Azure ja publicados e remover a skill de instalacoes onde foi distribuida.
