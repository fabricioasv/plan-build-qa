# Contract: Package 3

Estado: concluido

## Package

3

## Objetivo

Distinguir skills do PBQ e novas skills custom pelo prefixo `pbq-`.

## Arquivos Permitidos

- CLI, templates e copias instaladas de skills, manifest, documentacao de uso e testes de integracao.
- Spec, progresso, evaluation e linha do roadmap deste trabalho.

## Mudancas Permitidas

- Renomear as skills distribuidas e atualizar suas referencias.
- Normalizar a criacao de skills custom para `pbq-<nome>-custom`.
- Retirar adaptadores legados registrados e intactos quando o update integra agentes.

## Criterios de Aceite

1. Init e update instalam os nomes com prefixo em Claude Code, Codex e Cursor, com referencias ao agente principal.
2. Update remove adaptadores legados registrados e intactos, preservando arquivos editados, skills locais e custom legadas.
3. Create usa `pbq-<nome>-custom` no caminho, nome interno e referencias, inclusive quando recebe `<nome>-custom`.

## Testes Planejados

Integracao na suite `tests/pbq-init-smoke.mjs` para os tres criterios.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Integracao da CLI |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Rollback

Reverter as alteracoes do package. Em repositorios consumidores, restaurar os adaptadores legados pelo controle de versao ou pela versao anterior do PBQ.
