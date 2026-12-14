# Progress: spec-261213-4952-azure-html-equivalente

## Estado Atual

concluido

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | ok |
| 3. implement | ok |
| 4. test/qa | ok |
| 5. roadmap | ok |

## Decisoes

- 2026-12-13 (dono): corrigir no pbq a falsa divergencia de HTML do record, vista na esteira SGN do MAX; merge da branch para o main depois.

## Packages Concluidos

Package 1: Score 1 em `evaluations/package-1.md`.

## Sensores Executados

- Contract-check independente: aprovado (`contract check` exit 0, 2 sensores). Achados incorporados antes de implementar: digest exato ou canonico nos dois lados da baseline, `verified` canonico, espaco removido so antes de tag de bloco, testes que discriminam digest exato x canonico, caso negativo de `title` e patch byte a byte.
- Antes da mudanca: o bloco novo de `tests/pbq-mcp.mjs` reprovou com o codigo anterior (conflito falso em `description` e `acceptanceCriteria`).
- Acceptance-check independente: `package close` exit 0, Score 1 (`npm-run-test` e `pbq-analyze` passaram; analyze 0 violacoes, 38 warnings antigos). Nao bloqueantes aplicados depois: regex sem `\s` (nbsp literal preservado) e caso inline isolado; novo `package close` com Score 1.