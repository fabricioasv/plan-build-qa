# Evaluation: Package 5

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| npm-run-test | - | sim | passou | `npm run test` | 0 | [pbq] Usage integration: Claude, Codex, Cursor, bugs e vigencias passaram. npm notice run pbq-harness@0.8.0 test npm notice run node ./tests/pbq-init-smoke.mjs && node ./tests/pbq-usage.mjs |
| pbq-analyze | - | sim | passou | `node ./bin/pbq.mjs analyze .` | 0 | ...: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json [pbq] Resumo: 0 violacoes, 38 warnings em 38 specs [pbq] Resultado: OK |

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

- Executado em: 2026-11-19T12:09:54.110Z
- Tiers: fast, medium, slow

## Resultado

Todos os sensores executados passaram.

## Evidencias

Ver tabela de sensores.

## Violacoes Encontradas

Nenhuma violacao critica encontrada pelos sensores executados.

## Riscos Residuais

Registrar manualmente riscos que os sensores nao cobrem.

## Proxima Acao Recomendada

Atualizar progress.md e roadmap.md se a spec foi concluida.

## Revisao Independente - Package 5

Acceptance-check executado pela skill test em 2026-11-19, contra contracts/package-5.md.

- Pre-check: `node tests/pbq-usage.mjs`, exit 0; Claude, Codex, Cursor, bugs e vigencias passaram.
- Gate: `node bin/pbq.mjs package close . --spec spec-261118-5dd7-consumo-tokens-tempo --package 5`, exit 0, Score 1; sensores obrigatorios e evidencias registrados acima.
- `git diff --check`, exit 0; somente avisos de normalizacao LF/CRLF.
- Revisao de codigo, testes e README/tres copias da skill: selecao validada antes dos efeitos; Cursor nao chama coletores Claude/Codex; heranca/idempotencia e origem manual cobertas pela integracao; dashboard deriva agents dos segmentos; dados antigos permanecem legiveis. Nenhum defeito bloqueante encontrado.
- Limite conhecido: Cursor depende de medida manual; auto agrega fontes locais por janela, conforme contrato e documentacao. Analyze retornou 0 violacoes e 38 warnings existentes.
