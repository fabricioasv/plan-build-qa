---
name: backlog-sync
description: Archive user-selected planned specs and obsolete bugs to an external tracker through a working MCP connection.
---

# Backlog Sync

Use this skill when the user asks to archive old backlog to an external tracker, clean up specs that were never started, retire a bug that no longer matters, or run `/backlog-sync`. This optional utility is one-way: selected local backlog is recorded in an external tracker and then marked archived locally. It is not a package pipeline stage.

Canonical local sources: `.plan-build-qa/roadmap.md` (specs with `Status: planejado`) and `.plan-build-qa/bugs/` (bugs the user decides to retire). Active bugs remain local and active.

> **Blocking rules**
> **NEVER** create a new active feature, task, or bug in the tracker from this skill. An archival record for an existing local item is permitted only after item-by-item user confirmation.
> **NEVER** delete a spec or bug folder from disk; preserve its investigation and decision history.
> **NEVER** write to the external tracker without explicit, item-by-item user confirmation of the candidates to archive.
> **NEVER** mark a local item archived/cancelled until a real MCP tracker write returns its id/link.
> **NEVER** sync an active bug or continuously mirror implementation status through this skill.

## Workflow

1. Before listing candidates, check whether this session exposes a tracker MCP with a work-item write tool. If it exposes a safe read tool, call it to confirm that the connection works. Do not perform a test write. A configuration file alone does not prove that the MCP works.
2. If the tracker MCP is missing or not usable, stop. Report only that the MCP is unavailable in this session and direct the user to **`.plan-build-qa/OVERVIEW.md` → “Configurar o backlog-sync”**. Do not include setup commands, configuration snippets, or authentication instructions in the skill response. Do not use another route to write to the tracker.
3. Identify the destination project in the connected tracker. If it is not known, ask the user to choose it; do not infer it from the repository name. Confirm access with the MCP before any write.
4. Read `.plan-build-qa/roadmap.md` and list every `planejado` spec row as a candidate. Read `.plan-build-qa/bugs/` and list bug records only as candidates; ask the user which bugs are no longer worth investigating or fixing. Never infer that a bug is obsolete from its age or status. Exclude active bugs.
5. Present candidates and obtain **explicit, item-by-item confirmation** of which specs and bugs to archive. Do not assume “all.” If the user already confirmed specific items in the current conversation, use that confirmation without asking again.
6. For each confirmed item, check its local status/reference and, where the MCP supports it, look for an existing corresponding record in the confirmed destination project. Avoid duplicates. Use the MCP work-item write tool with the confirmed project to create an archival record or update the matching record. Derive the title from the local name and summarize `spec.md`/`bug.md` (objective, context, and why the user is archiving it). Do not create an active backlog item.
7. **Only after the MCP confirms success with an id/link**, update the local record:
   - Spec: in `.plan-build-qa/roadmap.md`, set `Status` to `cancelado` and record tracker link/id plus date in `Evidencia`.
   - Bug: update `bug.md`/`progress.md` with the same reference and archive decision, preserving `Investigacao` history.
8. Never delete a local spec or bug folder. Report every archived item with tracker id/link and list everything still pending, including unconfirmed items and write failures.
