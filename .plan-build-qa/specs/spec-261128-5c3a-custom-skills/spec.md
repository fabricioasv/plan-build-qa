# Spec: Skills custom do projeto

Spec ID: 261128-5c3a

## Objetivo

Permitir que um projeto crie skills proprias com sufixo `-custom`, com conteudo integral apenas no agente principal e referencias nos demais agentes selecionados, guiado pela skill `create-skill-pbq`.

Desde o Package 3, a skill se chama `pbq-create-skill` e as novas skills seguem `pbq-<nome>-custom`.

## Contexto

`pbq init/update` ja padroniza skills locais fora de `ADAPTER_SKILLS`: o primeiro agente de `--agents` guarda o conteudo e os demais recebem o wrapper exato `Execute a skill ... conforme ...`. Falta um caminho deterministico para criar uma skill nova nesse formato sem escrever wrappers a mao, e um namespace que nunca colida com skills futuras do PBQ (hoje uma skill local com nome igual a uma skill PBQ e sobrescrita pelo template gerenciado).

## Escopo

- Comando `pbq skill create <nome>-custom --description "<texto>" [--path <dir>] [--dry-run]`: valida nome kebab-case com sufixo `-custom`, rejeita skill ja existente em qualquer agente, le a ordem de agentes de `.plan-build-qa/manifest.json`, grava o `SKILL.md` no agente principal e as referencias nos demais.
- Comando `pbq skill sync [--path <dir>] [--dry-run]`: reaplica a padronizacao de skills locais (`planLocalSkillUpdate`) com os agentes do manifest, sem rodar o update completo. Usado apos editar a descricao da skill principal.
- Skill PBQ `create-skill-pbq` instalada por init/update, que coleta proposito e gatilhos, roda o CLI e escreve somente o corpo da skill principal.
- Garantia de namespace: nenhuma skill de `ADAPTER_SKILLS` termina em `-custom`.
- README, help do CLI e copias da skill neste repositorio.
- Invariante: `pbq init/update` podem ajustar uma skill `-custom` (frontmatter, referencias, troca de principal), mas nunca excluir seus arquivos, e a skill fica disponivel em todo agente selecionado (Package 2, pedido do usuario em 2026-11-28).
- Orientacao para skills custom que dependem de MCP proprio.

- Package 3: instalar skills distribuidas como `pbq-*` em todos os agentes. No update, remover adaptadores legados registrados e intactos. Preservar skills custom anteriores, adaptadores editados e arquivos locais sem registro.

## Fora de Escopo

- Exigir o sufixo `-custom` de skills locais existentes (ex.: `merge-maxcore` no MAX continua valida no update).
- Aviso do `pbq analyze` para skills locais sem sufixo.
- Skills globais do usuario e execucao de LLM pelo CLI.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Criar e sincronizar skills custom via CLI e skill create-skill-pbq | concluido | npm-run-test, pbq-analyze |
| 2 | Nunca excluir skills custom no update e orientar dependencia de MCP | concluido | npm-run-test, pbq-analyze |
| 3 | Prefixar skills distribuidas e novas skills custom com pbq- | concluido | npm-run-test, pbq-analyze |

## Riscos

Wrappers escritos a mao que divergem do formato exato viram skills opacas; por isso a skill delega a escrita das referencias ao CLI. Instalacoes sem `agents` no manifest nao tem principal definido e devem falhar com orientacao para `pbq update --agents`.

## Sensores Esperados

`npm-run-test` e `pbq-analyze`.

## Estrategia de Testes

| Nivel | Necessario | Justificativa | Casos/Cenarios | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | nao | A logica e exercida pela interface CLI sobre um repositorio temporario, como as demais funcionalidades de skills. | - | - |
| Integracao | sim | Criacao, validacao e sincronizacao gravam arquivos de varios agentes; o update nunca pode excluir skills custom. | create com codex,claude e com cursor principal; rejeicao sem sufixo, nome invalido, descricao ausente/multilinha, skill existente e manifest sem agentes; dry-run sem escrita; sync apos editar descricao; idempotencia; instalacao de `create-skill-pbq`; nenhuma skill PBQ termina em `-custom`; sequencia de trocas de agentes com `--force` sem perda de arquivos `-custom` e com a skill presente em cada agente selecionado; instalacao e migracao do prefixo pbq-, com preservacao de arquivos locais e custom legados. | tests/pbq-init-smoke.mjs |
| E2E | nao | Exige um agente interativo invocando a skill; o comportamento deterministico fica no CLI coberto pela integracao. | - | - |

Testes marcados como `sim` devem aparecer em `Testes Planejados` e `Criterios de Aceite` do contrato do package correspondente.

## Criterios de Conclusao

Packages 1 a 3 com Score 1 e sensores obrigatorios aprovados.

## Enforcement

Enforcement: advisory
