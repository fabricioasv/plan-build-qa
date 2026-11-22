# Spec: MCP Azure DevOps e roadmap

Spec ID: 261121-1d26

## Objetivo

Instalar opcionalmente o MCP oficial por repositorio e publicar specs e bugs como work items do projeto configurado.

## Escopo

Init, update e adaptadores Claude, Codex e Cursor. O comando /backlog-sync publica specs, packages e bugs ou arquiva itens selecionados. As outras skills consultam os work items vinculados para complementar o contexto local.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Configuracao e sincronizacao via MCP | concluido | npm-run-test, pbq-analyze |
| 2 | Unificar em backlog-sync, mapear packages e consultar contexto Azure | concluido | npm-run-test, pbq-analyze |
| 3 | Pendencia apos edicao e merge com work items existentes | concluido | npm-run-test, pbq-analyze |

## Estrategia de Testes

| Nivel | Necessario | Justificativa e casos | Suite |
| --- | --- | --- | --- |
| Unitario | nao | As regras de configuracao sao exercitadas na interface publica do CLI. | CLI |
| Integracao | sim | init e update com agentes combinados e isolados, PAT, login interativo, dry-run, conflitos, repeticao e contrato do comando de agente. | tests/pbq-mcp.mjs |
| E2E | nao | Publicacao real exige organizacao Azure, credencial e cliente de agente autenticado. | Azure Boards |

## Criterios de Conclusao

Contratos 1 a 3 validados e sensores obrigatorios aprovados. A integracao cobre configuracao, migracao, de-para, contexto e o ciclo editar, marcar pendente, mesclar e confirmar a revisao do mesmo work item.
