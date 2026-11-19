# Contract: Package 4

## Package

4

## Objetivo

Completar tracking por bug e Codex e aplicar custo medio por token segundo vigencia por data no dashboard, conforme pedido explicito de 2026-11-19.

## Arquivos Permitidos

- `bin/pbq.mjs`
- `tests/pbq-init-smoke.mjs`
- `tests/pbq-usage.mjs`
- `package.json`
- `README.md`
- `templates/adapters/skills/bug/SKILL.md`
- `.agents/skills/bug/SKILL.md`
- `.claude/skills/bug/SKILL.md`
- `.plan-build-qa/manifest.json`
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261118-5dd7-consumo-tokens-tempo/**`

## Arquivos Proibidos

- Constituicao e dados de uso de outras specs/bugs (somente leitura na execucao normal).

## Mudancas Permitidas

- CLI usage start/record --bug para investigacao; package close --bug vincula o segmento da correcao ao bug existente.
- Persistencia independente em bugs/<bug>/usage.json e agregacao derivada dos vinculos com specs; dashboard JSON/HTML com bugs medidos e nao medidos.
- Coletor Codex local isolavel por PBQ_CODEX_SESSIONS_DIR, com cwd, janela temporal, deltas de total_token_usage, deduplicacao e exclusao de intervalos ja atribuidos a specs/bugs.
- Array acessivel no inicio do script com effectiveFrom e usdPerToken, resolucao por timestamp, validacao de datas/precos/duplicatas e override de fixture via PBQ_TOKEN_PRICE_HISTORY. Datas sao UTC. Precos explicitos antigos preservados; custos pela tabela podem ser estimados/recalculados no dashboard com o historico vigente.
- Registros novos guardam eventos timestamp/tokens para precificar consumo que cruza vigencias; manuais/legados sem eventos usam endedAt explicitamente.
- Documentacao, instrucao na skill bug e testes de integracao.

## Mudancas Proibidas

- Inventar preco ou consumo ausente.
- Expor texto de prompts/transcripts no dashboard ou evidencias.
- Contar novamente consumo vinculado a bug nos totais gerais.
- Relaxar testes existentes ou reescrever custos explicitos gravados.

## Criterios de Aceite

1. Bug existente aceita start/record com manual ou coleta automatica, persiste totais incrementais; bug invalido/ausente e record sem inicio falham antes de escrever.
2. Package close --bug associa somente seu novo segmento ao bug; dashboard soma investigacao e correcoes por bug e preserva totais por package/spec sem duplicacao.
3. Fixture Codex cobre sessao, cwd, cumulativos convertidos em incrementos, eventos duplicados, tokens de cache sem dupla contagem, janela, subdiretorios e ausencia de fonte como null. Fixture Claude e testes existentes continuam passando.
4. DASHBOARD_TOKEN_PRICE_HISTORY e array de dictionaries no inicio do script, aceita duas vigencias e seleciona preco por evento, inclusivo na data UTC. Antes da primeira data, custo e desconhecido. Manual/legado usa endedAt, sem rateio inventado.
5. JSON/HTML do dashboard mostram bugs, consumo e custo; tabela historica se aplica ao gerar dashboard, overrides explicitos e custos legados ja gravados permanecem. Historico invalido falha com mensagem objetiva.
6. Sensores obrigatorios passam e README descreve comandos, unidade por token, exemplos de vigencias e limites de atribuicao por janela.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Suite existente e novos cenarios de consumo |

## Testes Planejados

Integracao: tests/pbq-usage.mjs executa CLI sobre fixtures temporarias de Codex/Claude, bugs, packages e historico; incluida em npm test. Unitarios separados dispensados: o parser e precificacao sao exercitados com resultados persistidos/JSON reais. E2E dispensado: HTML estatico validado na integracao.

## Riscos

Sessoes paralelas do mesmo repositorio sao atribuidas ao primeiro fechamento da janela. Consumo manual/legado sem timestamps nao pode ser dividido entre vigencias; usa fechamento. Total Codex inclui cache dentro do input; o detalhamento exclui cache do campo input para manter soma consistente.

## Rollback

Reverter somente alteracoes deste package. Campos novos sao aditivos, registros antigos permanecem legiveis. Preservar usage.json existentes.

## Observabilidade

CLI informa fonte e totais, dashboard expõe estimativa e custo incompleto. Sem registrar conteudo de transcripts.

## Duvidas Abertas

Nenhuma; datas de vigencia interpretadas em UTC e unidade USD por token documentadas.
