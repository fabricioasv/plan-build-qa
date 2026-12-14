import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { parse } from "smol-toml";

const root = await mkdtemp(path.join(os.tmpdir(), "pbq-mcp-"));
const cli = path.resolve("bin/pbq.mjs");
const settings = ".plan-build-qa/azure-devops.json";
const files = [".mcp.json", ".codex/config.toml", ".cursor/mcp.json"];
const server = "pbq-azure-devops";
const flags = ["--mcp", "azure-devops"];
const config = { organization: "contoso", project: "Produto Digital", authentication: "pat",
  specType: "Feature", packageType: "Product Backlog Item", bugType: "Bug" };
const mapFile = ".plan-build-qa/azure-links.json";
const secret = "fixture-not-for-serialization";
const read = (file) => readFile(path.join(root, file), "utf8");
const write = (file, content) => writeFile(path.join(root, file), content);
const installed = (file) => existsSync(path.join(root, file));

function run(command, agents, args = [], success = true) {
  const selection = agents ? ["--agents", agents] : ["--no-agent-integration"];
  const result = spawnSync(process.execPath, [cli, command, root, ...selection, ...args], {
    encoding: "utf8", env: { ...process.env, ADO_MCP_AUTH_TOKEN: secret }
  });
  const output = result.stdout + result.stderr;
  assert.equal(result.status === 0, success, output);
  assert.ok(!output.includes(secret));
  return output;
}

function links(args, success = true, payload) {
  const result = spawnSync(process.execPath, [cli, "azure-links", ...args], {
    cwd: root, encoding: "utf8", input: payload && JSON.stringify(payload)
  });
  assert.equal(result.status === 0, success, result.stderr || result.stdout);
  return result.stdout;
}

