# Agent Instructions

<!-- PBQ-HARNESS-START -->
## Harness Engineering

Este repositorio possui um harness em `.plan-build-qa/`.

Para mudancas medias ou grandes:
1. criar ou localizar uma spec em `.plan-build-qa/specs/`
2. trabalhar contra um contrato em `contracts/package-N.md`
3. rodar sensores obrigatorios
4. registrar resultado em `progress.md` e `evaluations/package-N.md`

Mudancas pequenas podem usar contrato inline, desde que respeitem `.plan-build-qa/constitution/` e os sensores aplicaveis.

Com Azure Boards configurado em `.plan-build-qa/azure-devops.json`, ao criar ou alterar uma spec, seu progresso ou sua linha no roadmap, execute `pbq azure-links pending <spec-id>` antes de concluir a edicao. Para contratos ou bugs alterados, use a chave `<spec-id>/package-N` ou `<bug-id>`. O de-para registra a pendencia e preserva o ID. Use `pbq-backlog-sync` para mesclar a revisao no work item vinculado.
<!-- PBQ-HARNESS-END -->
