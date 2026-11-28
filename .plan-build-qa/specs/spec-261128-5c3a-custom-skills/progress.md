# Progress: spec-261128-5c3a-custom-skills

## Estado Atual

concluido

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | ok |
| 3. implement | ok |
| 4. test/qa | ok |
| 5. roadmap | ok |

## Packages Concluidos

Package 1: Score 1 em `evaluations/package-1.md`.

## Package Atual

Nenhum.

## Decisoes Tecnicas

- Sufixo `-custom` reserva um namespace que o PBQ nunca usa; e exigido apenas na criacao, nao no update (preserva skills locais como `merge-maxcore`).
- Wrappers de referencia sao gravados pelo CLI, nao pelo agente, para manter o formato exato reconhecido por `localSkillReference`.
- Nome `create-skill-pbq` mantido como pedido pelo usuario; o sufixo `-pbq` o diferencia do `skill-creator` generico.
- Azure Boards nao configurado neste repositorio: `pbq azure-links pending` nao se aplica.

## Sensores Executados

- 2026-11-28 contract-check independente: `node ./bin/pbq.mjs contract check . --spec spec-261128-5c3a-custom-skills --package 1` exit 0 (2 sensores). Sugestoes aplicadas: caso cursor,codex explicito e descricao com `:` e `#` nos criterios.
- Mutacao manual (regex de sufixo relaxada) fez `tests/pbq-init-smoke.mjs` falhar em "missing -custom suffix"; revertida.
- 2026-11-28 acceptance-check independente via `pbq package close`: `npm-run-test` e `pbq-analyze` exit 0, Score 1, 0 violacoes e 38 avisos de specs antigas.
- Achado do acceptance-check (descricoes `true`/`null`/numeros sem aspas) corrigido em `yamlScalar` com caso de teste; `npm run test` e `pbq analyze .` reexecutados com exit 0.

## Falhas Anteriores

## Riscos Acumulados

## Pendencias

- `pbq update . --agents codex,claude` neste repositorio traz drift alheio a esta spec (templates/scripts do harness e manifest); revertido aqui e deixado para decisao separada.

## Contexto Para Retomada

Branch `MAX/feature/261128-custom-skills`. Implementacao em `bin/pbq.mjs` reutiliza `planLocalSkillUpdate`.
