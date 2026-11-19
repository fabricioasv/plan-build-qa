# Contract: Package 3

## Package

3

## Objetivo

Corrigir dupla contagem: cada `package close` mede apenas o incremento desde o ultimo fechamento do proprio package, excluindo intervalos ja atribuidos a qualquer package de qualquer spec, e registra cada medicao como segmento com seu proprio preco.

## Arquivos Permitidos

- `bin/pbq.mjs` (funcoes de consumo, contract check e visao de consumo do dashboard)
- `tests/pbq-init-smoke.mjs`
- `README.md` (secao de consumo)
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261118-5dd7-consumo-tokens-tempo/**`

## Arquivos Proibidos

- Templates, skills e constituicao.
- `usage.json` de outras specs (somente leitura).

## Mudancas Permitidas

- `segments` por package em `usage.json`: `startedAt`, `endedAt`, `wallMs`, `activeMs`, `tokens`, `source`, `pricePerMillionUsd`, `costUsd`, `score`; campos do package derivados dos segmentos.
- Registros antigos sem `segments` tratados como um segmento `[startedAt, endedAt]`.
- Janela do novo segmento: fim do ultimo segmento do package (ou inicio resolvido) ate agora, menos intervalos ja atribuidos em qualquer `usage.json` do repositorio.
- `--tokens`/`--active-minutes` passam a valer para o segmento da execucao.
- `contract check --contract specs/<spec>/contracts/package-N.md` tambem grava o inicio do package.
- Dashboard estima custo por segmento sem preco gravado.

## Mudancas Proibidas

- Reprecificar segmento com preco ja gravado.
- Gravar tokens `0` quando o segmento nao tiver fonte.

## Criterios de Aceite

1. Fechar P1, fechar P2 e refechar P1 sem novas entradas nao altera tokens nem custo de P1 nem dos totais.
2. Uma entrada nova apos o fechamento de P2 e refechamento de P1 soma exatamente essa entrada a P1.
3. Uma segunda spec cujo inicio e anterior aos segmentos da primeira nao conta entradas dentro desses segmentos.
4. Cada segmento grava seu preco; mudar o preco num refechamento nao altera o custo de segmentos anteriores.
5. `contract check --contract <caminho do package>` grava `startedAt`.
6. Criterios dos Packages 1 e 2 continuam cobertos; `npm run test` e `pbq analyze .` passam.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Atribuicao exclusiva com fixture |

## Testes Planejados

Integracao em `tests/pbq-init-smoke.mjs`: refechamento sem novas entradas, refechamento com entrada nova, spec concorrente com inicio anterior, preco por segmento e `--contract` gravando inicio.

## Riscos

Entradas de sessoes paralelas ainda sao atribuidas ao primeiro package que fechar a janela.

## Rollback

Reverter as alteracoes deste package em `bin/pbq.mjs`, `tests/pbq-init-smoke.mjs` e `README.md`; `usage.json` antigos continuam legiveis.

## Observabilidade

`package close` imprime o incremento do segmento e o total do package.

## Duvidas Abertas

Nenhuma.
