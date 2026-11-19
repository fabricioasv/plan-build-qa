# pbq — Visão Geral do Framework

Diagramas de referência rápida do **Plan Build QA harness**.

---

## O que `pbq init` instala

```mermaid
flowchart LR
    CLI["pbq CLI\nnpm global"] -->|"pbq init path"| TARGET

    subgraph TARGET["Repositorio Alvo"]
        direction TB
        H[".plan-build-qa/\nconstitution/  harness/  specs/\nsensors.json  roadmap.md  manifest.json"]
        SK["Skills instaladas\n.claude/skills/  .agents/skills/\nspec  implement  test  sensor  analyze  roadmap"]
        AI["CLAUDE.md / AGENTS.md\nsecao harness injetada"]
    end
```

---

## Pipeline das 5 Etapas

> **Laranja** = acao manual do agente/usuario. **Azul** = disparado automaticamente pelo passo anterior. **Verde** = hooks early-warning (advisory).

```mermaid
flowchart TD
    START(["Mudanca identificada"])

    HOOK["pbq guard --event edit\nHook PostToolUse advisory\nearly-warning nao bloqueante"]

    S1["/spec\nCria spec.md\nCria contracts/package-N.md\nAtualiza roadmap: em andamento"]

    S2["/test — contract-check\nValida criterios objetivos\nConfirma sensores cadastrados\nSem execucao de codigo"]

    S3["/implement\nProduz codigo\nRespeita escopo do contrato\nNAO executa sensores"]

    COMMIT["pbq guard --event commit\nHook pre-commit advisory\nearly-warning nao bloqueante"]

    S4["/test — acceptance-check\npbq package close  on:close\nExecuta sensores obrigatorios\nGera evaluations/package-N.md\nScore 0 ou 1"]

    S5["Atualiza progress.md\nAtualiza roadmap.md\nconcluido ou proximo package"]

    START --> HOOK
    HOOK -->|"edita harness files"| S1
    S1 -->|"contrato criado"| S2
    S2 -->|"contrato invalido"| S1
    S2 -->|"contrato valido"| S3
    S3 --> COMMIT
    COMMIT --> S4
    S4 -->|"Score 0 — sensor falhou"| S3
    S4 -->|"Score 1"| S5
    S5 -->|"spec concluida"| END(["Proxima spec"])
    S5 -->|"mais packages"| S1

    style S1 fill:#f5a623,color:#111
    style S3 fill:#f5a623,color:#111
    style S2 fill:#0f3460,color:#eee
    style S4 fill:#0f3460,color:#eee
    style S5 fill:#533483,color:#eee
    style HOOK fill:#2d6a2d,color:#eee
    style COMMIT fill:#2d6a2d,color:#eee
```

**O que e automatico:**
- `/spec` dispara `/test contract-check` logo apos criar o contrato (etapa 2 e automatica)
- `/implement` delega para `/test acceptance-check` ao terminar o codigo (etapa 4 e automatica)
- `pbq guard --event edit` roda via hook PostToolUse (advisory, nao bloqueia)
- `pbq guard --event commit` roda via hook pre-commit (advisory por default)

**O que e manual:**
- O usuario invoca `/spec` para iniciar ou avançar uma spec
- O usuario invoca `/implement` para codificar o package
- `pbq hooks install` ativa o hook de pre-commit (nao ativado automaticamente)
- Bypass documentado: `skip test` desabilita a delegacao automatica ao test

---

## 4o Estagio: `/retro`

O pipeline de 5 etapas acima cobre um package. Além dele, o fluxo de desenvolvimento tem um quarto
estágio, mais amplo, que olha para o harness como um todo: **`/spec` -> `/implement` -> `/test` -> `/retro`**.

`/retro` lê `roadmap.md`, o histórico de `evaluations/*.md` e `pbq analyze --strict`, e recomenda
**revisar**, **incrementar** ou **excluir** partes do harness (constitution, sensores, templates) —
sempre como recomendação, nunca aplicando a mudança sozinho. Aplicar uma recomendação passa pelas
skills `constitution`/`sensor`/`spec`, como qualquer outra mudança no harness.

---

## Utilitario Opcional: `/backlog-sync`

Nao e um estagio obrigatorio de nenhum fluxo. `/backlog-sync` arquiva, so de saida, specs `planejado`
nunca iniciadas e bugs que o usuario confirma nao fazerem mais sentido, criando um item correspondente
num tracker externo (Azure DevOps, Jira, ou qualquer outro com MCP disponivel na sessao) e, so apos
confirmacao explicita item a item e sucesso remoto, atualizando `roadmap.md` (`Status` -> `cancelado`
com a referencia em `Evidencia`) ou o `bug.md`/`progress.md` do bug — sem apagar a pasta local. Nunca
cria trabalho novo no tracker e nunca sincroniza status de specs concluidas continuamente.

### Configurar o backlog-sync

O `backlog-sync` precisa de um MCP de tracker disponivel na **sessao do agente**. Para Azure DevOps,
use o [servidor local oficial](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/GETTINGSTARTED.md).
Os exemplos abaixo usam `YOUR_ORG` para o nome da organizacao (sem `https://dev.azure.com/`) e
`YOUR_PROJECT` para o nome exato do projeto Azure DevOps. O servidor recebe a organizacao como
argumento; `ado_mcp_project` define o projeto padrao. Confirme o projeto antes de arquivar: o nome
do repositorio local nao determina o projeto Azure DevOps. O servidor requer Node.js 20 ou posterior.

**Claude Code** — crie `.mcp.json` na raiz do repositorio:

```json
{
  "mcpServers": {
    "azure-devops": {
      "command": "npx",
      "args": ["-y", "@azure-devops/mcp", "YOUR_ORG"],
      "env": { "ado_mcp_project": "YOUR_PROJECT" }
    }
  }
}
```

