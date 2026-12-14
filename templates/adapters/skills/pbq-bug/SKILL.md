---
name: pbq-bug
description: Register and investigate observed bugs using Plan Build QA bug records.
---

# Bug

When loading task context, follow **Contexto Azure Boards** in `.plan-build-qa/OVERVIEW.md` if `.plan-build-qa/azure-devops.json` exists. Read the relevant work items through MCP alongside the local records. Without Azure configuration, use the existing local workflow.

Use this skill when the user asks to investigate an error, create or update a bug record, or run `/pbq-bug`.

Canonical bug records live under `.plan-build-qa/bugs/`.

> **Blocking rule**
> **NEVER** implement a fix, apply patches, run final validation, offer to open a spec/package, or ask whether to continue into `/pbq-implement` or `/pbq-test` from `/pbq-bug`. Record investigation, note the recommended handoff, and stop.

Before creating or editing the bug record, determine its date and name and ensure the working branch is `MAX/hotfix/YYMMDD-<slug>`. Use the date and slug from the item ID, excluding its short hexadecimal ID. Follow **Branches de specs e bugs** in `.plan-build-qa/OVERVIEW.md` to check origin and create a missing branch from the branch that is currently checked out. For read-only inspection, report branch findings without switching.

Workflow:

1. Read `.plan-build-qa/harness/README.md`.
2. Read relevant constitution files in `.plan-build-qa/constitution/`.
3. Locate an existing bug in `.plan-build-qa/bugs/` or create `.plan-build-qa/bugs/bug-YYMMDD-hex-slug/`. Generate `YYMMDD` from the current local date and `hex` as four lowercase hexadecimal characters. Legacy `bug-NNN-slug` bugs remain compatible and may be migrated by `pbq update`.
4. Create or update `.plan-build-qa/bugs/bug-YYMMDD-hex-slug/bug.md` from `.plan-build-qa/harness/templates/bug.md`.
5. Create or update `.plan-build-qa/bugs/bug-YYMMDD-hex-slug/progress.md` from `.plan-build-qa/harness/templates/bug-progress.md`.
6. Fill `Investigacao` with reproduction steps, observed behavior, expected behavior, environment, evidence, and current hypotheses.
7. **REQUIRED**: fill `## Estrategia de Testes` in `bug.md`, assessing unit, integration and e2e tests one by one. Recommend at least one regression test that reproduces the bug and fails before the fix, naming its level, scenario and target file/suite. Skipping the regression test requires an explicit justification. This is a recommendation for `/pbq-implement`; `/pbq-bug` never writes tests.
8. Stop direct execution after investigation. Do not edit product code, implement correction, apply patches, or execute final acceptance tests from `/pbq-bug`.
9. If code correction is likely needed, record the recommended handoff to `/pbq-implement` and `/pbq-test`, including the regression test from `Estrategia de Testes` as part of the fix, then stop. Do not end with a question offering to open a spec/package, forward to `/pbq-implement`, run `/pbq-test`, or continue the workflow unless the user explicitly requested that before running `/pbq-bug`.
10. Record later `Correcao` and `Teste` evidence only as references produced by `/pbq-implement` and `/pbq-test`, such as files changed, evaluation path, sensor results, and residual risk.

Bug records are for observed errors. Specs remain the place for planned product or harness evolution.

## Usage tracking

This workflow applies to Claude Code, Codex and Cursor. After creating bug.md, run `pbq usage start . --bug <bug-directory-name> --agent <claude|codex|cursor>` before investigation, selecting the agent executing the work. At the end of each investigation session run `pbq usage record . --bug <bug-directory-name>`; record inherits the agent selected at start.

Claude Code and Codex have automatic local transcript collectors. Cursor supports measured manual usage: run `pbq usage record . --bug <bug-directory-name> --agent cursor --tokens <measured-token-count>` when an actual measurement is available. Cursor selection never reads Claude Code/Codex transcripts. Without a measurement, run record without `--tokens`; usage remains `unavailable`/`null`. Never invent usage or estimate token counts from transcript length. The agent of origin is recorded separately from the measurement source (`manual` for supplied counts). `--agent auto` is the compatibility default and aggregates available Claude Code/Codex sources.

For a correction owned by a spec/package, pass `--bug <bug-directory-name> --agent <claude|codex|cursor>` to `pbq package close`; for Cursor also supply `--tokens <measured-token-count>` only when available. Only that execution segment is attributed to the bug. The dashboard combines investigation and linked corrections; the linked correction remains counted once in spec totals.
