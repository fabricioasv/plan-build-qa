# Contract: Package 2

## Package

2

## Objetivo

Explicar a autenticacao do Azure DevOps MCP e distinguir configuracao de organizacao, projeto padrao e projeto de destino em cada operacao de arquivamento.

## Arquivos Permitidos

- `templates/adapters/skills/backlog-sync/SKILL.md`
- `.claude/skills/backlog-sync/SKILL.md`
- `.agents/skills/backlog-sync/SKILL.md`
- `tests/pbq-init-smoke.mjs`
- `.plan-build-qa/manifest.json`
- `.plan-build-qa/roadmap.md`
- `.plan-build-qa/specs/spec-261002-a4c2-backlog-sync-mcp-diagnostico/**`

## Arquivos Proibidos

- Arquivos MCP e credenciais reais.
- Registros de projetos consumidores.

## Mudancas Permitidas

- Explicar login interativo padrao e alternativa Azure CLI com comandos, sem colocar segredos no arquivo.
- Mostrar `ado_mcp_project` como projeto padrao no exemplo Claude e Codex e explicar que o nome/ID precisa ser confirmado por leitura real.
- Exigir confirmacao do projeto de destino e passar esse projeto nas chamadas MCP de work item; nao inferir projeto pelo nome da pasta/repo.
- Atualizar assercoes objetivas, hashes, spec/progress/evaluation e roadmap.

## Mudancas Proibidas

- Conectar ou escrever no Azure DevOps nesta mudanca.
- Sincronizar bugs ativos ou criar fluxo de status continuo.
- Alterar CLI ou sensores globais.

## Criterios de Aceite

1. A skill explica como iniciar login interativo no primeiro uso e como configurar `--authentication azcli` com `az login` ativo; menciona falha/expiracao e nova autenticacao.
2. Exemplos de `.mcp.json` e `config.toml` incluem organizacao parametrizada e `ado_mcp_project` com projeto parametrizado.
3. O workflow manda listar/validar o projeto e confirmar o projeto de destino antes de qualquer escrita; cada chamada de work item usa esse projeto, e falha de acesso bloqueia arquivamento.
4. Nenhum segredo e recomendado dentro do arquivo MCP; bugs ativos seguem excluidos e confirmacao item a item permanece.
5. Tres copias da skill sao identicas; testes e sensores obrigatorios passam.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| pbq-analyze | global | `node ./bin/pbq.mjs analyze .` | Coerencia do harness |
| npm-run-test | global | `npm run test` | Instalacao e regras da skill |

## Riscos

Fluxos de autenticacao e esquema MCP podem mudar; a skill aponta a documentacao oficial e exige verificacao real no cliente.

## Rollback

Reverter apenas os arquivos permitidos deste package; nao ha efeito em configuracao ou dados externos.

## Observabilidade

O agente relata organizacao, projeto validado, metodo de autenticacao configurado e resultado do preflight, sem revelar segredos.

## Duvidas Abertas

Nenhuma.
