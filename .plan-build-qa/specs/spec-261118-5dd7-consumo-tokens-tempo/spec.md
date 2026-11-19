# Spec: Consumo de tokens e tempo por package, spec e bug

Spec ID: 261118-5dd7

## Objetivo

Registrar tokens consumidos, tempo gasto e custo estimado por package, spec e bug no dashboard, com coleta automatica Claude Code/Codex, registro manual medido Cursor e tabela de preco medio por token com vigencia por data.

## Contexto

O PBQ nao mede quanto custa executar uma spec com agentes de IA. O Claude Code grava transcripts locais (`~/.claude/projects/<dir>/**/*.jsonl`) com `usage`, `timestamp` e `cwd` por mensagem, o que permite medir o consumo na janela de cada package.

## Escopo

- `specs/<spec>/usage.json` com registro por package e totais da spec.
- Inicio da janela no primeiro `pbq contract check` bem-sucedido do package; fim no ultimo `pbq package close`.
- Coleta automatica de tokens pelos transcripts do Claude Code e Codex (incluindo subagentes com cwd conhecido), deduplicada por mensagem/contador cumulativo.
- Override manual (`--tokens`, `--active-minutes`) para agentes sem transcript legivel.
- Array de dictionaries com effectiveFrom e usdPerToken no inicio do gerador do dashboard; custo por evento conforme vigencia UTC. Overrides por flag/env e custos explicitos gravados preservados.
- Exibicao de tokens, tempo e custo por spec, package e bug no dashboard. Bugs registram investigacao independente e vinculam segmentos de correcao por --bug.

## Fora de Escopo

- Coleta automatica para Cursor (override manual permanece disponivel).
- Preco diferenciado por tipo de token (input/output/cache).
- Reescrever custos explicitos ja gravados quando a tabela muda (estimativas pela tabela sao recalculadas no dashboard).

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Registro de uso por package em usage.json via contract check e package close | concluido | pbq-analyze, npm-run-test |
| 2 | Exibicao no dashboard e variavel de preco | concluido | pbq-analyze, npm-run-test |
| 3 | Correcao: atribuicao exclusiva e incremental por segmento (sem dupla contagem em refechamento) | concluido | pbq-analyze, npm-run-test |
| 4 | Tracking por bug, coleta Codex e tabela de preco por vigencia | concluido | pbq-analyze, npm-run-test |
| 5 | Cursor explicito, origem e selecao de agente no tracking | concluido | pbq-analyze, npm-run-test |

## Riscos

- Sessoes simultaneas no mesmo repositorio entram na contagem da janela.
- Preco medio unico aplicado a todos os tokens distorce o custo, porque leitura de cache custa muito menos que input/output; o detalhamento por tipo fica registrado.
- Tempo de parede inclui pausas; por isso o tempo ativo e calculado ignorando lacunas acima de 5 minutos.

## Sensores Esperados

`pbq-analyze` e `npm-run-test`.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | Repositorio nao tem suite unitaria; o parser e exercitado pela suite de integracao com fixture | - | - |
| Integracao | sim | Coleta depende de arquivos, CLI e janela de tempo | mensagem duplicada, entrada fora da janela, outro cwd, linha malformada, subagente, diretorio ausente (`unavailable`, nunca 0), override manual, preco gravado sobrevive a mudanca do preco atual, totais da spec, dashboard JSON/HTML | `tests/pbq-init-smoke.mjs` com transcript fixture via `PBQ_CLAUDE_PROJECTS_DIR` |
| E2E | nao | Dashboard e coberto pelo snapshot JSON/HTML na suite de integracao | - | - |

## Criterios de Conclusao

- `pbq package close` grava tokens, tempo e custo do package em `usage.json` e recalcula os totais da spec.
- O dashboard exibe tokens, tempo e custo por spec, package e bug, incluindo investigacao e correcoes vinculadas.
- Custos explicitos ficam fixos. Estimativas usam a tabela historica por timestamp do evento; manual/legado sem eventos usa endedAt. Alterar a tabela nao reescreve usage.json.
- Sensores obrigatorios passam.

## Enforcement

Enforcement: advisory

## Complemento aprovado em 2026-11-19

- Consumo por bug: investigacao independente via `pbq usage start/record --bug` e correcao vinculada via `package close --bug`; dashboard JSON/HTML mostra totais por bug sem duplicar os totais das specs.
- Coleta local Codex: sessions e archived_sessions, eventos token_count cumulativos convertidos em deltas, cwd herdado de session_meta/turn_context; sem ler conteudo de prompts nas evidencias.
- Array de dictionaries `DASHBOARD_TOKEN_PRICE_HISTORY` no inicio de bin/pbq.mjs: effectiveFrom (YYYY-MM-DD, UTC), usdPerToken. Vigencia inclusiva ate a proxima entrada; sem preco anterior, custo desconhecido. Preco por evento, fallback de registros legados na data endedAt. Overrides explicitos e precos historicos ja gravados preservados.
- Testes de integracao adicionais: bugs independentes e vinculados, Codex com cumulativos/duplicados/outro cwd/fora da janela, duas vigencias e fronteira UTC, legado, preco ausente/invalido e overrides.

## Revisao Cursor - Package 5

Cursor e executor suportado das skills e do registro manual de consumo. Selecao --agent separa o executor da fonte de medicao, evita coletar transcripts de outro agente e preserva agent no segmento/agents no dashboard. Coleta automatica Cursor continua fora de escopo enquanto nao houver formato de contagem validado; nao inferir tokens de texto. Testes de integracao Cursor-only, isolamento, heranca, origem e fallback em tests/pbq-usage.mjs.
