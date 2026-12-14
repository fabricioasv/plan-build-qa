# Constitution: Testing

## Estrategia

> **Regra de bloqueio**
> **NUNCA** declare uma mudanca concluida sem evidencia dos sensores obrigatorios.

- Sensores computacionais valem mais que julgamento subjetivo do agente.
- Todo package deve listar sensores obrigatorios antes da implementacao.
- Se um sensor nao puder rodar, registre motivo, evidencia e risco residual em `progress.md` e na evaluation.
- `.plan-build-qa/sensors.json` e o registry de sensores globais reutilizaveis.

## Escopo local/global

- Sensor global: fica em `.plan-build-qa/sensors.json`, pode ser reutilizado por qualquer contrato e deve ser adicionado com `pbq sensor add --scope global` ou edicao equivalente.
- Sensor local: vive no `contracts/package-N.md` e na `evaluations/package-N.md` do package, com `Scope: local` ou `Scope: package`, comando preenchido e motivo objetivo.
- Sensor local obrigatorio tambem passa pelo gate: ele deve aparecer na evaluation e precisa ter status `passou` para `Score: 1`.
- Promocao local -> global e decisao explicita. Nao promova checks historicos, temporarios ou especificos de um package para o registry global sem novo motivo reutilizavel.

## Modelo de Gatilho-por-Evento (campo `on`)

Cada sensor declara **quando** deve rodar via o campo `on` (array de gatilhos):

- **`edit`** — roda ao editar arquivos (hook PostToolUse); reservado para checks rapidos e read-only.
- **`commit`** — roda no pre-commit (hooks advisory); lint/typecheck/unit tests.
- **`close`** — roda no gate de aceite `pbq package close`; todos os sensores de validacao.
- **`manual`** — so sob invocacao explicita.

Exemplo de sensor:
```json
{ "name": "unit-tests", "on": ["commit","close"], "command": "npm test", ... }
```

## Hooks Advisory vs Gate Bloqueante

Os hooks (`pbq guard --event commit` no pre-commit, `pbq guard --event edit` no PostToolUse) sao
**early-warning nao-bloqueantes por default**. Eles surfam problemas cedo mas nao bloqueiam o fluxo.

O gate bloqueante autoritativo e o `pbq package close` (event `close`). Nenhuma etapa avanca com
sensor obrigatorio `falhou` ou `pendente` no gate.

### Flag Enforcement por-spec

A linha `Enforcement: blocking` em `spec.md` torna os hooks bloqueantes para aquela spec:
```
Enforcement: blocking   # hooks que falham bloqueiam (exit 1)
Enforcement: advisory   # default — hooks sempre exit 0
```

Regras (`pbq guard` resolve a spec ativa nesta ordem):
1. Exatamente 1 spec `em andamento`: usa o `Enforcement` dela.
2. Mais de 1 spec `em andamento` e `--path <arquivo>` informado: se o arquivo casar com `Arquivos Permitidos` de exatamente uma das specs ativas, usa o `Enforcement` dela.
3. Qualquer outro caso (0 specs ativas, sem `--path`, ou mais de uma spec casando): `advisory` (seguro por default).

## Avaliacao de Testes Automatizados

- Toda spec e todo bug preenchem `Estrategia de Testes`, avaliando testes unitarios, de integracao e e2e nivel a nivel: `sim` com cenario e local, ou `nao` com justificativa objetiva.
- Todo bug recomenda ao menos um teste de regressao que reproduza o erro e falhe antes da correcao. Dispensa exige justificativa explicita no `bug.md`.
- Testes marcados como `sim` entram em `Testes Planejados` e `Criterios de Aceite` do contrato e sao executados por um sensor obrigatorio.

## Verificacao Independente

O trabalho segue um pipeline de 5 etapas distintas:

1. **spec** - `spec.md` criada/atualizada.
2. **contract (validacao)** - contrato criado e validado pela skill `pbq-test` em modo `contract-check`.
3. **implement** - codigo escrito contra o contrato. `implement` **nao** roda sensores.
4. **test/qa** - skill `pbq-test` em modo `acceptance-check` valida o contrato sobre o codigo e roda os sensores obrigatorios.
5. **roadmap** - status/evidencia atualizados.

Regras:

- A skill `pbq-test` e o **unico ponto de verificacao** do harness. `implement` (etapa 3) e `test/qa` (etapa 4) sao etapas separadas.
- Quando acionada automaticamente a partir de `pbq-spec` (etapa 2) ou `pbq-implement` (etapa 4), `pbq-test` roda como **subagente de contexto fresco**, carregando spec, contrato e numero do package do disco, sem herdar suposicoes de quem implementou.
- A verificacao e **bloqueante**: nenhuma etapa avanca com sensor obrigatorio `falhou` ou `pendente`.
- O bypass manual (`skip test`) e raro, deve ser documentado em `progress.md`, e nunca conta como gate aprovado.

## Quando Rodar

- Hooks (early-warning): `pbq guard --event commit` no pre-commit, `pbq guard --event edit` no PostToolUse.
- Gate de package: `pbq package close . --spec <spec> --package <N>`.
- Runners diretos (deprecated, use pbq guard): `.plan-build-qa/harness/scripts/run-commit.ps1` ou `.sh`.

## Criterio Minimo de Validacao

- Todos os sensores obrigatorios do contrato passaram.
- Falhas conhecidas foram registradas com evidencia.
- Nenhum teste foi removido, ignorado ou relaxado sem justificativa no contrato.
- A evaluation do package recebeu Score 1 apenas se nao houver violacao critica e nenhum sensor obrigatorio pendente.

## Testes Pendentes ou Impossiveis

- Nao declare sucesso pleno com sensor pendente.
- Marque Score 0 quando um sensor obrigatorio nao executou.
- Transforme pendencias recorrentes em sensores computacionais ou regras do harness.
