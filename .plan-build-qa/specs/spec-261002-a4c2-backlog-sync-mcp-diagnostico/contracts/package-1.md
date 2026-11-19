# Contract: Package 1

## Package

1

## Objetivo

Tornar o `backlog-sync` capaz de diagnosticar indisponibilidade do MCP e orientar configuracao por cliente, mantendo o fluxo de arquivamento restrito a specs planejadas e bugs confirmados como obsoletos.

## Arquivos Permitidos

- `templates/adapters/skills/backlog-sync/SKILL.md`
- `.claude/skills/backlog-sync/SKILL.md`
- `.agents/skills/backlog-sync/SKILL.md`
- `tests/pbq-init-smoke.mjs`
- `.plan-build-qa/manifest.json`
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261002-a4c2-backlog-sync-mcp-diagnostico/**`

## Arquivos Proibidos

- Configuracoes MCP reais e arquivos de credenciais.
- Registros de specs ou bugs de projetos consumidores.

## Mudancas Permitidas

- Colocar preflight de ferramentas de tracker antes da lista de candidatos, com verificacao de leitura/autenticacao e escrita.
- Acrescentar instrucoes concretas para Azure DevOps MCP local no Claude Code e Codex, com referencia a outros clientes e verificacao apos reinicio.
- Corrigir a regra de criacao externa para permitir somente registro de arquivamento confirmado, nunca trabalho ativo novo.
- Reforcar que bugs ativos ficam fora do fluxo.
- Atualizar assercoes de instalacao e hashes do manifest para as copias gerenciadas.

## Mudancas Proibidas

- Implementar sincronizacao de bugs ativos ou status continuo.
- Escrever em tracker, credenciais ou configuracao MCP real.
- Mudar o CLI ou sensores globais.

## Criterios de Aceite

1. As tres copias de `SKILL.md` sao identicas; a instalacao do comando Cursor continua derivada do template existente.
2. A skill manda distinguir MCP ausente, autenticacao falha e ferramenta de escrita indisponivel antes de tentar arquivar.
3. O fallback traz exemplo de `.mcp.json` para Claude Code e `~/.codex/config.toml` para Codex, com organizacao parametrizada, teste de leitura e proibicao de token no arquivo.
4. A skill limita bugs a registros que o usuario decidiu arquivar, exige confirmacao individual e so altera arquivos locais apos ID/link real do tracker.
5. `tests/pbq-init-smoke.mjs` verifica as regras anteriores e `npm run test` passa.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Instalacao e regras da skill |

## Riscos

O comando de configuracao do MCP pode mudar em versoes futuras; o fallback inclui link para documentacao oficial e exige verificacao real de disponibilidade.

## Rollback

Reverter apenas os arquivos permitidos deste package; nenhuma integracao externa ou dado de consumidor e alterado.

## Observabilidade

O agente relata o estado de disponibilidade do MCP e o resultado de cada item arquivado com ID/link. Nao ha runtime novo.

## Duvidas Abertas

Nenhuma.
