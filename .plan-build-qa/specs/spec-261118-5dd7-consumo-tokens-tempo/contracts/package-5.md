# Contract: Package 5

## Package

5

## Objetivo

Revisar tracking para Cursor: documentar medicao manual suportada, registrar agente de origem e impedir coleta de transcripts de outros agentes quando Cursor e selecionado.

## Arquivos Permitidos

- `bin/pbq.mjs`
- `tests/pbq-usage.mjs`
- `README.md`
- `templates/adapters/skills/bug/SKILL.md`
- `.agents/skills/bug/SKILL.md`
- `.claude/skills/bug/SKILL.md`
- `.plan-build-qa/manifest.json`
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261118-5dd7-consumo-tokens-tempo/**`

## Arquivos Proibidos

- Constituicao, registros de uso de outras specs/bugs e configuracoes locais do Cursor.

## Mudancas Permitidas

- `--agent auto|claude|codex|cursor` em usage start/record e package close, validado antes de efeitos. Default auto preserva compatibilidade; start de bug guarda selecao e record a herda.
- Selecao cursor aceita tokens medidos via --tokens e, sem medida, registra unavailable/null; nao consulta coletores Claude/Codex. Selecao claude/codex filtra seu coletor; auto mantem comportamento anterior.
- Campo agent por segmento e agents derivados no dashboard/package, mantendo source manual para dados manuais e dados legados legiveis.
- Skill compartilhada cita Claude Code, Codex e Cursor, explica suporte real e selecao conforme executor. README/ajuda coerentes.

## Mudancas Proibidas

- Declarar coleta automatica nativa Cursor sem fonte validada de tokens.
- Estimar tokens por tamanho de transcript ou alterar preco por vigencia.
- Relaxar sensores/testes existentes.

## Criterios de Aceite

1. Cursor-only init instala skill com instrucoes de Cursor, --agent e fallback manual explicito.
2. Bug start --agent cursor e record sem --agent herdam cursor; com transcripts Codex presentes, sem --tokens continuam unavailable/null. Repetir start nao troca agente previamente definido.
3. Bug record --agent cursor --tokens e package close --agent cursor --tokens persistem source manual e agent cursor; dashboard bug/package/spec mostra totais e agentes corretos. Uso vinculado nao duplica totais.
4. --agent invalido falha sem gravar usage/evaluation; default auto continua passando os testes anteriores e selecao explicita claude/codex filtra fonte.
5. README e tres copias da skill explicam que coletores automaticos sao Claude/Codex e Cursor usa medida manual disponivel; ausencia de medida continua null, nunca zero inventado.
6. npm-run-test e pbq-analyze passam; custos historicos por vigencia permanecem cobertos.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | `npm run test` | Regressoes e integracao Cursor |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia |

## Testes Planejados

Integracao em tests/pbq-usage.mjs: adapter Cursor-only, origem manual, isolamento de fonte, agente herdado/idempotencia, filtros claude/codex, agente invalido e dashboard. Unitarios separados nao: comportamento exercitado por CLI/artefatos reais. E2E nao: dashboard estatico coberto pela integracao existente.

## Riscos

Cursor permanece manual sem fonte local de contagem validada. Auto agrega fontes locais Claude/Codex por janela; executor deve selecionar seu agente quando precisar isolamento. Intervalos ja atribuidos continuam exclusivos.

## Rollback

Reverter somente alteracoes do package 5. Novos campos aditivos preservam legibilidade dos registros anteriores.

## Observabilidade

Segmento registra agent e source; dashboard expoe agents. Documentacao distingue agente executor de metodo de medicao.

## Duvidas Abertas

Nenhuma. Esta revisao explicita o suporte manual Cursor; integracao automatica com fonte Cursor e evolucao futura dependente de formato validado.
