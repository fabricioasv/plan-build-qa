---
name: pbq-spec
description: Create, update, inspect, or continue a Plan Build QA spec and package contract.
---

# Spec

When loading task context, follow **Contexto Azure Boards** in `.plan-build-qa/OVERVIEW.md` if `.plan-build-qa/azure-devops.json` exists. Read the relevant work items through MCP alongside the local records. Without Azure configuration, use the existing local workflow.

Use this skill when the user asks to create, update, inspect, continue, split, or finalize a Plan Build QA spec.

With Azure Boards configured, after creating or editing a spec, its progress or roadmap row, run `pbq azure-links pending <spec-id>` before reporting the edit complete. For an edited contract also mark `<spec-id>/package-N`. This records sync status separately from the spec's lifecycle. Keep the work item ID for the next merge.

Canonical harness files live under `.plan-build-qa/`.

> **Blocking rule**
> **STOP** before implementation if the spec has no objective acceptance criteria, package boundary, rollback note, or required sensors.

Before creating or editing the spec record, determine its date and name and ensure the working branch is `MAX/feature/YYMMDD-<slug>`. Use the date and slug from the item ID, excluding its short hexadecimal ID. Follow **Branches de specs e bugs** in `.plan-build-qa/OVERVIEW.md` to check origin and create a missing branch from the branch that is currently checked out. For read-only inspection, report branch findings without switching.

Workflow:

1. Read `.plan-build-qa/harness/README.md`.
2. Read relevant constitution files in `.plan-build-qa/constitution/`.
3. Read `.plan-build-qa/roadmap.md`.
4. If a spec already exists, read `.plan-build-qa/specs/<spec>/spec.md` and `progress.md`.
5. For a new spec, create `.plan-build-qa/specs/spec-YYMMDD-hex-name/` using templates from `.plan-build-qa/harness/templates/`. Generate `YYMMDD` from the current local date and `hex` as four lowercase hexadecimal characters. Legacy `spec-NNN-name` specs remain compatible and may be migrated by `pbq update`.
6. **REQUIRED**: when creating a spec, fill `## Estrategia de Testes` in `spec.md`, assessing unit, integration and e2e tests one by one: `sim` with cases and target file/suite, or `nao` with an objective justification. Never leave a level blank.
7. **REQUIRED**: when creating a spec, update `.plan-build-qa/roadmap.md` with status `em andamento`.
8. **REQUIRED**: when finalizing a spec, update `.plan-build-qa/roadmap.md` with status `concluido`, date, and evidence.
9. Create or update `contracts/package-N.md` for the next small, reversible, verifiable package. **REQUIRED**: carry the tests marked `sim` in `Estrategia de Testes` into the contract's `## Testes Planejados` and `## Criterios de Aceite`, and make sure a required sensor runs them.
10. **REQUIRED**: after creating or updating a contract, invoke the `pbq-test` skill in `contract-check` mode (stage 2 of the pipeline) to validate that the contract is well-formed, has objective acceptance criteria, and names sensors registered in `sensors.json`. When invoked automatically, `pbq-test` runs as a fresh-context subagent. This can be skipped only with an explicit, documented `skip test`.
11. Keep implementation out of this command unless the user explicitly asks to implement.
12. **REQUIRED**: make acceptance criteria and required sensors objective.
13. For specs where hooks should block (not just warn), add `Enforcement: blocking` to `spec.md`. Default is `advisory` (hooks are early-warning only, never block).

Every new package contract must have an explicit `Estado: planejado` line. Update it when the package starts, is blocked, is cancelled or passes acceptance. Use the same state in the spec package table.

## Sensor scope in contracts

When writing `## Sensores Obrigatorios`, choose scope explicitly:

- `Scope: global` for reusable project invariants already registered in `.plan-build-qa/sensors.json`.
- `Scope: local` or `Scope: package` for checks specific to this package. Local sensors must include `Comando` and `Motivo`; they are executed/evidenced through the package evaluation and are not added to `sensors.json`.

Use a table with `Sensor`, `Scope`, `Tier`, `Comando`, and `Motivo`. Promotion local -> global requires an explicit later decision with `pbq sensor add --scope global` or equivalent registry edit.

Prefer a short contract for small changes. Require a formal spec and contract for medium or large changes.

This skill owns stages 1 (`pbq-spec`) and 2 (`contract (validacao)`) of the harness pipeline `1. spec` -> `2. contract (validacao)` -> `3. implement` -> `4. test/qa` -> `5. roadmap`. Verification stays in `pbq-test`, kept separate from `pbq-implement`.
