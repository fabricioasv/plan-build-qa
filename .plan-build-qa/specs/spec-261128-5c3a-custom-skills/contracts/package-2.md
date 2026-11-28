# Contract: Package 2

Estado: concluido

## Package

2

## Objetivo

Garantir que `pbq init/update` nunca excluam arquivos de skills `-custom` e que a skill continue disponivel para os agentes selecionados; orientar skills custom que dependem de MCP e onde guardar recursos auxiliares.

## Arquivos Permitidos

- `bin/pbq.mjs` (somente `planLocalSkillUpdate` e funcoes auxiliares de skills locais)
- `templates/adapters/skills/create-skill-pbq/SKILL.md` e `.agents/skills/create-skill-pbq/SKILL.md` (copia identica)
- `.plan-build-qa/manifest.json` (hash da copia acima)
- `README.md` (secao `Skills Custom`)
- `tests/pbq-init-smoke.mjs`
- Artefatos desta spec e sua linha em `.plan-build-qa/roadmap.md`

## Arquivos Proibidos

`bin/azure-mcp.mjs`, `bin/azure-links.mjs`, templates e copias das demais skills PBQ, constitution.

## Mudancas Permitidas

- Em `planLocalSkillUpdate`: quando nenhum agente selecionado tem copia de uma skill `-custom`, usar a copia de um agente nao selecionado (na ordem padrao de agentes) como fonte e gravar o principal e as referencias nos selecionados. As copias dos agentes nao selecionados ficam intactas. Skills locais sem o sufixo mantem o comportamento atual (nao sao propagadas a partir de agentes nao selecionados, como afirma o teste `only-unselected`).
- Recursos auxiliares mantem o caminho relativo (convencao existente: recursos sob `<skill>/` funcionam em qualquer layout, como no teste `local-demo`). Quando o principal e Cursor, recursos fora de `<skill>/` passam a ser gravados sob `.cursor/commands/<skill>/` (prefixo `<skill>/`) em vez de abortar com `recursos Cursor devem estar sob <skill>/`, que nenhum teste existente afirma. Nenhum prefixo e removido.
- Orientacao de MCP na skill `create-skill-pbq` e no README.

## Mudancas Proibidas

Remover arquivos de skills locais, alterar a regra "primeiro agente e autoritativo" quando ha copia selecionada, mudar o formato do wrapper, tocar na gestao da entrada `pbq-azure-devops`.

## Criterios de Aceite

1. Um repo com `sgn-custom` criada em `codex,claude`, com corpo editado e recurso `scripts/x.sh`, passa por `pbq update --force` com as selecoes `claude,codex` -> `claude` -> `cursor` -> `codex,claude,cursor` -> `codex,claude`. Apos cada update: nenhum arquivo `-custom` existente antes some; todo agente selecionado tem a skill no seu caminho; o principal tem o corpo editado; os demais selecionados tem o wrapper reconhecido por `localSkillReference`.
2. Na selecao `cursor`, `.cursor/commands/sgn-custom.md` passa a conter o corpo editado e `.cursor/commands/sgn-custom/scripts/x.sh` o recurso; as copias de `.agents` e `.claude` permanecem com o conteudo anterior.
3. A recusa `recursos Cursor devem estar sob <skill>/` deixa de existir (nao ha assercao sobre ela). Os testes existentes de prioridade (`merge-maxcore`) e de skills custom continuam passando sem alteracao de suas assercoes.
4. `create-skill-pbq` instrui: declarar no corpo da skill os MCPs de que ela depende, registrar o servidor na configuracao de cada agente selecionado (`.mcp.json`, `.codex/config.toml`, `.cursor/mcp.json`) fora da entrada/bloco `pbq-azure-devops`, e informar que o PBQ preserva outros servidores no update. O README documenta que skills `-custom` podem ser ajustadas, mas nunca excluidas pelo update.
5. `npm run test` passa e `pbq analyze .` termina sem violacoes.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Suite de integracao com a sequencia de trocas de agentes |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Testes Planejados

Integracao em `tests/pbq-init-smoke.mjs`: sequencia de selecoes do criterio 1 com `--force`, snapshot dos arquivos `-custom` antes de cada update, verificacao de presenca por agente selecionado, conteudo do principal, wrapper nos demais e recurso copiado para o principal Cursor (criterio 2). Cenario inverso: skill `-custom` existente apenas em Cursor com recurso `.cursor/commands/<skill>/scripts/y.sh`, `pbq update --agents codex` cria `.agents/skills/<skill>/SKILL.md` com o corpo e `.agents/skills/<skill>/<skill>/scripts/y.sh` (mesmo caminho relativo), mantendo os arquivos Cursor.

## Riscos

Uma edicao feita no corpo Cursor durante uma selecao `cursor` nao e levada adiante quando outro agente volta a ser o primeiro: o primeiro agente selecionado continua autoritativo. A fonte vinda de agente nao selecionado pode estar desatualizada em relacao a outra copia nao selecionada; a ordem padrao de agentes define qual vence, como ja ocorre para copias selecionadas.

## Rollback

Reverter o commit do package; o comportamento volta ao do Package 1 (skill fica sem copia no agente novo, sem perda de arquivos).

## Observabilidade

Eventos `create` do update listam os novos caminhos da skill no agente selecionado.

## Duvidas Abertas

Nenhuma.
