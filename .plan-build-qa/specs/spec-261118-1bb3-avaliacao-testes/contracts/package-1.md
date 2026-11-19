# Contract: Package 1

## Package

1

## Objetivo

Fazer specs e bugs avaliarem testes unitarios, de integracao e e2e na criacao, exigindo teste de regressao (ou justificativa) para bugs.

## Arquivos Permitidos

- `templates/harness/templates/spec.md`
- `templates/harness/templates/bug.md`
- `templates/harness/templates/contract.md`
- `.plan-build-qa/harness/templates/spec.md`
- `.plan-build-qa/harness/templates/bug.md`
- `.plan-build-qa/harness/templates/contract.md`
- `templates/adapters/skills/spec/SKILL.md`
- `templates/adapters/skills/bug/SKILL.md`
- `.claude/skills/spec/SKILL.md`
- `.claude/skills/bug/SKILL.md`
- `.agents/skills/spec/SKILL.md`
- `.agents/skills/bug/SKILL.md`
- `bin/pbq.mjs` (somente `constitutionTesting`)
- `.plan-build-qa/constitution/testing.md`
- `tests/pbq-init-smoke.mjs`
- `.plan-build-qa/manifest.json`
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261118-1bb3-avaliacao-testes/**`

## Arquivos Proibidos

- Specs, contratos e bugs existentes.
- Logica de `analyze`, `contract check` e `package close`.

## Mudancas Permitidas

- Adicionar secao `Estrategia de Testes` (unitario, integracao, e2e; necessario, justificativa, local) aos templates de spec e bug.
- Adicionar secao `Testes Planejados` ao template de contrato.
- Adicionar passos REQUIRED nas skills `spec` e `bug`.
- Adicionar regra a constituicao de testes.
- Adicionar assercoes ao smoke test; atualizar hashes do manifest dos arquivos alterados.

## Mudancas Proibidas

- Tornar a nova secao obrigatoria em validacao computacional.
- Permitir que `/bug` escreva testes ou codigo.

## Criterios de Aceite

1. `spec.md` e `bug.md` (fonte e self-hosted) contem `## Estrategia de Testes` citando Unitario, Integracao e E2E.
2. `bug.md` exige teste de regressao que falhe antes da correcao, ou justificativa explicita, como recomendacao para `/implement`.
3. `contract.md` contem `## Testes Planejados`.
4. As tres copias de cada skill (`spec`, `bug`) sao identicas e exigem o preenchimento da secao.
5. Constituicao de testes (gerada e self-hosted) contem a regra.
6. `tests/pbq-init-smoke.mjs` verifica 1-4 e `npm run test` passa; `pbq analyze .` passa.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Instalacao de templates e skills |

## Testes Planejados

Integracao: assercoes em `tests/pbq-init-smoke.mjs` para as novas secoes e passos. Unitario e e2e nao aplicaveis (ver spec).

## Riscos

Consumidores com constituicao customizada nao recebem a regra via `pbq update`; templates e skills continuam levando a exigencia.

## Rollback

Reverter os arquivos permitidos deste package.

## Observabilidade

Novas specs e bugs exibem a secao `Estrategia de Testes` preenchida.

## Duvidas Abertas

Nenhuma.
