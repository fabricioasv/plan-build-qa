# Bug: <titulo>

## Resumo

Descreva o erro observado em uma frase verificavel.

## Estado

Use um destes estados: `investigando`, `encaminhado`, `resolvido`, `bloqueado`, `cancelado`.

## Investigacao

Registre:

- comportamento observado
- comportamento esperado
- passos objetivos para reproduzir
- ambiente ou pre-condicoes relevantes
- evidencias coletadas, como logs, saidas de comando, screenshots ou links internos
- causa provavel ou hipoteses ainda abertas

## Estrategia de Testes

Avaliacao feita durante a investigacao como recomendacao para `/pbq-implement`; `/pbq-bug` nao escreve testes.

**OBRIGATORIO** recomendar ao menos um teste de regressao que reproduza o bug e falhe antes da correcao. Dispensar o teste de regressao exige justificativa explicita (por exemplo: erro de ambiente/configuracao sem codigo testavel).

| Nivel | Necessario | Justificativa | Cenario de regressao | Local/Suite |
| --- | --- | --- | --- | --- |
| Unitario | sim/nao |  |  |  |
| Integracao | sim/nao |  |  |  |
| E2E | sim/nao |  |  |  |

## Correcao

Registro posterior, preenchido a partir de `/pbq-implement` quando houver correcao:

- causa confirmada
- arquivos alterados
- spec/package responsavel
- mudanca aplicada por `/pbq-implement`
- limites da correcao
- rollback

## Teste

Registro posterior, preenchido a partir de `/pbq-test` quando houver validacao:

- evaluation relacionada
- sensores ou comandos executados por `/pbq-test`
- resultado de cada sensor
- evidencia objetiva do resultado
- risco residual, se houver

## Fora de Escopo

Liste explicitamente problemas relacionados que nao serao corrigidos neste bug.

## Links

- Spec relacionada:
- PR/commit:
- Evidencias externas:
