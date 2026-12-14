---
name: pbq-retro
description: Review Plan Build QA harness history and recommend whether to revise, extend, or drop parts of the harness.
---

# Retro

When loading task context, follow **Contexto Azure Boards** in `.plan-build-qa/OVERVIEW.md` if `.plan-build-qa/azure-devops.json` exists. Read the relevant work items through MCP alongside the local records. Without Azure configuration, use the existing local workflow.

Use this skill when the user asks to run a retrospective on the harness itself, review whether the pipeline/constitution/sensors still fit, or run `/pbq-retro`. This is stage 4 of the developer-facing flow (`pbq-spec` -> `pbq-implement` -> `pbq-test` -> `pbq-retro`), separate from the harness's own 5-stage package pipeline.

Canonical evidence lives under `.plan-build-qa/roadmap.md`, `.plan-build-qa/specs/*/evaluations/*.md`, and `pbq analyze --strict` output.

> **Blocking rule**
> **NEVER** edit `.plan-build-qa/constitution/`, `.plan-build-qa/sensors.json`, or harness templates directly from `/pbq-retro`. Produce a recommendation only; applying it goes through the `pbq-constitution` or `pbq-sensor` skill, as a separate, explicit step.

Workflow:

1. Read `.plan-build-qa/harness/README.md`.
2. Read all files in `.plan-build-qa/constitution/`.
3. Read `.plan-build-qa/roadmap.md`, focusing on the "Decisoes De Roadmap" log and recurring patterns (specs opened to fix a gap the harness itself created, specs that stalled, specs marked `em andamento` for a long time without progress).
4. Read recent `evaluations/*.md` across specs (prioritize the last few closed specs) looking for repeated non-blocking risks, repeated bypasses (`skip test`), or sensors that are frequently `pendente`/`falhou` without being promoted to a real fix.
5. Run `node ./bin/pbq.mjs analyze . --strict` and read the violations/warnings, treating recurring warnings as candidate signal, not noise.
6. For each candidate finding, classify it as one of: **revisar** (a rule or template is ambiguous or has drifted from practice), **incrementar** (a gap exists — missing sensor, missing rule, missing skill), or **excluir** (a rule, template, or artifact is ceremony that produces no verifiable evidence and is not being used).
7. Prefer findings backed by objective evidence (repeated evaluation risk entries, repeated `pbq analyze` warnings, roadmap decisions that reference the same recurring problem) over subjective impressions.
8. **REQUIRED**: present findings as a list, each with: the artifact affected, the classification (revisar/incrementar/excluir), the evidence that supports it, and the recommended next step (e.g. "abrir `/pbq-constitution` para ajustar `testing.md`", "abrir `/pbq-sensor add` para cadastrar X", "abrir `/pbq-spec` para remover Y").
9. Do not apply any of the recommendations yourself. Stop after presenting the list, the same way `/pbq-bug` stops after investigation.

`/pbq-retro` is a review of the harness's own effectiveness, not of the product code being built with it. If the user wants to change constitution rules, sensors, or templates based on a `/pbq-retro` finding, hand off explicitly to `/pbq-constitution`, `/pbq-sensor`, or `/pbq-spec`.
