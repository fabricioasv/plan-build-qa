# Spec: Comparar campos HTML do Azure Boards por equivalencia

Spec ID: 261213-4952

## Objetivo

Fazer `pbq azure-links merge` e `record` aceitarem como iguais os campos HTML que o Azure Boards devolve reformatados, sem exigir normalizacao manual do agente.

## Contexto

O Azure grava `description` e `acceptanceCriteria` e devolve o HTML com espaco antes de tags de fechamento (`</p>`, `</li>`, `</ul>`, `</ol>`, `</h3>`...) e com `"` como `&quot;`. A comparacao por digest exato acusa "Campos remotos divergentes" em conteudo igual, e o sync so fecha normalizando o remoto a mao (visto no MAX, esteira do SGN #68783, 2026-12-13).

## Escopo

Comparacao de `description` e `acceptanceCriteria` em `bin/azure-links.mjs` por forma canonica, compativel com as baselines ja gravadas no de-para.

## Fora De Escopo

Mudar o HTML publicado, outros campos, o formato do de-para e as skills.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Equivalencia de HTML reformatado no merge e no record | concluido | npm-run-test, pbq-analyze |

## Estrategia de Testes

| Nivel | Necessario | Justificativa e casos | Suite |
| --- | --- | --- | --- |
| Unitario | nao | O comportamento e exercitado pela interface CLI. | CLI |
| Integracao | sim | Record e merge com remoto reformatado, diferenca real ainda em conflito e baseline legada. | tests/pbq-mcp.mjs |
| E2E | nao | Exige Azure Boards autenticado. | Azure Boards |

## Criterios de Conclusao

Package 1 validado com os sensores obrigatorios.