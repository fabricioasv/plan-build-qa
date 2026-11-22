# Contract: Package N

> **Regra de bloqueio**
> **PARE** se este contrato nao delimitar objetivo, arquivos permitidos, mudancas permitidas, criterios de aceite e sensores obrigatorios.

Estado: planejado

## Package

## Objetivo

## Arquivos Permitidos

**OBRIGATORIO** listar caminhos especificos. Evite escopos amplos como `src/**` sem justificativa objetiva.

## Arquivos Proibidos

## Mudancas Permitidas

## Mudancas Proibidas

**NUNCA** inclua refactor amplo, mudanca funcional extra ou ajuste de teste fora do objetivo deste package.

## Criterios de Aceite

**OBRIGATORIO** definir criterios objetivos e verificaveis. Criterios subjetivos como "melhorar", "organizar" ou "otimizar" precisam de evidencia mensuravel.

## Sensores Obrigatorios

**OBRIGATORIO** listar sensores por nome, escopo, comando e motivo.

Use `Scope: global` quando o sensor existir em `.plan-build-qa/sensors.json` e for reutilizavel por outros packages.
Use `Scope: local` ou `Scope: package` quando o sensor for especifico deste package; nesse caso `Comando` e `Motivo` sao obrigatorios.

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| <nome-global> | global |  | Invariante reutilizavel ja cadastrado em sensors.json |
| <nome-local> | local | `<comando que falha com exit != 0>` | Check especifico deste package |

Se um sensor global ainda nao existir, registre como criar via `pbq sensor add --scope global`.
Nao cadastre sensor local em `.plan-build-qa/sensors.json`; mantenha-o neste contrato e na evaluation.

## Testes Planejados

**OBRIGATORIO** listar os testes unitarios, de integracao e e2e que este package cria ou altera, conforme `Estrategia de Testes` da spec ou do bug. Para bug, inclua o teste de regressao que reproduz o erro. Se nenhum teste for criado, justifique.

## Riscos

## Rollback

**OBRIGATORIO** descrever como desfazer este package.

## Observabilidade

## Duvidas Abertas

**PARE** se houver duvida aberta que possa alterar escopo, arquivos permitidos, criterio de aceite ou sensor obrigatorio.
