# Contract: Package 2

## Objetivo

Consolidar publicacao e arquivamento em backlog-sync, incluir packages filhos e reutilizar vinculos Azure como contexto.

## Arquivos Permitidos

bin/pbq.mjs, bin/azure-mcp.mjs, bin/azure-links.mjs, templates/adapters/skills/*/SKILL.md (todos os comandos instalados), templates/harness/OVERVIEW.md, README.md, tests/pbq-mcp.mjs, tests/pbq-init-smoke.mjs e registros da spec e roadmap. Espelhar apenas os adaptadores, OVERVIEW e suas entradas no manifest do proprio repositorio em .claude/skills, .agents/skills e .plan-build-qa.

## Mudancas Permitidas

Setup e validacao de JSON, de-para persistente por destino, comando interno de registro, merge dos fluxos e referencia de leitura nas skills. Migrar comando antigo no update preservando customizacoes.

## Criterios de Aceite

- Init/update obtêm organizacao, projeto e tipos spec/bug/package do arquivo. Campos obrigatorios faltantes geram erro com caminho e nomes antes de instalar. Dry-run nao grava.
- Backlog-sync tem previa, apply e arquivo com confirmacao por item. Packages materializados usam tipo configurado e vinculo pai. O update remove adaptadores roadmap-sync gerenciados.
- O de-para separa organizacao/projeto/repositorio, cobre spec, bug e package, preserva entradas em update e evita sobrescrever identidades conflitantes.
- Os demais comandos consultam contexto por MCP em modo leitura quando configurado e seguem locais quando ausente. Primeiro agente tem instrucoes completas, demais referenciam o primeiro.
- Testes CLI verificam configuracao incompleta, migracao, tipos, de-para, selecao e troca de agente mestre e instrucoes de contexto.

## Testes Planejados

Integracao em tests/pbq-mcp.mjs e tests/pbq-init-smoke.mjs para todos os criterios. Sem escrita Azure real no teste.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| npm-run-test | global | medium | npm run test | Fluxos da CLI e contratos de agentes |
| pbq-analyze | global | fast | node ./bin/pbq.mjs analyze . | Coerencia |

## Rollback

Reverter o pacote e regenerar adaptadores via update da versao anterior. Preservar de-para, sourceId e itens remotos.
