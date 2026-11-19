# Acceptance review independente: Packages 1-4

Data: 2026-11-19
Modo: skill test / acceptance-check

Package 4 aprovado. Leitura independente do contrato, codigo, README e testes nao encontrou violacao critica dos criterios de aceite.

Evidencia:
- `node tests/pbq-usage.mjs`: exit 0 apos correcao do sensor da fixture. A primeira execucao falhou porque a fixture nao possuia sensores; o gate de producao foi preservado.
- `node bin/pbq.mjs package close . --spec spec-261118-5dd7-consumo-tokens-tempo --package 4`: exit 0, Score 1.
- `evaluations/package-4.md`: npm-run-test passou exit 0 (pbq-init-smoke e pbq-usage); pbq-analyze passou exit 0, 0 violacoes e 38 warnings preexistentes de coerencia.
- Fixture Codex verifica cumulativos, cache, duplicatas, janela, cwd/subdiretorios e fonte ausente; casos de bugs verificam investigacao, vinculo por segmento e totais sem duplicacao.
- Historico verifica duas vigencias, fronteira UTC, reprecificacao derivada, custo legado/explicito preservado, endedAt e entradas invalidas. README documenta unidade por token e limite de atribuicao por janela.
- Ajuste final de calculateTokenCost (arredondamento somente da soma do segmento) presente no codigo validado pela suite do gate.

Packages 1-3: contratos e evaluations relidos. As evaluations historicas possuem Score 1 e ambos sensores obrigatorios passaram. A suite completa atual exercita criterios de inicio/idempotencia, coleta Claude, ausencia de fonte, manual, custo explicito, totais/final, dashboard JSON/HTML, segmentos incrementais, exclusao entre specs e contract check por caminho (tests/pbq-init-smoke.mjs:1657-1811). Esta evidencia compartilhada e a revisao atual encerram a pendencia de revisao independente sem reexecutar gates antigos. A reprecificacao de history e extensao expressamente aprovada no package 4; custos explicitos continuam preservados.

Risco residual documentado: sessoes paralelas no mesmo repositorio sao atribuidas ao primeiro fechamento de janela, sem atribuicao por prompt. Sem fonte ou preco nao ha consumo/custo inventado.
