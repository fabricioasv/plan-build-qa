# Validacao das alteracoes locais - 2026-11-19

## Resultado

Entrega parcial em relacao ao pedido de tracking por package, spec e bug.
Esta revisao nao substitui evaluations de packages nem altera seus scores.

## Evidencia executada

| Check | Comando | Exit code | Resultado |
| --- | --- | --- | --- |
| Integracao/smoke | `npm test` | 0 | Passou |
| Coerencia | `node bin/pbq.mjs analyze .` | 0 | 0 violacoes, 38 warnings |
| Sintaxe CLI | `node --check bin/pbq.mjs` | 0 | Passou |
| Sintaxe suite | `node --check tests/pbq-init-smoke.mjs` | 0 | Passou |
| Whitespace | `git diff --check` | 0 | Sem erros; avisos de conversao LF/CRLF |

Comparacao textual das skills spec e bug: templates/adapters, .agents e .claude identicos.

## Achados

1. Tracking por bug ausente. `recordPackageUsage` grava somente `specs/<spec>/usage.json`, com packages e totais da spec. Nao existe identificador de bug nem agregacao de consumo por bug no fluxo de registro/dashboard. A spec de consumo tambem omite esse requisito do pedido. Os testes de consumo cobrem packages e specs, sem cenario de atribuicao por bug.
2. Coleta automatica limitada ao Claude Code. O coletor usa transcripts de `.claude/projects`; Codex/Cursor dependem de `--tokens`. Sem transcript aplicavel, o consumo fica indisponivel. Isso esta documentado como limite e fora do escopo da spec atual; nao representa coleta automatica universal.
3. Ajustes de testes implementados: estrategia por nivel em spec/bug, regressao recomendada ou dispensa justificada em bug, testes planejados no contrato, skills e constituicao atualizadas. A suite verifica os artefatos gerados. O preenchimento semantico dessas secoes nao e imposto por analyze/contract check, conforme exclusao explicita do contrato.

## Consumo ja registrado

O usage.json desta spec contem 6.318.959 tokens somados nos tres packages (inclui cache), source Claude Code, custo nao configurado. Esse numero e um registro existente; nao mede esta revisao nem comprova tracking por bug.

## Pendencias

- Completar o contrato de tracking com atribuicao por bug, persistencia, exibicao e teste de integracao correspondente.
- Se a expectativa inclui coleta automatica no Codex, incluir essa fonte explicitamente no contrato; hoje apenas o override manual e suportado.
- Manter a entrega completa como parcial enquanto o nivel de bug estiver ausente.
