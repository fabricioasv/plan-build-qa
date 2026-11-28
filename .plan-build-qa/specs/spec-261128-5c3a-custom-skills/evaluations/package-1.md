# Evaluation: Package 1

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| npm-run-test | - | sim | passou | `npm run test` | 0 | [pbq] Usage integration: Claude, Codex, Cursor, bugs e vigencias passaram. Azure MCP CLI integration passed npm notice run pbq-harness@0.8.0 test npm notice run node ./tests/pbq-init-smoke.mjs && node ./tests/pbq-usage.mjs && node ./tests/pbq-mcp.mjs |
| pbq-analyze | - | sim | passou | `node ./bin/pbq.mjs analyze .` | 0 | ...: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json  - spec-260627-3571-sensor-scope-local-global/package-4.md: sensor obrigatorio citado sem nome cadastrado em sensors.json [pbq] Resumo: 0 violacoes, 38 warnings em 41 specs [pbq] Resultado: OK |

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

- Executado em: 2026-11-28T20:37:39.904Z
- Tiers: fast, medium, slow

## Resultado

Todos os sensores executados passaram.

## Evidencias

Ver tabela de sensores.

## Violacoes Encontradas

Nenhuma violacao critica encontrada pelos sensores executados.

## Revisao De Aceite (acceptance-check independente)

- CA1 passou: codex,claude grava conteudo integral em `.agents/skills/report-custom/SKILL.md` e wrapper em `.claude/...`; cursor,codex grava `.cursor/commands/report-custom.md` integral e referencia em `.agents/...`. Ambos os wrappers reconhecidos por `localSkillReference`. Descricao com `:`, `#` e `"` sai como escalar YAML entre aspas.
- CA2 passou: sem sufixo, maiusculas, `--` duplo, descricao ausente/branca/multilinha, skill existente (inclusive em agente nao selecionado, ex. `.cursor/commands/z-custom.md`) e manifest sem agentes saem com exit 1 sem escrita.
- CA3 passou: `--dry-run` imprime `criaria: <caminho>` sem gravar.
- CA4 passou: coberto no smoke (sync apos editar description; segunda execucao sem `atualizado`/`criado` e mtimes iguais).
- CA5 passou: `create-skill-pbq` em `ADAPTER_SKILLS`, instalado por init nos agentes selecionados; nenhuma entrada termina em `-custom`.
- CA6 passou: `npm run test` exit 0; `pbq analyze .` exit 0 com `Violations: nenhuma` (38 warnings pre-existentes de outras specs).
- Escopo: somente arquivos permitidos alterados; templates/copias das demais skills, `bin/azure-*.mjs` e constitution sem diff. Refatoracao de `planLocalSkillUpdate` apenas extrai `assertNoSymlinkDestinations`, sem mudar prioridade.

## Riscos Residuais

- `yamlScalar` (`bin/pbq.mjs`) deixa sem aspas descricoes que casam com tipos YAML implicitos (`true`, `null`, `123`), que viram booleano/nulo/numero no frontmatter. Fora dos criterios; baixo impacto. Corrigido apos este acceptance-check (literais YAML passam a ser citados, caso coberto em `tests/pbq-init-smoke.mjs`); `npm run test` e `pbq analyze .` reexecutados com exit 0.

## Proxima Acao Recomendada

Atualizar progress.md e roadmap.md se a spec foi concluida.