Reinicie o Claude Code e verifique com `claude mcp list`. Esse arquivo configura o projeto no Claude
Code; uma entrada em `~/.claude.json` pode ter outro escopo e deve ser verificada no proprio cliente.

**Codex** — adicione a `~/.codex/config.toml`:

```toml
[mcp_servers.azure-devops]
command = "npx"
args = ["-y", "@azure-devops/mcp", "YOUR_ORG"]

[mcp_servers.azure-devops.env]
ado_mcp_project = "YOUR_PROJECT"
```

Reinicie o Codex e verifique com `codex mcp list`. CLI e extensao IDE compartilham essa configuracao.

**Cursor** — crie `.cursor/mcp.json` na raiz do repositorio:

```json
{
  "mcpServers": {
    "azure-devops": {
      "command": "npx",
      "args": ["-y", "@azure-devops/mcp", "YOUR_ORG"],
      "env": { "ado_mcp_project": "YOUR_PROJECT" }
    }
  }
}
```

Abra Cursor Settings > Tools & Integrations, habilite o servidor e reinicie/recarregue o Cursor.

**Autenticacao:** nos tres exemplos, o metodo padrao e interativo. Na primeira chamada de uma
ferramenta Azure DevOps, conclua o login aberto no navegador com uma conta que tenha acesso a
`YOUR_ORG` e `YOUR_PROJECT`. Para usar Azure CLI em vez do login interativo, execute `az login` com
essa conta e acrescente `"--authentication", "azcli"` ao fim de `args` no JSON, ou os mesmos dois
valores ao array `args` no TOML. Se a sessao do Azure CLI expirar, repita `az login`, reinicie o
cliente MCP e teste novamente. O servidor tambem aceita PAT com `--authentication pat`, mas exige
`PERSONAL_ACCESS_TOKEN` no ambiente do cliente no formato base64 de `<email>:<pat>`; consulte a
[documentacao de autenticacao](https://github.com/microsoft/azure-devops-mcp/blob/main/docs/GETTINGSTARTED.md#authentication)
para esse caso. Nunca coloque PAT, token, senha ou sua forma base64 no arquivo MCP ou no repositorio.

**Verificacao:** depois de carregar o MCP, peca ao agente para listar os projetos Azure DevOps e ler
`YOUR_PROJECT` usando uma ferramenta MCP. Confirme que ele dispoe de ferramenta MCP de escrita de
work items. A existencia do arquivo ou o resultado de `mcp list` nao comprovam autenticacao nem
permissao no projeto. Se a leitura do projeto falhar, confira organizacao, projeto, conta usada e
autenticacao antes de executar `/backlog-sync`. O agente deve usar o projeto confirmado em cada
operacao de arquivamento; `ado_mcp_project` e apenas um padrao. Para outro tracker, use a
configuracao oficial do MCP desse tracker no cliente escolhido.

---

## Ecossistema de Sensores

```mermaid
flowchart TD
    subgraph Descoberta["Descoberta"]
        AUTO["pbq sensor suggest\nDetecta automaticamente:\nscripts sh  bat  Makefile\npackage.json scripts"]
        CAT["pbq sensor catalog\nCatalogo curado:\neslint  dotnet-build  dotnet-test\nplaywright-e2e  sonar-dotnet  sonar-js"]
    end

    subgraph Registro["Registro em sensors.json"]
        MANUAL["pbq sensor add\n--name  --on  --command\n--reason"]
        FROMCAT["pbq sensor add\n--from-catalog id"]
    end

    subgraph SJ["sensors.json v2"]
        FIELDS["name  command  reason\nsource  enabled  requiresEnv\non: edit  commit  close  manual"]
    end

    subgraph Guard["pbq guard"]
        GEDIT["--event edit\nPostToolUse hook\nadvisory"]
        GCOMMIT["--event commit\npre-commit hook\nadvisory por default"]
    end

    subgraph Close["pbq package close  gate bloqueante"]
        CEVENT["on:close\nExecuta sensores de gate"]
        EVAL["evaluations/package-N.md\nScore: 0 ou 1\nEvidencia: stdout real"]
    end

    AUTO -->|"candidatos detectados"| MANUAL
    CAT -->|"id selecionado"| FROMCAT
    MANUAL --> SJ
    FROMCAT --> SJ
    SJ -->|"on:edit"| GEDIT
    SJ -->|"on:commit"| GCOMMIT
    SJ -->|"on:close"| CEVENT
    CEVENT --> EVAL
```

---

## Hierarquia de Regras

```mermaid
flowchart TB
    P1["1  Plataforma e ferramenta\nClaude, Codex, etc"]
    P2["2  Regras existentes do repositorio\nAGENTS.md, CLAUDE.md, README"]
    P3["3  constitution/\nregras permanentes de arquitetura e testes"]
    P4["4  harness/\ntemplates, prompts, scripts"]
    P5["5  specs/spec.md\nobjetivo e scope da spec"]
    P6["6  contracts/package-N.md\ncritérios de aceite e sensores obrigatorios"]
    P7["7  Prompts locais do agente"]
    P8["8  Implementacao"]

    P1 -->|"prevalece sobre"| P2
    P2 --> P3
    P3 --> P4
    P4 --> P5
    P5 --> P6
    P6 --> P7
    P7 --> P8

    style P1 fill:#1a1a2e,color:#eee
    style P2 fill:#16213e,color:#eee
    style P3 fill:#0f3460,color:#eee
    style P4 fill:#533483,color:#eee
    style P5 fill:#e94560,color:#eee
    style P6 fill:#f5a623,color:#111
    style P7 fill:#7bc67e,color:#111
    style P8 fill:#a8d8a8,color:#111
```
