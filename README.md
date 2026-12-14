# PBQ Harness

`pbq init` cria uma estrutura inicial de Harness Engineering em um repositorio existente.

O objetivo e transformar um prompt de bootstrap em um comando deterministico, idempotente e auditavel para Claude, Claude Code, Codex, Cursor Agents, Windsurf e OpenAI Agents.

## Uso Local

```powershell
npm install
npm link
pbq init C:\caminho\do\repo --agents claude
```

Sem `npm link`:

```powershell
node .\bin\pbq.mjs init C:\caminho\do\repo --agents claude
```

`--agents` e obrigatorio (valores: `claude`, `codex`, `cursor`, separados por virgula) a menos que
`--no-agent-integration` seja usado. O primeiro agente informado em `--agents` recebe o conteudo
integral das skills; os demais recebem uma referencia direta a ele. Cursor isolado recebe o
conteudo integral em `.cursor/commands/<skill>.md`; `.agents/skills`
e gerado quando Codex e selecionado. No PowerShell, use aspas em listas com mais de um agente.

Comandos:

```text
pbq init [path] --agents <claude,codex,cursor> [--force] [--dry-run]
pbq update [path] --agents <claude,codex,cursor> [--dry-run] [--force]
pbq sensor add [path] --name <name> --on <edit|commit|close|manual> --command <command> [--reason <text>]
pbq sensor list [path]
pbq analyze [path]
pbq status [path]
pbq run [path] [--resume]
pbq package close [path] --spec <spec-name> --package <N>
```

Ajuda:

```powershell
pbq help
pbq help init
pbq help update
pbq help sensor
pbq help analyze
pbq help package
pbq help run
```

- `--force`: permite sobrescrever arquivos no `init` e, no `update`, substitui arquivos locais de `constitution/` apos revisao.
- `--dry-run`: mostra o que seria criado ou alterado, sem escrever.
- `--no-agent-integration`: nao adiciona a secao "Harness Engineering" em arquivos de instrucao.

Por padrao, o init cria `AGENTS.md` e `CLAUDE.md` quando eles nao existem, com uma ponte curta para `.plan-build-qa/`. Se esses arquivos ja existirem, ele apenas anexa uma secao marcada e preserva o restante.

Para Claude Code, o init tambem cria adaptadores em `.claude/skills/pbq-spec/SKILL.md` e `.claude/skills/pbq-sensor/SKILL.md`, porque o Claude so descobre slash commands de projeto dentro de `.claude/commands/` ou `.claude/skills/`. O conteudo canonico continua em `.plan-build-qa/`.

Para Codex, o init cria as mesmas skills repo-scoped em `.agents/skills/`. A documentacao atual do Codex indica que `AGENTS.md` e o arquivo de regras do repo, enquanto `.agents/skills` e o local de discovery das skills do Codex.

## Azure Boards

Instale o MCP para os agentes selecionados. Use Node.js 20 ou superior e disponibilize `npx` no PATH do cliente.

```powershell
pbq init . --agents 'claude,codex,cursor' --mcp azure-devops
```

Em um repositorio ja instalado, use `pbq update` com as mesmas opcoes. Na primeira execucao, se faltar `.plan-build-qa/azure-devops.json`, o PBQ cria um modelo e encerra com erro indicando o que preencher. Edite o arquivo e repita o comando. `--dry-run` valida sem gravar. Exemplo para Scrum:

```json
{
  "organization": "contoso",
  "project": "Produto Digital",
  "authentication": "pat",
  "specType": "Feature",
  "packageType": "Product Backlog Item",
  "bugType": "Bug"
}
```

