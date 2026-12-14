---
name: pbq-create-skill
description: Create a project custom skill named pbq-<name>-custom with full content in the primary agent and references in the other agents.
---

# Create Skill PBQ

Use `/pbq-create-skill <goal>` (Codex: `$pbq-create-skill <goal>`) when the user wants a new project-specific skill, or a project variation of a PBQ skill (for example `pbq-intent-sgn-custom`).

> **Blocking rule**
> **NEVER** write or edit the reference copies of the other agents by hand. Only `pbq skill create` and `pbq skill sync` write them, so `pbq update` keeps recognizing them as references.
> **NEVER** create a skill whose name lacks the prefix `pbq-` or suffix `-custom`, and never edit a PBQ skill to customize it. The `-custom` suffix is reserved for the project; PBQ never ships a skill with it.
>
> `pbq update` may adjust a `-custom` skill (frontmatter of references, new primary agent, references for newly selected agents) but never deletes its files.

Workflow:

1. Clarify the goal, the trigger (when the agent should use the skill), the inputs and the expected output. Read related PBQ skills and `.plan-build-qa/constitution/` before drafting. For a variation of a PBQ skill, tell the new skill to follow the installed PBQ skill by name for the shared steps instead of copying its content.
2. Propose the name in lowercase kebab-case: `pbq-<domain-or-verb>[-<qualifier>]-custom`, such as `pbq-intent-sgn-custom` or `pbq-release-notes-custom`. Confirm it with the user when it was not given.
3. Write the description as a single line that says what the skill does and when to use it. Agents match requests against this line.
4. From the repository root run `pbq skill create <name> --description "<description>"`. Use `--dry-run` first when the user wants a preview. The CLI reads the agent order from `.plan-build-qa/manifest.json`, writes the full skill in the first agent and references in the others, and prints the primary path.
   - If the skill already exists, edit its primary file instead.
   - If the manifest has no agents, ask the user to run `pbq update . --agents <claude,codex,cursor>` and stop.
5. Replace the TODO sections only in the primary file printed by the CLI: when to use, a numbered workflow, blocking rules and the result reported to the user. Keep `name` unchanged. Put auxiliary files in a `<name>/` folder beside the primary file (`.agents/skills/<name>/<name>/`, `.claude/skills/<name>/<name>/` or `.cursor/commands/<name>/`) and reference them as `<name>/<file>`, so the links keep working when another agent becomes the primary.
6. If the skill depends on an MCP server, name the server and the tools it uses in a `## Dependencias` section of the primary file. Register the server in the configuration of each selected agent (`.mcp.json` for Claude Code, `.codex/config.toml` for Codex, `.cursor/mcp.json` for Cursor) as its own entry. Never edit or reuse the `pbq-azure-devops` entry or the `# BEGIN PBQ Azure DevOps` block: `pbq update` manages only that entry and preserves every other server. Never write tokens or secrets in these files; reference environment variables instead.
7. If you change the frontmatter of the primary file later, run `pbq skill sync` so the references receive it. Body edits need no sync.
8. Treat the new skill as a small change with an inline contract unless it also changes harness code or sensors. Report the skill name, primary path, reference paths and how to invoke it in each agent.
