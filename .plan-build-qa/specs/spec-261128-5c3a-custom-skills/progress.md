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
Package 2: Score 1 em `evaluations/package-2.md`.
Package 3: Score 1 em `evaluations/package-3.md`.

## Package Atual

Nenhum. O Package 3 concluiu a adocao do prefixo `pbq-`.

## Decisoes Tecnicas

- Sufixo `-custom` reserva um namespace que o PBQ nunca usa; e exigido apenas na criacao, nao no update (preserva skills locais como `merge-maxcore`).
- Wrappers de referencia sao gravados pelo CLI, nao pelo agente, para manter o formato exato reconhecido por `localSkillReference`.
- Package 3 adotou `pbq-create-skill` e `pbq-<nome>-custom`. O CLI tambem aceita `<nome>-custom` na criacao e acrescenta o prefixo. O update conserva skills custom ja existentes em seus caminhos.
- Azure Boards nao configurado neste repositorio: `pbq azure-links pending` nao se aplica.

## Sensores Executados

- 2026-12-12 Package 3 contract-check independente com exit 0 e acceptance-check independente com Score 1. `npm-run-test` e `pbq-analyze` passaram.

- 2026-11-28 Package 2 acceptance-check independente via `pbq package close`: `npm-run-test` e `pbq-analyze` exit 0, Score 1, 0 violacoes.
- 2026-11-28 Package 2: mutacao (fallback `-custom` desligado) fez o teste falhar ao procurar `.cursor/commands/sgn-custom.md`; revertida.

- 2026-11-28 contract-check independente: `node ./bin/pbq.mjs contract check . --spec spec-261128-5c3a-custom-skills --package 1` exit 0 (2 sensores). Sugestoes aplicadas: caso cursor,codex explicito e descricao com `:` e `#` nos criterios.
- Mutacao manual (regex de sufixo relaxada) fez `tests/pbq-init-smoke.mjs` falhar em "missing -custom suffix"; revertida.
- 2026-11-28 acceptance-check independente via `pbq package close`: `npm-run-test` e `pbq-analyze` exit 0, Score 1, 0 violacoes e 38 avisos de specs antigas.
- Achado do acceptance-check (descricoes `true`/`null`/numeros sem aspas) corrigido em `yamlScalar` com caso de teste; `npm run test` e `pbq analyze .` reexecutados com exit 0.

## Falhas Anteriores

- Package 2, contract-check 1: FAIL. O criterio 2 exigia remapear recursos para o principal Cursor, sem autorizacao no contrato. Contrato emendado; contract-check 2: PASS.
- Package 2, primeira implementacao: removia o prefixo `<skill>/` de recursos vindos do Cursor e quebrou o teste existente `local-demo`, que usa a convencao de recursos sob `<skill>/` em qualquer layout. Corrigido para manter caminhos relativos e prefixar apenas recursos soltos quando o principal e Cursor; contrato alinhado.

## Riscos Acumulados

- Apos troca de principal, recursos copiados ao principal anterior permanecem como copias antigas (consequencia de nunca excluir).
- Edicao no corpo Cursor feita com selecao so `cursor` nao e levada quando outro agente volta a ser o primeiro.

## Pendencias

- `pbq update . --agents codex,claude` neste repositorio traz drift alheio a esta spec (templates/scripts do harness e manifest); revertido aqui e deixado para decisao separada.

## Contexto Para Retomada

Branch `MAX/feature/261128-custom-skills`. Implementacao em `bin/pbq.mjs` reutiliza `planLocalSkillUpdate`.
