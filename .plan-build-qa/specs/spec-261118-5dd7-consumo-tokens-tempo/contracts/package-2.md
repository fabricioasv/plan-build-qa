# Contract: Package 2

## Package

2

## Objetivo

Exibir tokens, tempo ativo e custo por spec e por package no dashboard (texto, JSON e HTML), lendo `usage.json` e usando `DASHBOARD_TOKEN_PRICE_USD_PER_MILLION` apenas para estimar packages sem preco gravado.

## Arquivos Permitidos

- `bin/pbq.mjs` (coleta do dashboard, renderizacao texto/HTML)
- `tests/pbq-init-smoke.mjs`
- `README.md` (secao do dashboard)
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261118-5dd7-consumo-tokens-tempo/**`

## Arquivos Proibidos

- Templates, skills e constituicao.
- Logica de coleta de transcripts (Package 1), exceto reuso de funcoes.

## Mudancas Permitidas

- Campo `usage` em cada spec do dashboard (totais, packages e preco atual), com custo estimado marcado quando faltar preco gravado.
- Coluna/indicador de consumo na linha da spec e detalhamento por package no HTML.
- Metrica agregada de tokens/custo no topo do dashboard.

## Mudancas Proibidas

- Ler transcripts no dashboard.
- Alterar custo gravado em `usage.json`.
- Exibir `0` para spec sem `usage.json`; usar `-`.

## Criterios de Aceite

1. `pbq dashboard --json` inclui `usage` por spec com `tokens`, `activeMs`, `costUsd`, `costEstimated` e lista de packages.
2. Package com `pricePerMillionUsd` gravado usa o custo gravado; package com tokens e sem preco usa o preco atual e marca `costEstimated: true`; sem preco atual, custo `null`.
3. O HTML mostra tokens, tempo ativo e custo por spec e por package; spec sem `usage.json` mostra `-`.
4. `npm run test` e `pbq analyze .` passam.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Snapshot JSON/HTML do dashboard |

## Testes Planejados

Integracao em `tests/pbq-init-smoke.mjs`: snapshot JSON e HTML do dashboard com `usage.json` fixture (custo gravado, custo estimado via env de preco, spec sem uso).

## Riscos

HTML do dashboard e uma string grande; mudancas devem ser pontuais para nao quebrar o fluxo existente.

## Rollback

Reverter as alteracoes deste package em `bin/pbq.mjs`, `tests/pbq-init-smoke.mjs` e `README.md`.

## Observabilidade

Dashboard exibe consumo por spec e por package.

## Duvidas Abertas

Nenhuma.
