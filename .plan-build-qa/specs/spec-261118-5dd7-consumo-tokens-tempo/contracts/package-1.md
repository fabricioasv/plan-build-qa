# Contract: Package 1

## Package

1

## Objetivo

Registrar tokens, tempo e custo de cada package em `specs/<spec>/usage.json` durante `pbq contract check` e `pbq package close`, totalizando a spec a cada fechamento.

## Arquivos Permitidos

- `bin/pbq.mjs` (contract check, package close, help e novas funcoes de uso/transcript)
- `tests/pbq-init-smoke.mjs`
- `README.md` (secao de comandos)
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261118-5dd7-consumo-tokens-tempo/**`

## Arquivos Proibidos

- Templates, skills e constituicao (alterados pela spec-261118-1bb3, ainda aberta).
- Codigo de renderizacao do dashboard (Package 2).

## Mudancas Permitidas

- `pbq contract check --spec --package` com contrato valido grava `startedAt` do package em `usage.json` se ausente.
- `pbq package close` coleta tokens dos transcripts do Claude Code na janela do package e grava `startedAt`, `endedAt`, `wallMs`, `activeMs`, tokens (`input`, `output`, `cacheCreation`, `cacheRead`, `total`), `source`, `pricePerMillionUsd`, `costUsd`, `attempts`, `score`.
- Flags `--tokens`, `--active-minutes` e `--token-price` em `package close`; env `PBQ_TOKEN_PRICE_USD_PER_MILLION` e `PBQ_CLAUDE_PROJECTS_DIR`.
- Constante `DASHBOARD_TOKEN_PRICE_USD_PER_MILLION` (default `null`).
- Totais da spec recalculados a cada fechamento; `final: true` quando todos os packages declarados em `spec.md` tem Score 1.

## Mudancas Proibidas

- Gravar tokens `0` quando nao houver fonte: usar `null` e `source: "unavailable"`.
- Ler transcripts no `dashboard` ou no `analyze`; `analyze` continua somente leitura.
- Recalcular custo de package com preco ja gravado.

## Criterios de Aceite

1. `contract check` valido cria `usage.json` com `startedAt` do package; segunda execucao nao sobrescreve.
2. `package close` com fixture soma `usage` de mensagens na janela, deduplicando por `message.id`/`requestId`, inclui subagentes, ignora entradas fora da janela ou de outro `cwd` e tolera linha malformada.
3. Sem diretorio de transcripts, o registro tem `tokens: null` e `source: "unavailable"`.
4. `--tokens N` grava `source: "manual"` e `tokens.total = N`.
5. Com preco informado, `costUsd = total / 1e6 * preco` e `pricePerMillionUsd` gravado; fechamento de outro package com preco diferente nao altera o custo do primeiro.
6. `totals` da spec somam tokens, tempos e custos dos packages; `final` vira `true` apos o ultimo package declarado fechar com Score 1.
7. `npm run test` e `pbq analyze .` passam.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Registro de uso com fixture |

## Testes Planejados

Integracao em `tests/pbq-init-smoke.mjs` com transcript fixture (`PBQ_CLAUDE_PROJECTS_DIR`): duplicata, fora da janela, outro `cwd`, linha malformada, subagente, diretorio ausente, override manual, preco gravado e totais.

## Riscos

Sessoes simultaneas no mesmo repositorio sao contadas; documentado na spec.

## Rollback

Reverter as alteracoes deste package em `bin/pbq.mjs`, `tests/pbq-init-smoke.mjs` e `README.md`; `usage.json` e arquivo novo e pode ser removido.

## Observabilidade

`package close` imprime tokens, tempo ativo e custo do package e o total da spec.

## Duvidas Abertas

Nenhuma.
