# Contract: Package 3

## Package
3

## Objetivo
Gerar prompts de pendencias diferentes conforme etapas, status, packages e evidencias reais da spec, priorizando diagnostico em vez de revisao generica.

## Arquivos Permitidos
- bin/pbq.mjs
- tests/pbq-init-smoke.mjs
- README.md
- .plan-build-qa/roadmap.md
- .plan-build-qa/specs/spec-261112-d8f2-dashboard-flow/spec.md
- .plan-build-qa/specs/spec-261112-d8f2-dashboard-flow/progress.md
- .plan-build-qa/specs/spec-261112-d8f2-dashboard-flow/evaluations/package-3.md

## Arquivos Proibidos
Constitution/sensors, templates/skills, alteracoes preexistentes fora deste package e projetos consumidores.

## Mudancas Permitidas
Classificacao deterministica a partir do mesmo modelo de fluxo do dashboard. Incluir retrato de etapas e evidencias, foco contextual e hipoteses condicionais no prompt. Preservar dialog/copia, identidade e ausencia de chamadas externas. Testes de cenarios de estados.

## Mudancas Proibidas
Marcar pendencias como resolvidas por inferencia, modificar registros, implementar/reexecutar sensores automaticamente, chamar LLM para gerar prompt, herdar quadro atual em packages historicos.

## Criterios de Aceite
1. Nome/caminhos continuam especificos e prompts de estados diferentes da mesma spec variam em diagnostico e orientacoes, alem do nome.
2. Etapas concluidas e nao-aplicaveis ficam fora do foco de pendencias e nao sao reabertas sem evidencia contraditoria. Spec totalmente concluida/evaluation consistente gera foco sem pendencias registradas; nao exige auditoria generica.
3. Validacao do contrato pendente com contrato presente, implementacao e QA concluidos e demais etapas concluidas gera hipotese prioritaria de atualizacao do registro. Nao afirma validacao executada; pede evidencia do contract-check antes de sugerir ajuste e nao recomenda refazer implementacao/testes.
4. Implementacao em andamento/pendente, falha real de QA, sensores obrigatorios ausentes/pendentes, divergencia apenas de registro QA e roadmap pendente recebem orientacoes distintas. Evidencia negativa real tem prioridade sobre hipotese documental.
5. Sem registro nao equivale a nao executado. Evaluation Score1 consistente de package historico evita reabrir etapas antigas por ausencia de quadro individual. Divergencia de package atual exige esclarecer atribuicao antes de inferir etapas.
6. Spec apenas planejada/sem pasta ou cancelada recebe contexto adequado, sem tratar artefatos esperadamente ausentes como falha. O prompt pede reler dados atuais e confirmar hipoteses.
7. Prompt continua apenas analise/recomendacao e nunca altera estado. Escaping, dialog, copia/fallback e filtros preservados; gerar snapshot deterministico sem LLM.
8. npm-run-test e pbq-analyze passam em verificacao independente; verificar dialog com prompt contextual e copia em navegador.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Cenarios de diagnostico por estado e regressao |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Riscos
Status concluido do progress e declaracao, evaluation e registro de sensores; ambos podem estar desatualizados. Hipoteses documentais nao comprovam execucao. O prompt deve pedir conferencia atual e considerar contradicoes sem refazer trabalho por rotina.

## Rollback
Reverter somente helper/diagnostico e testes/documentacao deste package, mantendo dialog do Package 2. Regenerar snapshot.

## Observabilidade
Prompt identifica status/fonte por etapa e motivo de cada foco contextual.

## Duvidas Abertas
Nenhuma.