Para Agile, configure `packageType` como `User Story`. Cada package materializado e filho da spec no board. Para processos personalizados, use os nomes dos tipos habilitados no projeto. O PBQ indica todos os campos obrigatorios ausentes. Em upgrades da primeira versao da integracao, acrescente `packageType` ao JSON existente, preservando `sourceId`. [Tipos e hierarquia do Azure Boards](https://learn.microsoft.com/en-us/azure/devops/boards/work-items/about-work-items?view=azure-devops)

O padrao e PAT. Crie um PAT com acesso de leitura e escrita a Work Items no projeto. No PowerShell, leia o token sem eco nem historico e inicie o agente a partir dessa sessao:

```powershell
$credencial = Get-Credential -UserName pbq -Message 'Cole o PAT como senha'
$env:ADO_MCP_AUTH_TOKEN = $credencial.GetNetworkCredential().Password
```

Para entrar pelo navegador, acrescente `--ado-auth interactive` ao init ou update. Reabra o agente no projeto, confie no repositorio e habilite o servidor `pbq-azure-devops` se o cliente solicitar. O servidor oficial e obtido via npx na primeira inicializacao. [Autenticacao do servidor Azure DevOps](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/GETTINGSTARTED.md#authentication)

Use `/pbq-intent <work-item-id>` (no Codex, `$pbq-intent <work-item-id>`) para importar uma Feature ou um Bug do projeto Azure Boards configurado. A skill cria uma spec local com contratos de package e executa `/pbq-backlog-sync --apply --id <spec-id>` para atualizar o item original. Filhos diretos do tipo de package configurado podem virar packages vinculados. Repita o mesmo comando para retomar uma sincronizacao pendente. Instale a skill com `pbq update . --agents <agentes>`.

Use `/pbq-backlog-sync` (no Codex, `$pbq-backlog-sync`) com exatamente um escopo. `--date YYMMDD` inclui IDs a partir do dia informado e `--all` inclui todo o backlog elegivel, inclusive IDs legados. Packages seguem a data da spec. Para selecionar itens exatos, use `/pbq-backlog-sync --apply --id <id1> <id2>`.

| Acao | Invocacao |
| --- | --- |
| Prever publicacao de specs, packages e bugs | `/pbq-backlog-sync --date 261118` |
| Publicar | `/pbq-backlog-sync --apply --date 261118` |
| Prever arquivamento de itens obsoletos | `/pbq-backlog-sync --all --archive` |
| Arquivar itens confirmados individualmente | `/pbq-backlog-sync --apply --all --archive` |

Para limitar a operacao, informe o ID da spec, do bug ou `<spec-id>/package-N`. Para sincronizar estados do Azure, revise os mapas gerados, como `"packageStates": {"concluido": "Done"}`, `specStates` e `bugStates`. Use estados existentes no processo.

Versione `.plan-build-qa/azure-devops.json` e `.plan-build-qa/azure-links.json`. O segundo e o de-para entre chaves locais e IDs confirmados, separado por organizacao, projeto e identidade do repositorio. O sync tambem reconhece as tags de itens publicados pela versao anterior. Os demais comandos de agente consultam os itens relevantes em modo leitura para complementar specs e contratos locais. Se o MCP estiver indisponivel, indicam a limitacao e seguem com os arquivos locais.

Ao criar ou editar uma spec com o Azure configurado, os agentes executam `pbq azure-links pending <spec-id>`. Se voce editar manualmente, use o mesmo comando para gravar a pendencia. `pbq azure-links list` e a previa do backlog tambem detectam mudancas nos arquivos por revisao. O ID do work item permanece no de-para. No proximo apply, campos alterados apenas no Azure sao preservados e alteracoes locais sao mescladas no mesmo ID. Uma divergencia no mesmo campo fica pendente ate resolucao.

Para enviar consumo dos packages ao Azure Boards, configure `packageHoursField` e `packageTokensField` com os nomes de refer?ncia dos campos num?ricos, como `Custom.HorasIA` e `Custom.TokensIA`. Deixe vazio para omitir a m?trica. O sync prioriza o tempo ativo e os tokens registrados pelo PBQ. Para packages executados sem medi??o, a pr?via indica uma estimativa quando houver evid?ncia de trabalho compar?vel com IA.

## Pull request no Azure Repos

Use `/pbq-pull-request <branch-destino>` no agente ou `$pbq-pull-request <branch-destino>` no Codex. O comando usa o branch atual e vincula as specs e os bugs relacionados pelos IDs do de-para. O branch de origem precisa estar publicado. Se faltar um vinculo sincronizado, o comando informa a pendencia antes de abrir o PR. Uma nova execucao reaproveita o PR ativo para o mesmo par de branches e completa os vinculos ausentes.

## O Que O Init Cria

```text
.plan-build-qa/
  constitution/
  harness/
    prompts/
    scripts/
    templates/
  roadmap.md
  specs/
    spec-YYMMDD-hex-nome/
      evaluations/
  sensors.json
.claude/
  skills/
    pbq-constitution/
    pbq-implement/
    pbq-roadmap/
    pbq-sensor/
    pbq-spec/
    pbq-test/
.agents/
  skills/
    pbq-constitution/
    pbq-implement/
    pbq-roadmap/
    pbq-sensor/
    pbq-spec/
    pbq-test/
```

Os templates fonte ficam versionados em `templates/`:

```text
templates/
  adapters/
    skills/
  harness/
    prompts/
    templates/
  specs/
```

Isso permite evoluir `spec.md`, `contract.md`, `progress.md`, `evaluation.md` e prompts operacionais sem mexer na logica do CLI.

## Update

`pbq init` nao sobrescreve arquivos existentes. Para atualizar templates e skills de uma instalacao ja existente, use:

```powershell
pbq update C:\caminho\do\repo --agents claude
```

O update grava diretamente os arquivos gerenciados gerados pelo PBQ:

- arquivo ausente: cria
- arquivo diferente do gerado: sobrescreve o original, mesmo que tenha sido customizado
- arquivo equivalente apos `trim()`: preserva sem reescrever
- `.plan-build-qa/manifest.json`: atualiza diretamente com a selecao de agentes

O init e o update tambem padronizam skills locais em `.claude/skills/<nome>/SKILL.md`,
`.agents/skills/<nome>/SKILL.md` e `.cursor/commands/<nome>.md`. O primeiro agente
em `--agents` recebe o conteudo integral; os demais selecionados recebem referencias
diretas. Se o principal ainda nao tiver a skill, o conteudo e obtido de uma copia
existente, resolvendo referencias PBQ antes de escrever. Skills exclusivas de agentes
nao selecionados permanecem intocadas.

A skill do primeiro agente e a base: conteudos divergentes e referencias antigas
nos demais selecionados sao substituidos automaticamente por referencias diretas,
sem precisar de `--force`. Recursos auxiliares da fonte principal sao preservados e
copiados ao mudar a fonte; recursos exclusivos ou divergentes dos secundarios
permanecem no disco, mas nao sao incorporados ao principal. Somente referencias PBQ
quebradas/circulares da fonte principal bloqueiam antes das escritas. Se o principal
nao tiver a skill, vale a primeira copia existente na ordem informada.
No init, essa normalizacao abrange skills locais existentes, preservando as regras
gerais de criacao dos outros arquivos. Para comandos Cursor, recursos
locais devem ficar em `.cursor/commands/<nome>/`, referenciados por `<nome>/...`;
arquivos compartilhados fora dessa pasta nao sao migrados automaticamente.
Links simbolicos nao sao seguidos. `--dry-run` exibe o plano sem escrever.
Skills locais nao entram no manifest de templates do PBQ e nao sao removidas ao
retirar um agente de `--agents`. `--no-agent-integration` pula essa normalizacao.

Revise as alteracoes pelo source control. O update nao cria novos arquivos `.pbq-new`.

`sensors.json` e `roadmap.md` nao sao substituidos pelo template no update, porque guardam estado local do projeto.
Os arquivos de `.plan-build-qa/constitution/` recebem tratamento especial: se ainda coincidirem
com a versao registrada no manifest, o update aplica a nova versao. Se contiverem alteracoes
locais ou nao houver historico confiavel, o PBQ preserva o arquivo e lista o caminho para
revisao manual, sem criar `.pbq-new`. Depois de comparar as regras locais com a versao gerada,
use `--force` apenas se quiser substitui-las. O CLI nao decide automaticamente se uma regra
permanente especifica do projeto pode ser descartada.

`pbq init` e `pbq update` mostram uma tabela por arquivo de constitution com o resultado e o
motivo. Por exemplo:

```text
[pbq] Constitution:
| Arquivo | Resultado | Motivo |
| --- | --- | --- |
| .plan-build-qa/constitution/architecture.md | preservado para revisao | alterado localmente |
| .plan-build-qa/constitution/testing.md | atualizado | versao gerada diferente |
```

No `init`, `preservado` significa que o arquivo ja existia e nao foi analisado semanticamente.

Durante o update, specs materializadas no formato legado `spec-NNN-nome` sao migradas para `spec-YYMMDD-hex-nome`, usando a data de criacao de `spec.md` para `YYMMDD`. O roadmap e atualizado com o novo nome quando a migracao acontece.

Os scripts gerados rodam a partir da raiz do repositorio alvo:

```powershell
.\.plan-build-qa\harness\scripts\check-harness-structure.ps1
.\.plan-build-qa\harness\scripts\run-commit.ps1
.\.plan-build-qa\harness\scripts\run-close.ps1
```

Tambem sao criados equivalentes `.sh` para ambientes Unix quando possivel.

## Roadmap

O arquivo `.plan-build-qa/roadmap.md` fica no mesmo nivel de `constitution/`, `harness/` e `specs/`.

Ele e o indice consolidado das specs:

- quando uma spec e criada, ela deve entrar como `em andamento`
- quando a spec e finalizada, ela deve ser marcada como `concluido`
- a conclusao deve apontar para evidencia, normalmente evaluations com Score 1
- o roadmap nao substitui `progress.md`; ele resume o estado entre specs

## Sensores

Sensores ficam registrados em `.plan-build-qa/sensors.json`. Para adicionar um E2E manualmente:

```powershell
pbq sensor add C:\caminho\do\repo --name e2e --on close --command ".\scripts\run-e2e.ps1" --reason "Valida fluxo E2E principal"
```

O comando atualiza `sensors.json` e regenera os runners por evento (`run-commit`, `run-close`).

No Claude Code, use `/pbq-sensor` para orientar o agente a cadastrar ou revisar sensores.

Para migrar os comandos de uma instalacao existente, rode `pbq update . --agents <agentes>`. O update substitui adaptadores legados intactos que estao no manifest pelos nomes com prefixo `pbq-`. Arquivos legados editados sao preservados e reportados.

Skills instaladas conforme os agentes escolhidos em `--agents` (ver `Uso Local`):

- `pbq-constitution`: ler ou atualizar regras permanentes do projeto
- `pbq-roadmap`: manter status consolidado das specs
- `pbq-spec`: criar ou revisar specs e contratos
- `pbq-implement`: implementar package contra contrato
- `pbq-test`: rodar sensores, fechar package e preencher evaluation
- `pbq-sensor`: cadastrar ou revisar sensores
- `pbq-analyze`: validar coerencia minima entre artefatos do harness
- `pbq-bug`: registrar e investigar bugs (sem corrigir)
- `pbq-retro`: 4o estagio do fluxo de desenvolvimento (`pbq-spec` -> `pbq-implement` -> `pbq-test` -> `pbq-retro`) — revisa o historico do harness e recomenda revisar/incrementar/excluir regras, sensores ou templates, sem aplicar a mudanca sozinha
- `pbq-backlog-sync`: previa, publicacao e arquivamento de backlog via MCP, com de-para local.
- `pbq-intent`: importar uma Feature ou um Bug do Azure Boards
- `pbq-pull-request`: abrir um pull request e vincular os itens no Azure Repos
- `pbq-estimate`: estimar tempo ativo e tokens com base nas evidencias
- `pbq-create-skill`: cria uma skill do projeto com sufixo `-custom` (ver `Skills Custom`).

### Skills Custom

Novas skills do projeto criadas pelo PBQ usam `pbq-<nome>-custom` (ex.: `pbq-intent-sgn-custom`). Skills customizadas ja existentes mantem seus nomes. O sufixo `-custom` e reservado ao projeto. No agente, use `/pbq-create-skill <objetivo>` (no Codex, `$pbq-create-skill`). A skill define nome, descricao e fluxo e grava os arquivos pelo CLI. Se o nome informado ao CLI ja terminar em `-custom`, o prefixo `pbq-` e acrescentado quando necessario.

```powershell
pbq skill create pbq-intent-sgn-custom --description "Import SGN requests into PBQ specs." --dry-run
pbq skill create pbq-intent-sgn-custom --description "Import SGN requests into PBQ specs."
pbq skill sync
```

O primeiro agente do manifest (ordem de `--agents`) recebe o conteudo integral e os demais uma referencia direta a ele. Edite apenas o arquivo principal. Ao alterar o frontmatter, rode `pbq skill sync` para atualizar as referencias. `pbq update` mantem o mesmo arranjo e pode ajustar uma skill `-custom` (referencias, novo agente principal, copias para agentes recem-selecionados), mas nunca exclui seus arquivos. Guarde recursos auxiliares numa pasta `<nome>/` ao lado do arquivo principal e referencie-os como `<nome>/<arquivo>`, para que os links funcionem em qualquer agente.

Se a skill depender de um MCP proprio, registre o servidor na configuracao de cada agente (`.mcp.json`, `.codex/config.toml`, `.cursor/mcp.json`) como entrada separada. O `pbq update` so gerencia a entrada `pbq-azure-devops` e preserva os demais servidores.

## Painel De Execucao

Use o painel para enxergar rapidamente contrato, build, QA e score das specs:

```powershell
pbq run C:\caminho\do\repo --resume
```

ou, dentro do projeto:

```powershell
pbq status
```

O painel le `.plan-build-qa/specs/`, contratos, evaluations e `.plan-build-qa/sensors.json`. Ele nao substitui a execucao dos sensores; ele mostra quando algo ainda esta pendente ou sem evidencia.

Para gerar um snapshot navegavel do dashboard:

```powershell
pbq dashboard . --output .plan-build-qa/dashboard
```

Isso grava:

- `.plan-build-qa/dashboard/status.json`
- `.plan-build-qa/dashboard/index.html`

O dashboard e um artefato **derivado**, nao versionado (`.gitignore` ja ignora `.plan-build-qa/dashboard/`). Gere-o sob demanda quando precisar; nao ha necessidade de commitar o snapshot.

O dashboard exibe o consumo de cada spec (coluna **Consumo**: tokens, tempo ativo e custo) e de cada package (detalhe da spec), lido de `specs/<spec>/usage.json` (ver "Consumo de tokens e tempo"). Custos explicitos gravados sao preservados; estimativas usam a vigencia historica de `DASHBOARD_TOKEN_PRICE_HISTORY` no inicio de `bin/pbq.mjs` e aparecem como `(estimado)`. Spec sem `usage.json` mostra `-`.

`index.html` abre sozinho como snapshot estatico. Quando servido por HTTP, ele tambem tenta recarregar `status.json` periodicamente.

Para acompanhar ao vivo durante a execucao:

```powershell
pbq dashboard . --serve --watch --port 4173
```

O HTML inclui indicadores globais, distribuicao de specs e um fluxo interativo de cinco
etapas: especificar, validar contrato, implementar, testar/avaliar e atualizar roadmap.
Selecione uma spec e um package, ou use **Ver fluxo** na tabela. Cada etapa mostra
estado e caminho da evidencia; os sensores do package aparecem logo abaixo.

Na linha de cada spec, **Analisar pendencias** abre um prompt especifico para revisar
artefatos, codigo, evidencias e prioridades daquela spec. Use **Copiar prompt** e cole
no agente. O prompt varia conforme etapas e evidencias: preserva o que esta concluido,
prioriza falhas reais e sugere investigar atualizacao de registro quando ha uma etapa
anterior pendente com implementacao e QA ja concluidos. Essa hipotese nao confirma a
execucao da etapa. Specs sem pendencias nao geram uma revisao generica.
Se o navegador bloquear a copia automatica, o texto fica selecionado para
copia manual. Essa acao funciona no snapshot local e nao envia o prompt a servicos.

O dashboard diferencia conclusao **declarada** em `progress.md`, resultado **confirmado**
por evaluation e sensores registrados, pendencia explicita e **sem registro**.
Arquivo existente nao comprova execucao de uma skill; o quadro do progress so vale
para o package atual identificado. Falta de registro nao prova que a etapa nao ocorreu.
Score 1 com sensores obrigatorios ausentes ou contraditorios aparece como divergencia.
O layout funciona offline e adapta o fluxo para uma coluna em telas pequenas.

O servidor local escreve os snapshots no diretorio `.plan-build-qa/dashboard/` e serve `http://127.0.0.1:4173/` sem depender de internet ou dependencias extras.

## Analyze

Use `pbq analyze` para validar, em modo somente leitura, a coerencia minima entre `roadmap.md`, a pasta da spec, `progress.md`, `contracts/` e `evaluations/` quando houver package concluido.

```powershell
pbq analyze .
```

O comando retorna exit code `0` quando nao encontra violacoes criticas e `1` quando encontra inconsistencias obrigatorias no harness.

## Garantia Dos Sensores

O template de `evaluation.md` contem um quadro obrigatorio de sensores:

```text
| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
```

Se um sensor obrigatorio estiver ausente, `pendente` ou `falhou`, o `Score` deve ser `0`. Para garantia tecnica, use o comando de fechamento que executa os sensores e gera a evaluation automaticamente.

Para fechamento com execucao real dos sensores:

```powershell
pbq package close C:\caminho\do\repo --spec spec-260704-a7f3-exemplo --package 1
```

Esse comando executa os sensores elegiveis para o evento `close` (campo `on` do sensor), gera `.plan-build-qa/specs/<spec>/evaluations/package-N.md`, preenche a tabela de sensores e retorna exit code diferente de zero se algum sensor falhar ou estiver pendente. A flag `--tiers` ainda e aceita como alias sem efeito para sensores novos, mantida so por compatibilidade com sensores antigos que ainda tem campo `tier`.

### Consumo de tokens e tempo

Cada `pbq package close` (fase `after`) registra o consumo do package em `.plan-build-qa/specs/<spec>/usage.json` e recalcula o total da spec; `final: true` indica que todos os packages declarados em `spec.md` fecharam com Score 1.

- Janela: do primeiro `pbq contract check` valido do package (`--spec/--package` ou `--contract specs/<spec>/contracts/package-N.md`) ate o `package close`. Sem contract check registrado, usa o fim do package anterior ou a criacao de `spec.md`.
- Segmentos: cada `package close` grava um segmento em `segments` com o incremento desde o fechamento anterior do proprio package, excluindo intervalos ja atribuidos a qualquer package ou investigacao de bug. Refechar um package antigo (reverificacao) nao reconta tokens de outros packages. `--tokens`/`--active-minutes` valem para o segmento daquela execucao.
- Tokens: somados dos transcripts locais do Claude Code (`~/.claude/projects`, incluindo subagentes; outro diretorio via `PBQ_CLAUDE_PROJECTS_DIR`). Sem transcript, o registro fica `source: "unavailable"` e `tokens: null`. Codex tambem e coletado automaticamente de `CODEX_HOME/sessions` e `archived_sessions` (default `~/.codex`); override de fixtures/diretorio: `PBQ_CODEX_SESSIONS_DIR`. Para Cursor ou fontes indisponiveis, informe `--tokens <N>` e opcionalmente `--active-minutes <N>`.
- Tempo: `activeMs` ignora pausas acima de 5 minutos; `wallMs` e o tempo corrido da janela.
- Preco: tabela `DASHBOARD_TOKEN_PRICE_HISTORY` no inicio de `bin/pbq.mjs`, em USD por token e vigencia UTC. O dashboard recalcula estimativas conforme as datas dos eventos. Overrides `PBQ_TOKEN_PRICE_USD_PER_MILLION` e `--token-price <USD>` usam USD por 1M e ficam fixos quando gravados. Veja exemplos abaixo.
- Limite: sessoes simultaneas no mesmo repositorio entram na mesma janela, e um preco medio unico ignora que leitura de cache custa bem menos que input/output (o detalhamento por tipo fica em `tokens`).

```powershell
pbq package close . --spec spec-260704-a7f3-exemplo --package 1 --token-price 3
pbq package close . --spec spec-260704-a7f3-exemplo --package 1 --tokens 120000 --active-minutes 35
```

As evaluations pertencem sempre a uma spec:

```text
.plan-build-qa/specs/spec-YYMMDD-hex-nome/evaluations/package-N.md
```

Nao existe evaluation global em `.plan-build-qa/harness/`.

## Principios

- Guias permanentes ficam em `.plan-build-qa/constitution/`.
- Sensores computacionais ficam em `.plan-build-qa/harness/scripts/`.
- Iniciativas medias ou grandes ficam em `.plan-build-qa/specs/spec-YYMMDD-hex-nome/`; specs `spec-NNN-nome` sao legado compativel.
- Cada package deve ser pequeno, reversivel e validavel.
- O agente nao deve declarar conclusao apenas por julgamento subjetivo.

Referencias conceituais:

- https://martinfowler.com/articles/harness-engineering.html
- https://www.youtube.com/watch?v=dLs-Pbn8stU

### Tracking por bug e custo por vigencia

Investigacoes possuem registro proprio em `.plan-build-qa/bugs/<bug>/usage.json`. O bug deve existir antes de iniciar:

```powershell
pbq usage start . --bug bug-261119-a001-exemplo
# investigar o bug
pbq usage record . --bug bug-261119-a001-exemplo
# correcao em um package: vincular somente o segmento desta execucao
pbq package close . --spec spec-261119-a001-exemplo --package 1 --bug bug-261119-a001-exemplo
```

`usage start` e idempotente; `usage record` mede o incremento desde o registro anterior. Ambos os coletores leem apenas arquivos locais; nenhuma chamada externa e feita. A fonte aparece como `claude-code`, `codex`, ambas ou `unavailable`. Sem fonte, tokens ficam `null`. Transcripts do Codex usam diferencas de contadores cumulativos e nao somam cache duas vezes. Eventos de subagentes com cwd conhecido dentro do repositorio tambem entram.

O dashboard tem uma tabela **Consumo por bug**, somando investigacao independente e segmentos de correcoes explicitamente vinculados. Os totais das specs contam cada correcao uma vez; investigacoes independentes aparecem na tabela de bugs. Vincular um fechamento nao atribui retroativamente outros segmentos ao bug. Sessoes simultaneas no mesmo repositorio continuam atribuidas ao primeiro fechamento da janela: trata-se de estimativa por janela, nao atribuicao individual por prompt.

Edite **`DASHBOARD_TOKEN_PRICE_HISTORY` no inicio de `bin/pbq.mjs`**, o mesmo script que gera o dashboard. E um array de dictionaries com a data em que cada preco entrou em vigor e o custo medio em **USD por token**:

```javascript
const DASHBOARD_TOKEN_PRICE_HISTORY = [
  { effectiveFrom: "2026-01-01", usdPerToken: 0.000003 }, // US$ 3 por milhao
  { effectiveFrom: "2026-11-01", usdPerToken: 0.000002 }  // US$ 2 por milhao
];
```

Datas sao inclusivas a partir de 00:00 UTC ate a proxima vigencia, independentemente da ordem do array. O valor inicial `null` significa preco ainda nao configurado; nao ha preco inventado. Antes da primeira vigencia, o custo e desconhecido. Datas invalidas/duplicadas e precos negativos ou nao numericos falham explicitamente. Opcionalmente, `PBQ_TOKEN_PRICE_HISTORY` recebe o mesmo array em JSON.

Ao rodar `pbq dashboard`, cada evento de tokens usa o preco vigente no seu timestamp: um package que atravessa duas vigencias usa ambas. Alterar a tabela recalcula as estimativas no dashboard sem reescrever `usage.json`. Registros manuais e legados sem eventos detalhados usam a data de fechamento (`endedAt`), sem rateio inventado. Um custo parcial e identificado quando falta preco para parte do consumo.

`--token-price` (no registro) e `PBQ_TOKEN_PRICE_USD_PER_MILLION` continuam como overrides em USD por **milhao**. Custos explicitos ja gravados, inclusive registros legados com custo, permanecem fixos; a tabela so calcula custos de registros marcados `pricingSource: history` ou ainda sem custo. Cada novo registro preserva timestamps e quantidades, sem copiar texto de prompts para os artefatos PBQ.

### Agente executor e Cursor

O tracking e usado por **Claude Code, Codex e Cursor**. Selecione o executor com `--agent claude`, `--agent codex` ou `--agent cursor` em `usage start`, `usage record` e `package close`. `usage record` herda a selecao feita no `usage start`; executar start novamente preserva o inicio e a selecao originais. Um override em record vale somente para aquele segmento.

Claude Code/Codex possuem coletores locais automaticos. Cursor e suportado com **contagem medida manual**, usando `--tokens`; sem medida, o registro permanece `source: unavailable` e `tokens: null`. A selecao Cursor isola os coletores: transcripts Claude/Codex presentes no repositorio nao sao atribuidos ao trabalho Cursor. Nao ha coleta automatica nativa de tokens Cursor nesta versao. Nao infira tokens do tamanho do transcript.

```powershell
pbq usage start . --bug bug-261119-a001-exemplo --agent cursor
# quando houver uma medida real, informar a contagem da investigacao
pbq usage record . --bug bug-261119-a001-exemplo --tokens 12000
# uma correcao com contagem medida, vinculada ao bug
pbq package close . --spec spec-261119-a001-exemplo --package 1 --bug bug-261119-a001-exemplo --agent cursor --tokens 8000
```

`agent` identifica o executor no segmento; `source` identifica o metodo de coleta (`manual` quando --tokens e fornecido). O dashboard expoe os agentes em `agents` por package/spec/bug e junto aos detalhes de consumo. Sem --agent, o default legado `auto` agrega fontes Claude/Codex disponiveis por janela; use selecao explicita para isolar o executor. `package close` requer selecionar o agente a cada execucao; nao herda o agente da investigacao do bug.
