# Contract: Package 1

Estado: concluido

## Package

1

## Objetivo

Criar e sincronizar skills `-custom` pelo CLI (`pbq skill create` e `pbq skill sync`) e distribuir a skill `create-skill-pbq`.

## Arquivos Permitidos

- `bin/pbq.mjs`
- `templates/adapters/skills/create-skill-pbq/SKILL.md`
- `.agents/skills/create-skill-pbq/SKILL.md` e `.claude/skills/create-skill-pbq/SKILL.md` (gerados por `pbq update . --agents codex,claude`)
- `.plan-build-qa/manifest.json` (atualizado pelo mesmo update)
- `README.md`
- `tests/pbq-init-smoke.mjs`
- Artefatos desta spec e sua linha em `.plan-build-qa/roadmap.md`

## Arquivos Proibidos

Templates e copias das demais skills PBQ, `bin/azure-links.mjs`, `bin/azure-mcp.mjs`, constitution.

## Mudancas Permitidas

- Novo comando `skill` com subcomandos `create` e `sync`, e seu help.
- Inclusao de `create-skill-pbq` em `ADAPTER_SKILLS`.
- Reuso de `planLocalSkillUpdate`, `localSkillPath`, `skillReferenceContent`, `cursorCommandContent` e `updateManagedFile`.

## Mudancas Proibidas

Alterar as regras de prioridade de `planLocalSkillUpdate` para skills existentes, exigir sufixo no update, mudar o formato do wrapper de referencia.

## Criterios de Aceite

1. `pbq skill create report-custom --description "..."` num repo com agentes `codex,claude` grava o conteudo integral em `.agents/skills/report-custom/SKILL.md` (frontmatter `name` e `description`) e em `.claude/skills/report-custom/SKILL.md` o wrapper exato reconhecido por `localSkillReference`. Com agentes `cursor,codex`, grava `.cursor/commands/report-custom.md` integral e em `.agents/skills/report-custom/SKILL.md` a referencia para ele. Uma descricao com `:` e `#` gera frontmatter YAML valido (valor citado) e preservado literalmente.
2. O comando falha com exit != 0 e sem escrever arquivos para: nome sem sufixo `-custom`, nome fora de kebab-case minusculo, descricao ausente ou multilinha, skill ja existente em qualquer agente, manifest sem `agents`.
3. `--dry-run` informa os caminhos sem gravar.
4. Apos editar a `description` da skill principal, `pbq skill sync` atualiza o frontmatter das referencias; uma segunda execucao nao altera arquivos.
5. `pbq init/update` instalam `create-skill-pbq` nos agentes selecionados e nenhuma entrada de `ADAPTER_SKILLS` termina em `-custom`.
6. Os casos acima estao em `tests/pbq-init-smoke.mjs` e `npm run test` passa; `pbq analyze .` termina sem violacoes.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Suite de integracao com os casos do package |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Testes Planejados

Integracao em `tests/pbq-init-smoke.mjs`: create com codex,claude e com cursor,codex; descricao com `:` e `#`; rejeicoes (sem sufixo, nome invalido, descricao ausente/multilinha, skill existente, manifest sem agentes) sem escrita; dry-run; sync apos editar descricao e idempotencia; instalacao de `create-skill-pbq`; guarda de namespace `-custom` em `ADAPTER_SKILLS`.

## Riscos

Descricoes com caracteres especiais de YAML; o CLI deve citar o valor quando necessario.

## Rollback

Reverter o commit do package. Skills `-custom` ja criadas em projetos consumidores continuam funcionando como skills locais comuns no `pbq update`.

## Observabilidade

O CLI imprime os caminhos criados/atualizados e qual agente e o principal.

## Duvidas Abertas

Nenhuma.
