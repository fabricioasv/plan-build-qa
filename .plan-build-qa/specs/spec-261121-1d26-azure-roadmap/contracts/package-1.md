# Contract: Package 1

## Objetivo

Instalar o MCP Azure DevOps por repositorio via init/update e disponibilizar /roadmap-sync para os agentes selecionados.

## Arquivos Permitidos

bin/pbq.mjs, bin/azure-mcp.mjs, templates/adapters/skills/roadmap-sync/SKILL.md, templates/harness/OVERVIEW.md, README.md, tests/pbq-mcp.mjs, package.json e registros desta spec e roadmap.

## Mudancas Permitidas

Flags de instalacao, configuracao persistente de organizacao, projeto e autenticacao, merge dos arquivos MCP dos agentes, adaptador de sync, documentacao e testes CLI.

## Criterios de Aceite

- Init e update registram o servidor oficial nos tres clientes selecionados e suportam selecoes individuais.
- A configuracao explicita aceita PAT via ambiente e login interativo, persiste o projeto sem token e respeita dry-run.
- Reexecutar preserva entradas alheias e evita servidores duplicados. Conflito falha antes de escrever.
- /roadmap-sync descreve leitura de specs/bugs, comparacao e upsert por identidade no projeto, simulacao e recuperacao de resposta incerta.
- tests/pbq-mcp.mjs cobre os cenarios de integracao pela CLI.

## Testes Planejados

Integracao em tests/pbq-mcp.mjs para os criterios acima.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| npm-run-test | global | medium | npm run test | Regressao CLI |
| pbq-analyze | global | fast | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Rollback

Reverter o package. Nos repositorios consumidores remover apenas as entradas PBQ do MCP, configuracao Azure do harness e adaptador roadmap-sync. Revisar work items publicados pelos IDs antes de qualquer reversao no Azure.
