# Spec: Diagnostico de MCP no backlog-sync

Spec ID: 261002-a4c2

## Objetivo

Fazer a skill `backlog-sync` verificar a capacidade real do tracker antes de preparar o arquivamento e orientar a configuracao do MCP quando estiver ausente ou indisponivel.

## Contexto

No MAX, a skill listou candidatos, mas nao conseguiu arquivar porque a sessao nao tinha MCP de tracker. A orientacao final nao continha uma configuracao aplicavel. Bugs ativos devem permanecer locais; somente bugs escolhidos para arquivamento entram no fluxo.

## Escopo

- Validar inicialmente se existe um MCP de tracker utilizavel na sessao, sem escrita de teste.
- Orientar configuracao local do Azure DevOps MCP por cliente, sem presumir que um arquivo de configuracao garante conexao.
- Preservar confirmacao item a item, referencias externas, registros locais e exclusao dos bugs ativos.
- Eliminar a ambiguidade entre criar um registro de arquivamento e criar trabalho ativo novo.

## Fora de Escopo

- Configurar credenciais ou MCP no ambiente de um projeto consumidor.
- Sincronizar bugs ativos ou manter status espelhado.
- Criar comando novo no CLI do PBQ.

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Atualizar skill, copias e verificacao de instalacao | concluido | pbq-analyze, npm-run-test |
| 2 | Detalhar autenticacao e projeto Azure DevOps nos exemplos e no preflight | concluido | pbq-analyze, npm-run-test |
| 3 | Simplificar skill e mover configuracao para OVERVIEW dos tres agentes | concluido | pbq-analyze, npm-run-test |

## Riscos

- Instrucoes de MCP variam por cliente e versao; exemplos devem ser identificados por cliente e validados pela ferramenta real.
- A skill nao pode confundir registro de arquivamento com item de trabalho ativo.

## Sensores Esperados

`pbq-analyze` e `npm-run-test`.

## Criterios de Conclusao

- O preflight informa apenas se o MCP de tracker esta utilizavel; em caso negativo, aponta para o OVERVIEW.
- O fallback da skill aponta para o OVERVIEW, que fornece exemplos de configuracao local, autenticacao e projeto para os agentes suportados.
- A skill apenas verifica disponibilidade do MCP e aponta para `OVERVIEW.md` se falhar; o guia concentra as instrucoes de configuracao para Claude, Codex e Cursor.
- Bugs ativos ficam fora do escopo; bugs arquivados exigem confirmacao individual e retorno real do tracker antes da alteracao local.
- As copias da skill sao identicas e os sensores obrigatorios passam.

## Enforcement

Enforcement: advisory
