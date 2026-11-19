# Progress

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

Package 1: Score 1 em `evaluations/package-1.md`, verificado de forma independente em 2026-10-02.
Package 2: Score 1 em `evaluations/package-2.md`, verificado de forma independente apos correcao da assercao.
Package 3: Score 1 em `evaluations/package-3.md`, verificado de forma independente em 2026-10-02.

## Package Atual

Nenhum.

## Decisoes Tecnicas

- Arquivar somente bugs selecionados pelo usuario; bugs ativos permanecem fora do fluxo.
- O fallback de configuracao e informativo; sucesso depende de uma ferramenta MCP real na sessao.
- O preflight identifica ferramenta de leitura/escrita sem escrita de teste; a escrita real continua condicionada a confirmacao individual.
- Exemplos de MCP usam o servidor local oficial do Azure DevOps e formatos proprios de Claude Code e Codex.
- Correcao do Package 2: organizacao inicia o servidor, enquanto projeto padrao e indicado por `ado_mcp_project`; cada chamada de work item deve usar o projeto validado.
- Correcao do Package 3: retirar instrucoes de setup da skill; `OVERVIEW.md` e sua fonte template orientam configuracao por agente.

## Sensores Executados

`node ./bin/pbq.mjs contract check . --spec spec-261002-a4c2-backlog-sync-mcp-diagnostico --package 1` em 2026-10-02: exit 0, verificador independente; 2 sensores globais reconhecidos.
`node ./bin/pbq.mjs package close . --spec spec-261002-a4c2-backlog-sync-mcp-diagnostico --package 1` em 2026-10-02: exit 0, `npm-run-test` e `pbq-analyze` passaram; evidence em `evaluations/package-1.md` (Score 1).
`node ./bin/pbq.mjs contract check . --spec spec-261002-a4c2-backlog-sync-mcp-diagnostico --package 2` em 2026-10-02: exit 0, verificador independente; 2 sensores globais reconhecidos.
`node ./bin/pbq.mjs package close . --spec spec-261002-a4c2-backlog-sync-mcp-diagnostico --package 2` em 2026-10-02: segunda execucao exit 0, `npm-run-test` e `pbq-analyze` passaram; `evaluations/package-2.md` Score 1.
`node ./bin/pbq.mjs contract check . --spec spec-261002-a4c2-backlog-sync-mcp-diagnostico --package 3` em 2026-10-02: exit 0, verificador independente; criterio contextual alinhado apos revisao da spec.
`node ./bin/pbq.mjs package close . --spec spec-261002-a4c2-backlog-sync-mcp-diagnostico --package 3` em 2026-10-02: exit 0, `npm-run-test` e `pbq-analyze` passaram; `evaluations/package-3.md` Score 1.

## Falhas Anteriores

Package 2, primeira tentativa de `package close` em 2026-10-02: Score 0, `npm-run-test` exit 1 porque uma assercao nova diferenciava `never`/`Never`; `pbq-analyze` passou. A assercao foi corrigida com flag `/i` e o gate sera repetido.

## Riscos Acumulados

Configuracoes de clientes MCP podem variar por versao.

## Pendencias

Nenhuma para esta spec.

## Contexto Para Retomada

Packages 1 a 3 fechados. A skill so valida disponibilidade do MCP e aponta para OVERVIEW quando indisponivel; configuracao por agente fica no guia.
