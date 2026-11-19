# Spec: Avaliacao de testes em specs e bugs

Spec ID: 261118-1bb3

## Objetivo

Garantir que toda spec e todo bug criados pelo PBQ avaliem explicitamente a criacao de testes unitarios, de integracao e e2e, com enfase em teste de regressao para bugs.

## Contexto

Os templates de spec e bug nao pedem avaliacao de testes automatizados; o planejamento fica restrito a sensores existentes. Bugs corrigidos sem teste de regressao podem voltar sem deteccao.

## Escopo

- Secao `Estrategia de Testes` nos templates de spec e bug (fonte e copia self-hosted).
- Secao `Testes Planejados` no template de contrato, para levar a avaliacao ao `/implement`.
- Passos obrigatorios nas skills `spec` e `bug` (template, `.claude`, `.agents`).
- Regra na constituicao de testes (gerador e copia self-hosted).
- Assercoes no smoke test e hashes do manifest.

## Fora de Escopo

- Validacao computacional da nova secao em `pbq analyze` ou `contract check` (specs, contratos e bugs existentes nao a possuem; exigiria regra so para registros novos e validacao contra netview/max).
- Migracao de specs/bugs existentes.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Templates, skills, constituicao e testes de instalacao | em andamento | pbq-analyze, npm-run-test |

## Riscos

- Ceremonia extra em specs pequenas; mitigado aceitando `nao` com justificativa por nivel.
- `/bug` nao pode implementar; a avaliacao e recomendacao para `/implement`.

## Sensores Esperados

`pbq-analyze` e `npm-run-test`.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Local/Suite |
| --- | --- | --- | --- |
| Unitario | nao | Mudanca e de templates/texto; nao ha logica nova | - |
| Integracao | sim | `pbq init` deve instalar templates/skills com as novas secoes | `tests/pbq-init-smoke.mjs` |
| E2E | nao | Coberto pelo smoke de instalacao | - |

## Criterios de Conclusao

- Templates de spec e bug possuem `Estrategia de Testes` cobrindo unitario, integracao e e2e.
- Bug exige teste de regressao que reproduza o erro ou justificativa explicita.
- Skills `spec` e `bug` tornam o preenchimento obrigatorio; copias identicas.
- Sensores obrigatorios passam.

## Enforcement

Enforcement: advisory
