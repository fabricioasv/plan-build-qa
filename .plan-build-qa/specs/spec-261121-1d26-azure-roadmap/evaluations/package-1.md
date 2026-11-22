# Evaluation: Package 1

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| npm-run-test | - | sim | passou | `npm run test` | 0 | [pbq] Usage integration: Claude, Codex, Cursor, bugs e vigencias passaram. Azure MCP CLI integration passed npm notice run pbq-harness@0.8.0 test npm notice run node ./tests/pbq-init-smoke.mjs && node ./tests/pbq-usage.mjs && node ./tests/pbq-mcp.mjs |
| pbq-analyze | - | sim | passou | `node ./bin/pbq.mjs analyze .` | 0 | ...: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json [pbq] Resumo: 0 violacoes, 38 warnings em 39 specs [pbq] Resultado: OK |

Status permitidos:

- `passou`
- `falhou`
- `pendente`
- `nao-aplicavel`

Regra:

- Todo sensor obrigatorio do contrato deve aparecer nesta tabela.
- `Score: 1` exige todos os sensores obrigatorios com status `passou`.
- Se algum sensor obrigatorio estiver `falhou`, `pendente` ou ausente, o Score deve ser `0`.

## Log De Execucao Dos Sensores

- Executado em: 2026-11-21T11:09:13.584Z
- Tiers: fast, medium, slow

## Resultado

Todos os sensores executados passaram.

## Evidencias

Em Windows, o comando stdio gerado por `pbq init` para Claude iniciou com organizacao ficticia e PAT de teste. A chamada MCP `initialize` identificou Azure DevOps MCP Server 2.11.0 e protocolo 2024-11-05. `tools/list` retornou 44 ferramentas.

## Violacoes Encontradas

Nenhuma violacao critica encontrada pelos sensores executados.

## Riscos Residuais

Autenticacao e publicacao de work items em um projeto Azure real dependem de validacao com uma credencial desse projeto.

## Proxima Acao Recomendada

Atualizar progress.md e roadmap.md se a spec foi concluida.
