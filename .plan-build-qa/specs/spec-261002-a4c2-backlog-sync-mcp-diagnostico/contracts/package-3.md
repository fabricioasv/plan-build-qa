# Contract: Package 3

## Package

3

## Objetivo

Simplificar a skill `backlog-sync` para preflight de disponibilidade do MCP e mover as instrucoes de configuracao, autenticacao e projeto para o OVERVIEW do PBQ em todos os agentes suportados.

## Arquivos Permitidos

- `templates/adapters/skills/backlog-sync/SKILL.md`
- `.claude/skills/backlog-sync/SKILL.md`
- `.agents/skills/backlog-sync/SKILL.md`
- `templates/harness/OVERVIEW.md`
- `.plan-build-qa/OVERVIEW.md`
- `tests/pbq-init-smoke.mjs`
- `.plan-build-qa/manifest.json`
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261002-a4c2-backlog-sync-mcp-diagnostico/**`

## Arquivos Proibidos

- Configuracoes MCP e credenciais reais.
- Registros de projetos consumidores.

## Mudancas Permitidas

- Skill: verificar inicialmente se MCP de tracker com ferramenta de escrita existe e responde a leitura segura, sem escrita de teste; se nao, parar e apontar para `.plan-build-qa/OVERVIEW.md`.
- Remover da skill exemplos, comandos e instrucoes de configuracao e autenticacao.
- OVERVIEW e template: documentar configuracao para Claude Code, Codex e Cursor, com organizacao, projeto, login interativo e alternativa Azure CLI, verificacao posterior e segredos fora dos arquivos.
- Atualizar assercoes, hashes e artefatos da spec.

## Mudancas Proibidas

- Escrever no tracker ou configurar MCP real.
- Sincronizar bugs ativos ou modificar a confirmacao individual.
- Alterar CLI e sensores globais.

## Criterios de Aceite

1. A skill manda verificar disponibilidade real do MCP antes de listar candidatos e, se falhar, apenas aponta para `.plan-build-qa/OVERVIEW.md` sem instrucoes de configuracao embutidas.
2. OVERVIEW instalado e template sao identicos e trazem exemplos separados para Claude Code, Codex e Cursor, com `YOUR_ORG`, `YOUR_PROJECT` e `ado_mcp_project`.
3. OVERVIEW explica login interativo e Azure CLI, validacao de acesso ao projeto e que nenhum token entra no arquivo MCP.
4. Bugs ativos continuam fora do fluxo; confirmacao item a item e retorno real do tracker seguem exigidos.
5. Tres copias da skill sao identicas; testes e sensores obrigatorios passam.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Instalacao e regras da skill |

## Riscos

O MCP e sua autenticacao variam por cliente e versao; o guia aponta fontes oficiais e exige verificacao real.

## Rollback

Reverter apenas os arquivos permitidos deste package; nenhum dado externo e alterado.

## Observabilidade

O agente relata apenas se o MCP esta disponivel ou indisponivel e, no ultimo caso, aponta o caminho do guia.

## Duvidas Abertas

Nenhuma.
