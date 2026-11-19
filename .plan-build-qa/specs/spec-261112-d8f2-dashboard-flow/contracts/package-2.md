# Contract: Package 2

## Package
2

## Objetivo
Adicionar na linha de cada spec uma acao com prompt para analisar e avaliar suas pendencias especificas, pronto para copiar e usar no agente.

## Arquivos Permitidos
- bin/pbq.mjs
- tests/pbq-init-smoke.mjs
- README.md
- .plan-build-qa/roadmap.md
- .plan-build-qa/specs/spec-261112-d8f2-dashboard-flow/spec.md
- .plan-build-qa/specs/spec-261112-d8f2-dashboard-flow/progress.md
- .plan-build-qa/specs/spec-261112-d8f2-dashboard-flow/evaluations/package-2.md

## Arquivos Proibidos
Skills/templates, sensores/constitution, projetos externos e alteracoes preexistentes de backlog-sync e ajuda geral.

## Mudancas Permitidas
Acao em cada linha com dialog acessivel e prompt especifico, botao de copia e fallback manual se clipboard indisponivel. Prompt deriva do identificador/caminhos reais e pede analise das pendencias, evidencias, relevancia e proximos passos. Testes focados e documentacao.

## Mudancas Proibidas
Enviar o prompt a um servico externo, executar LLM, implementar automaticamente ou alterar artefatos de status a partir da acao. Alterar schema JSON existente ou comportamento de filtros/ordenacao/fluxo.

## Criterios de Aceite
1. Cada linha materializada ou apenas no roadmap tem acao Analisar pendencias, que abre o prompt da spec correspondente, inclusive depois de filtrar/ordenar.
2. Prompt inclui nome exato da spec, raiz do projeto e caminhos canonicos, orienta ler as regras e artefatos atuais e comparar com codigo/evidencias, distinguir pendencia real de falta de registro, avaliar relevancia e sugerir prioridades/proximos passos sem implementar ou encerrar packages.
3. Conteudo ausente e tratado como sem registro sem criar documentos. Prompt de uma spec nao incorpora o nome de outra.
4. Dialog permite selecionar/copiar, fecha com Escape e botao e devolve foco ao acionador. Falha/ausencia de clipboard mostra instrucao de copia manual e nunca informa sucesso falso. Seletores, filtros e ordenacao continuam funcionais.
5. Conteudo e escapado no HTML/JSON; nenhuma chamada externa ocorre ao abrir/copiar. Funciona em snapshot offline e serve. Mobile sem overflow global.
6. npm-run-test e pbq-analyze passam em verificacao independente; QA de navegador verifica dialog, selecao correta e fallback.

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| npm-run-test | global | npm run test | Regressao CLI e prompt especifico por spec |
| pbq-analyze | global | node ./bin/pbq.mjs analyze . | Coerencia do harness |

## Riscos
Clipboard pode ser negado em file:// ou permissoes do navegador. Usar texto selecionavel e mensagem manual. O prompt orienta analise atual, sem tratar o snapshot como prova de execucao.

## Rollback
Reverter apenas diff do Package 2 e regenerar snapshot. Preservar ajustes anteriores de header/menu e help.

## Observabilidade
Spec selecionada no titulo e feedback de copia por role=status.

## Duvidas Abertas
Nenhuma.