try {
  run("init", null, flags, false);
  run("init", "cursor", ["--mcp", "unsupported"], false);
  run("init", "claude", [...flags, "--dry-run"], false);
  assert.ok(!installed(".plan-build-qa"));
  run("init", "claude");
  assert.ok(files.every((file) => !installed(file)));
  assert.ok(installed(".claude/skills/pbq-intent/SKILL.md"));
  const ruleFiles = ["AGENTS.md", "CLAUDE.md"];
  for (const name of ruleFiles) {
    assert.match(await read(name), /azure-links pending/);
    await write(name, "Local header\r\n<!-- PBQ-HARNESS-START -->\r\nCustom rule\r\n<!-- PBQ-HARNESS-END -->\r\nLocal footer\r\n");
  }
  run("update", "claude", ["--dry-run"]);
  assert.doesNotMatch(await read("CLAUDE.md"), /azure-links pending/);
  run("update", "claude");
  run("update", "claude");
  for (const name of ruleFiles) {
    const doc = await read(name);
    assert.match(doc, /^Local header\r\n/);
    assert.match(doc, /Custom rule\r\n/);
    assert.match(doc, /Local footer\r\n$/);
    assert.equal(doc.split("azure-links pending").length, 2);
  }
  for (const flag of ["--ado-org", "--ado-project"]) {
    assert.match(run("update", "claude", [...flags, flag, "legacy"], false), /azure-devops.json/);
  }
  assert.match(run("update", "claude", flags, false), /organization, project, packageType/);
  const scaffold = JSON.parse(await read(settings));
  assert.equal(scaffold.organization, "");
  assert.equal(scaffold.packageStates.planejado, "New");
  assert.equal(scaffold.specStates.concluido, "Done");
  assert.equal(scaffold.bugStates.resolvido, "Done");
  assert.equal(scaffold.packageHoursField, "");
  assert.equal(scaffold.packageTokensField, "");
  assert.equal(scaffold.packageEstimateSourceField, "");
  await write(settings, "{}");
  const diagnostic = run("update", "claude", flags, false);
  for (const field of Object.keys(config)) assert.ok(diagnostic.includes(field));
  assert.equal(await read(settings), "{}");
  assert.ok(!installed(mapFile) && files.every((file) => !installed(file)));
  await write(settings, JSON.stringify(config));
  for (const field of ["packageHoursField", "packageTokensField", "packageEstimateSourceField"]) {
    await write(settings, JSON.stringify({ ...config, [field]: " Horas ou tokens " }));
    run("update", "claude", [...flags, "--dry-run"]);
  }
  await write(settings, JSON.stringify(config));
  await write(files[0], '{"mcpServers":{"other":{"command":"keep"}}}');
  await mkdir(path.join(root, ".codex"), { recursive: true });
  const toml = '# custom\n[mcp_servers.other]\ncommand = "keep"\n';
  await write(files[1], toml);
  run("update", "claude,codex,cursor", flags);
  const snapshot = await Promise.all([...files, settings].map(read));
  assert.ok(snapshot.every((source) => !source.includes(secret)));
  const claude = JSON.parse(snapshot[0]).mcpServers;
  const codex = parse(snapshot[1]).mcp_servers;
  const cursor = JSON.parse(snapshot[2]).mcpServers;
  for (const entry of [claude[server], codex[server], cursor[server]]) {
    assert.equal(entry.command, "node");
    assert.equal(entry.args.at(-1), "contoso");
    assert.match(entry.args[1], /Buffer.from\(":" \+ pat/);
    assert.equal(entry.env.ado_mcp_project, "Produto Digital");
  }
  assert.equal(claude.other.command, "keep");
  assert.ok(snapshot[1].startsWith(toml));
  assert.equal(claude[server].env.ADO_MCP_AUTH_TOKEN, "${ADO_MCP_AUTH_TOKEN}");
  assert.deepEqual(codex[server].env_vars, ["ADO_MCP_AUTH_TOKEN"]);
  assert.equal(cursor[server].env.ADO_MCP_AUTH_TOKEN, "${env:ADO_MCP_AUTH_TOKEN}");
  const skill = await read(".claude/skills/pbq-backlog-sync/SKILL.md");
  const intent = await read(".claude/skills/pbq-intent/SKILL.md");
  assert.match(intent, /exactly `Feature` or `Bug`/);
  assert.match(intent, /--apply --id <spec-id>/);
  for (const adapter of [".agents/skills/pbq-intent/SKILL.md", ".cursor/commands/pbq-intent.md"]) {
    assert.match(await read(adapter), /\.claude\/skills\/pbq-intent\/SKILL\.md/);
  }
  for (const term of ["roadmap.md", "bug.md", "sourceId", "zero writes", "--apply", "Never retry a create blindly"]) {
    assert.ok(skill.includes(term), term);
  }
  for (const adapter of [".agents/skills/pbq-backlog-sync/SKILL.md", ".cursor/commands/pbq-backlog-sync.md"]) {
    assert.match(await read(adapter), /\.claude\/skills\/pbq-backlog-sync/);
  }
  for (const name of ["spec", "bug", "implement", "roadmap", "test", "sensor", "constitution", "analyze", "retro"]) {
    assert.match(await read(`.claude/skills/pbq-${name}/SKILL.md`), /Contexto Azure Boards/);
    assert.doesNotMatch(await read(`.agents/skills/pbq-${name}/SKILL.md`), /Contexto Azure Boards/);
  }
  for (const term of ["packageType", "Azure Parent", "contracts/package-N.md", "--archive", "azure-links record"]) assert.ok(skill.includes(term), term);

  const legacy = ".claude/skills/roadmap-sync/SKILL.md";
  const manifestPath = ".plan-build-qa/manifest.json";
  const manifest = JSON.parse(await read(manifestPath));
  const old = "# formerly managed";
  await mkdir(path.dirname(path.join(root, legacy)), { recursive: true });
  await write(legacy, old);
  manifest.files[legacy] = { sha256: createHash("sha256").update(old).digest("hex") };
  await write(manifestPath, JSON.stringify(manifest));
  const scope = JSON.parse(links(["list"])).scope;
  const items = { "spec-001-feature": 101, "spec-001-feature/package-1": 103, "bug-002-fix": 102 };
  for (const [key, id] of Object.entries(items)) links(["record", key, String(id), scope]);
  const previousMap = await read(mapFile);
  links(["record", "bug-002-fix", "102", scope]);
  links(["record", "bug-002-fix", "101", scope], false);
  links(["record", "bug-003-other", "102", scope], false);
  assert.deepEqual(JSON.parse(links(["list"])).items, items);
  run("update", "claude,codex,cursor");
  assert.ok(!installed(legacy) && !installed(".agents/skills/roadmap-sync/SKILL.md"));
  assert.equal(await read(mapFile), previousMap);
  run("update", "codex", [...flags, "--ado-auth", "interactive", "--dry-run"]);
  assert.deepEqual(await Promise.all([...files, settings].map(read)), snapshot);
  const conflict = snapshot[1].replace('ado_mcp_project = "Produto Digital"', 'ado_mcp_project = "Custom"');
  await write(files[1], conflict);
  run("update", "claude,codex,cursor", [...flags, "--ado-auth", "interactive"], false);
  assert.equal(await read(files[0]), snapshot[0]);
  assert.equal(await read(settings), snapshot[3]);
  await write(files[1], snapshot[1]);
  await write(settings, JSON.stringify({ ...JSON.parse(snapshot[3]), project: "Outro", packageType: "User Story" }));
  run("update", "cursor", [...flags, "--ado-auth", "interactive"]);
  assert.deepEqual(JSON.parse(links(["list"])).items, {});
  links(["record", "bug-002-fix", "102", scope], false);
  const otherScope = JSON.parse(links(["list"])).scope;
  links(["record", "bug-002-fix", "321", otherScope]);
  assert.equal(JSON.parse(await read(mapFile)).targets.length, 2);
  assert.equal(await read(".cursor/commands/pbq-backlog-sync.md"), skill);
  assert.ok(!(server in parse(await read(files[1])).mcp_servers));
  assert.deepEqual(JSON.parse(await read(files[0])).mcpServers, { other: { command: "keep" } });
  const interactive = JSON.parse(await read(files[2])).mcpServers[server];
  assert.equal(interactive.args.at(-1), "interactive");
  assert.deepEqual(interactive.env, { ado_mcp_project: "Outro" });
  assert.equal(JSON.parse(await read(settings)).sourceId, JSON.parse(snapshot[3]).sourceId);
  // A normal update renames materialized legacy folders. Their remote tags stay stable.
  for (const [directory, record] of [["specs/spec-001-feature", "spec.md"], ["bugs/bug-002-fix", "bug.md"]]) {
    const folder = ".plan-build-qa/" + directory;
    await mkdir(path.join(root, folder), { recursive: true });
    await write(folder + "/" + record, "# Local record\n");
  }
  const beforeRename = await read(mapFile);
  run("update", "cursor", ["--dry-run"]);
  assert.equal(await read(mapFile), beforeRename);
  run("update", "cursor");
  const migrated = JSON.parse(links(["list"]));
  const findFolder = (previous) => Object.keys(migrated.aliases).find((key) => migrated.aliases[key] === previous);
  const spec = findFolder("spec-001-feature");
  const bug = findFolder("bug-002-fix");
  assert.ok(installed(".plan-build-qa/specs/" + spec + "/spec.md"));
  assert.ok(installed(".plan-build-qa/bugs/" + bug + "/bug.md"));
  assert.deepEqual(migrated.items, { [bug]: 321 });
  await write(settings, JSON.stringify({
    ...JSON.parse(await read(settings)), project: config.project, packageType: config.packageType
  }));
  assert.deepEqual(JSON.parse(links(["list"])).items, { [spec]: 101, [spec + "/package-1"]: 103, [bug]: 102 });
  links(["record", "spec-001-feature/package-1", "103", scope]);
  links(["record", spec + "/package-1", "103", scope]);
  const tags = JSON.parse(links(["tags", spec + "/package-1"]));
  assert.equal(tags.label, spec + "-package-1");
  assert.match(tags.identity, /^pbq-id-[0-9a-f]{32}$/);
  assert.match(tags.legacy, /-spec-001-feature-package-1$/);
  assert.deepEqual(JSON.parse(links(["tags", "spec-001-feature/package-1"])), tags);
  const list = () => JSON.parse(links(["list"]));
  const revision = () => links(["revision", spec]).trim();
  const merge = (rev, local, remote) => JSON.parse(links(["merge", spec, rev], true, { local, remote }));
  const confirm = (rev, local, remote, ok = true) => links(["record", spec, "101", scope, rev], ok, { local, remote });
  const original = { title: "Feature", description: "Initial scope" };
  const local = { ...original, description: "Updated scope" };
  const remote = { ...original, title: "Product title" };
  assert.equal(list().status[spec], "pendente"); // Pre-upgrade ID has no verified baseline.
  assert.deepEqual(merge(revision(), original, remote), { patch: {}, conflicts: ["title"] });
  links(["merge", spec, revision()], false, { local: original, remote: {} });
  confirm(revision(), original, original);
  assert.equal(list().status[spec], "sincronizado");
  const specFile = ".plan-build-qa/specs/" + spec + "/spec.md";
  await write(specFile, "# Updated scope\n");
  const beforePreview = await read(mapFile);
  assert.equal(list().status[spec], "pendente"); // A direct edit outside the agent is visible.
  const updated = revision();
  assert.deepEqual(merge(updated, local, remote), { patch: { description: "Updated scope" }, conflicts: [] });
  const criteria = "<ul><li>Validar opções ativas e o valor gravado.</li></ul>";
  assert.deepEqual(merge(updated, { ...local, acceptanceCriteria: criteria }, remote),
    { patch: { description: "Updated scope", acceptanceCriteria: criteria }, conflicts: [] });
  assert.deepEqual(merge(updated, { ...local, acceptanceCriteria: criteria },
    { ...remote, acceptanceCriteria: "<p>Critério manual</p>" }),
    { patch: {}, conflicts: ["acceptanceCriteria"] });
  assert.equal(await read(mapFile), beforePreview);
  links(["pending", spec]);
  assert.equal(JSON.parse(await read(mapFile)).targets.find(t => t.project === config.project).sync[spec].status, "pendente");
  assert.equal(list().items[spec], 101);
  const concurrent = { ...remote, description: "Team edit" };
  assert.deepEqual(merge(updated, local, concurrent), { patch: {}, conflicts: ["description"] });
  confirm(updated, local, concurrent, false);
  assert.equal(list().status[spec], "pendente");
  const merged = { ...remote, description: local.description };
  await write(specFile, "# Another local revision\n");
  confirm(updated, local, merged, false);
  assert.equal(list().items[spec], 101);
  assert.equal(list().status[spec], "pendente");
  links(["merge", spec, updated], false, { local, remote: merged });
  const latest = revision();
  confirm(latest, local, merged);
  assert.deepEqual(merge(latest, local, merged), { patch: {}, conflicts: [] });
  assert.equal(list().status[spec], "sincronizado");
  const planned = "spec-003-planned";
  const childKey = spec + "/package-1";
  const packageTable = "## Packages\n\n| Package | Estado |\n| --- | --- |\n| 1 | em andamento |\n";
  await write(specFile, packageTable);
  const childRevision = links(["revision", childKey]).trim();
  assert.deepEqual(JSON.parse(links(["merge", childKey, childRevision], true, {
    local: { ...original, hours: 0.25, tokens: 0 }, remote: original
  })), { patch: { hours: 0.25, tokens: 0 }, conflicts: [] });
  links(["merge", childKey, childRevision], false, {
    local: { ...original, tokens: 1.5 }, remote: original
  });
  const childFields = { local: original, remote: original };
  links(["record", childKey, "103", scope, childRevision], true, childFields);
  await write(specFile, packageTable.replace("em andamento", "concluido"));
  links(["record", childKey, "103", scope, childRevision], false, childFields);
  assert.equal(list().status[childKey], "pendente");
  await mkdir(path.join(root, path.dirname(specFile), "contracts"), { recursive: true });
  await write(path.dirname(specFile) + "/contracts/package-1.md", "Estado: planejado\n");
  const snapshotResult = spawnSync(process.execPath, [cli, "dashboard", root, "--json"], { encoding: "utf8" });
  assert.equal(snapshotResult.status, 0, snapshotResult.stderr);
  const dashboard = JSON.parse(snapshotResult.stdout);
  const dashboardSpec = dashboard.specs.find((item) => item.name === spec);
  assert.equal(dashboardSpec.syncStatus, "pendente");
  assert.equal(dashboardSpec.packages[0].syncStatus, "pendente");
  assert.equal(dashboard.bugs.find((item) => item.name === bug).syncStatus, "pendente");
  links(["pending", planned]);
  const firstRevision = links(["revision", planned]).trim();
  assert.deepEqual(JSON.parse(links(["merge", planned, firstRevision], true, { local: original, remote: {} })),
    { patch: original, conflicts: [] });
  assert.equal(list().status[planned], "pendente");
  assert.equal(list().items[planned], undefined);
  const imported = "spec-261122-abcd-imported-bug";
  const importedChild = imported + "/package-1";
  const observed = { title: "Original bug", description: "", acceptanceCriteria: "" };
  const baseline = { local: observed, remote: observed };
  const adopt = (key, id, type, success = true, payload = baseline, destination = scope) =>
    links(["adopt", key, id, destination, type], success, payload);
  const beforeAdoption = await read(mapFile);
  adopt(imported, "801", "Task", false);
  adopt(imported, "801", "User Story", false);
  adopt(imported, "801", "Epic", false);
  adopt(imported, "801", "Bug", false, baseline, "wrong-scope");
  adopt(imported, "801", "Bug", false, { ...baseline, remote: original });
  adopt(importedChild, "802", config.packageType, false);
  adopt(imported, "101", "Bug", false);
  assert.equal(await read(mapFile), beforeAdoption);
  adopt(imported, "801", "Bug");
  adopt(importedChild, "802", config.packageType);
  const importedDirectory = ".plan-build-qa/specs/" + imported;
  await mkdir(path.join(root, importedDirectory), { recursive: true });
  await write(importedDirectory + "/spec.md", "# Spec: Original bug\n");
  const importedFeature = "spec-261122-abcd-imported-feature";
  adopt(importedFeature, "803", "Feature");
  assert.equal(list().status[imported], "pendente");
  assert.deepEqual(list().imports, {
    [imported]: "Bug", [importedChild]: config.packageType, [importedFeature]: "Feature"
  });
  const adoptedRevision = links(["revision", imported]).trim();
  const desired = { ...observed, description: "<h3>Objetivo</h3><p>Corrigir regressao.</p>" };
  const importedMerge = (remote) => JSON.parse(links(["merge", imported, adoptedRevision], true, { local: desired, remote }));
  assert.deepEqual(importedMerge(observed), { patch: { description: desired.description }, conflicts: [] });
  assert.deepEqual(importedMerge({ ...observed, description: "<p>Concurrent remote change</p>" }),
    { patch: {}, conflicts: ["description"] });
  links(["record", imported, "801", scope, adoptedRevision], true, { local: desired, remote: desired });
  const afterSync = await read(mapFile);
  adopt(imported, "801", "Bug");
  adopt(imported, "801", "Feature", false);
  assert.equal(await read(mapFile), afterSync);
  assert.equal(list().items[imported], 801);
  assert.equal(list().status[imported], "sincronizado");
  // Azure Boards returns HTML fields reformatted (spec-261213-4952-azure-html-equivalente).
  const htmlSpec = "spec-261213-4952-html-reformatado";
  await mkdir(path.join(root, ".plan-build-qa/specs", htmlSpec), { recursive: true });
  await write(".plan-build-qa/specs/" + htmlSpec + "/spec.md", "# Spec: HTML reformatado\n");
  const htmlRevision = links(["revision", htmlSpec]).trim();
  const htmlMerge = (local, remote) => JSON.parse(links(["merge", htmlSpec, htmlRevision], true, { local, remote }));
  const htmlLocal = {
    title: 'Titulo "x"',
    description: '<h3>Objetivo</h3><p>Escopo "x"</p><ul><li>a</li></ul>',
    acceptanceCriteria: "<ul><li>Ok 'y'</li></ul>"
  };
  const azureHtml = {
    ...htmlLocal,
    description: "<h3>Objetivo </h3><p>Escopo &quot;x&quot; </p><ul><li>a </li></ul>",
    acceptanceCriteria: "<ul><li>Ok &#39;y&#39; </li>\r\n</ul>"
  };
  assert.deepEqual(htmlMerge(htmlLocal, azureHtml), { patch: {}, conflicts: [] });
  assert.deepEqual(htmlMerge(htmlLocal, { ...azureHtml, title: "Titulo &quot;x&quot;" }), { patch: {}, conflicts: ["title"] });
  assert.deepEqual(htmlMerge(htmlLocal, { ...azureHtml, description: "<p>Escopo &quot;z&quot; </p>" }),
    { patch: {}, conflicts: ["description"] });
  assert.deepEqual(htmlMerge(htmlLocal, { ...azureHtml, description: "<p><strong>Escopo </strong>x</p>" }),
    { patch: {}, conflicts: ["description"] });
  const inlineLocal = { ...htmlLocal, description: "<p><strong>Escopo</strong>x</p>" };
  assert.deepEqual(htmlMerge(inlineLocal, { ...inlineLocal, description: "<p><strong>Escopo </strong>x</p>" }),
    { patch: {}, conflicts: ["description"] });
  assert.deepEqual(htmlMerge(inlineLocal, { ...inlineLocal, description: "<p><strong>Escopo</strong>x\u00a0</p>" }),
    { patch: {}, conflicts: ["description"] });
  links(["record", htmlSpec, "804", scope, htmlRevision], true, { local: htmlLocal, remote: azureHtml });
  assert.equal(list().status[htmlSpec], "sincronizado");
  const htmlNext = { ...htmlLocal, description: '<p>Escopo "z" &quot;</p><ul><li>b </li></ul>' };
  const htmlPatch = htmlMerge(htmlNext, azureHtml);
  assert.deepEqual(htmlPatch, { patch: { description: htmlNext.description }, conflicts: [] });
  assert.equal(htmlPatch.patch.description, htmlNext.description);
  const sha = (value) => createHash("sha256").update(value).digest("hex");
  const legacyMap = JSON.parse(await read(mapFile));
  const legacySync = legacyMap.targets.find((t) => t.project === config.project).sync[htmlSpec];
  legacySync.fields.description = { local: sha(htmlLocal.description), remote: sha(azureHtml.description) };
  assert.notEqual(sha(azureHtml.description), sha(htmlLocal.description));
  await write(mapFile, JSON.stringify(legacyMap, null, 2) + "\n");
  assert.deepEqual(htmlMerge(htmlNext, azureHtml), { patch: { description: htmlNext.description }, conflicts: [] });
  const importedSnapshot = spawnSync(process.execPath, [
    cli, "dashboard", root, "--output", path.join(root, "import-dashboard")
  ], { encoding: "utf8" });
  assert.equal(importedSnapshot.status, 0, importedSnapshot.stderr);
  const importedDashboard = JSON.parse(await read("import-dashboard/status.json"));
  const importedSpec = importedDashboard.specs.find((item) => item.name === imported);
  assert.deepEqual(importedSpec.azureImport, { id: 801, type: "Bug" });
  assert.equal(importedSpec.syncStatus, "sincronizado");
  const importedHtml = await read("import-dashboard/index.html");
  assert.ok(importedHtml.includes("/pbq-intent &lt;work-item-id&gt;"));
  assert.ok(importedHtml.includes("Origem da spec: Bug #801"));
  assert.ok(importedHtml.includes("/pbq-backlog-sync --apply --id " + imported));
  for (const [agent, file] of [["claude", files[0]], ["codex", files[1]], ["cursor", files[2]]]) {
    const isolated = path.join(root, "only-" + agent);
    await mkdir(path.join(isolated, ".plan-build-qa"), { recursive: true });
    await writeFile(path.join(isolated, settings), JSON.stringify(config));
    const result = spawnSync(process.execPath, [cli, "init", isolated, "--agents", agent, ...flags], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(files.filter((candidate) => existsSync(path.join(isolated, candidate))), [file]);
  }
  console.log("Azure MCP CLI integration passed");
} finally {
  await rm(root, { recursive: true, force: true });
}
