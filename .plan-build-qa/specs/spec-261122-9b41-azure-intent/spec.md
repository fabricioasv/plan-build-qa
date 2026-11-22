# Spec: Importar Feature ou Bug do Azure Boards

Spec ID: 261122-9b41

## Objetivo

Criar uma spec local e seus packages a partir de um work item Feature ou Bug e publicar a revisao no item original.

## Escopo

Skill de agente /intent, instaladores e de-para para reaproveitar identidade, tipo e baseline sem sobrescrever campos manuais.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Importar e sincronizar work item pelo ID | concluido | npm-run-test, pbq-analyze |

## Estrategia de Testes

| Nivel | Necessario | Justificativa e casos | Suite |
| --- | --- | --- | --- |
| Unitario | nao | O comportamento persistido e exercitado pela interface CLI. | CLI |
| Integracao | sim | Instalacao, validacao do tipo, vinculo e merge do item adotado. | tests/pbq-mcp.mjs |
| E2E | nao | Exige Azure Boards autenticado e agente com o MCP configurado. | Azure Boards |

## Criterios de Conclusao

Package 1 validado com os sensores obrigatorios.
