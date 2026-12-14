import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const cli = path.resolve("bin/pbq.mjs");
const root = await mkdtemp(path.join(tmpdir(), "pbq-usage-history-"));
const harness = path.join(root, ".plan-build-qa");
const bug = "bug-261119-a001-consumo";
const untouchedBug = "bug-261119-a002-sem-medicao";
const spec = "spec-261119-a001-consumo";
const history = [
  { effectiveFrom: "2020-02-01", usdPerToken: 0.000002 },
  { effectiveFrom: "2020-01-01", usdPerToken: 0.000001 }
];
const env = {
  ...process.env,
  PBQ_CLAUDE_PROJECTS_DIR: path.join(root, "no-claude"),
  PBQ_CODEX_SESSIONS_DIR: path.join(root, "codex"),
  PBQ_TOKEN_PRICE_HISTORY: JSON.stringify(history)
};
delete env.PBQ_TOKEN_PRICE_USD_PER_MILLION;
const run = (args, overrides = {}) => spawnSync(process.execPath, [cli, ...args], {
  env: { ...env, ...overrides }, encoding: "utf8"
});
function ok(args, overrides) {
  const result = run(args, overrides);
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}
const json = async (file) => JSON.parse(await readFile(file, "utf8"));
const writeJson = (file, data) => writeFile(file, JSON.stringify(data, null, 2));
const bugPath = path.join(harness, "bugs", bug, "usage.json");
const specPath = path.join(harness, "specs", spec, "usage.json");
const dashboard = (overrides) => JSON.parse(ok(["dashboard", root, "--json"], overrides));

try {
  ok(["init", root, "--agents", "cursor"]);
  const cursorSkill = await readFile(path.join(root, ".cursor", "commands", "pbq-bug.md"), "utf8");
  assert.match(cursorSkill, /Claude Code, Codex and Cursor/);
  assert.match(cursorSkill, /Cursor supports measured manual usage/);
  assert.match(cursorSkill, /--agent cursor --tokens/);
  await writeJson(path.join(harness, "sensors.json"), { version: 2, sensors: [{ name: "fixture", command: "node -e \"process.exit(0)\"", on: ["close"], enabled: true }] });
  for (const name of [bug, untouchedBug]) {
    await mkdir(path.join(harness, "bugs", name), { recursive: true });
    await writeFile(path.join(harness, "bugs", name, "bug.md"), "# Bug: Consumo\n");
  }
  assert.notEqual(run(["usage", "record", root, "--bug", bug]).status, 0, "record exige inicio");
  assert.notEqual(run(["usage", "start", root, "--bug", "../escape"]).status, 0);
  assert.notEqual(run(["usage", "start", root, "--bug", "bug-261119-ffff-ausente"]).status, 0);
  ok(["usage", "start", root, "--bug", bug]);
  let usage = await json(bugPath);
  usage.packages["1"].startedAt = "2020-01-30T00:00:00Z";
  await writeJson(bugPath, usage);
  ok(["usage", "start", root, "--bug", bug]);
  assert.equal((await json(bugPath)).packages["1"].startedAt, "2020-01-30T00:00:00Z", "start idempotente");

  const meta = (id, cwd = root) => ({ type: "session_meta", payload: { id, cwd } });
  const count = (timestamp, input, cached, output) => ({
    timestamp, type: "event_msg", payload: {
      type: "token_count", info: {
        total_token_usage: { input_tokens: input, cached_input_tokens: cached, output_tokens: output, total_tokens: input + output },
        // O ultimo uso pode ser repetido em eventos de rate limit; nao deve ser somado.
        last_token_usage: { input_tokens: 9999, output_tokens: 9999 }
      }
    }
  });
  const lines = [
    meta("main"),
    count("2020-01-29T23:00:00Z", 80, 20, 20),
    count("2020-01-31T23:59:59.999Z", 180, 60, 40),
    count("2020-01-31T23:59:59.999Z", 180, 60, 40),
    count("2020-02-01T00:00:00.000Z", 280, 100, 60),
    count("2099-01-01T00:00:00Z", 300, 100, 60)
  ];
  const sessions = env.PBQ_CODEX_SESSIONS_DIR;
  await mkdir(path.join(sessions, "2020", "subagents"), { recursive: true });
  const serialized = lines.map((line) => JSON.stringify(line)).join("\n") + "\nmalformed\n";
  await writeFile(path.join(sessions, "2020", "main.jsonl"), serialized);
  await writeFile(path.join(sessions, "2020", "copy.jsonl"), serialized);
  await writeFile(path.join(sessions, "2020", "other.jsonl"), [meta("other", tmpdir()), count("2020-02-02T00:00:00Z", 1000, 0, 0)].map(JSON.stringify).join("\n"));
  await writeFile(path.join(sessions, "2020", "subagents", "child.jsonl"), [
    { type: "session_meta", payload: { id: "child" } },
    { type: "turn_context", payload: { cwd: path.join(root, "src") } },
    count("2020-02-02T00:00:00Z", 8, 2, 2)
  ].map(JSON.stringify).join("\n"));
  await writeFile(path.join(sessions, "unknown.jsonl"), JSON.stringify(count("2020-02-02T00:00:00Z", 999, 0, 0)));
  ok(["usage", "record", root, "--bug", bug]);
  usage = await json(bugPath);
  assert.equal(usage.totals.tokens.total, 250, "deltas, cwd, janela e sessoes copiadas");
  assert.equal(usage.totals.tokens.input, 126);
  assert.equal(usage.totals.tokens.cacheRead, 82);
  assert.equal(usage.totals.tokens.output, 42);
  assert.equal(usage.totals.costUsd, 0.00038, "vigencia por evento, inclusive meia-noite UTC");
  assert.equal(usage.packages["1"].source, "codex");
  assert.equal(usage.packages["1"].segments[0].tokenEvents.length, 3);
  ok(["usage", "record", root, "--bug", bug]);
  assert.equal((await json(bugPath)).totals.tokens.total, 250, "refechar nao reconta");

  const directory = path.join(harness, "specs", spec);
  await mkdir(path.join(directory, "contracts"), { recursive: true });
  await writeFile(path.join(directory, "spec.md"), `# Spec: Consumo\n\n## Packages\n\n| Package | Objetivo | Estado | Sensores |\n| --- | --- | --- | --- |\n| 1 | Consumo | em andamento | - |\n`);
  await writeFile(path.join(directory, "contracts", "package-1.md"), "# Contract\n\n## Sensores Obrigatorios\n\nNenhum.\n");
  // Janela concorrente com investigacao ja atribuida nao pode absorver seus eventos.
  await writeJson(specPath, { version: 1, packages: { "1": { startedAt: "2020-01-30T00:00:00Z" } } });
  ok(["package", "close", root, "--spec", spec, "--package", "1"]);
  assert.equal((await json(specPath)).packages["1"].tokens, null, "intervalos de bugs tambem sao exclusivos");
  ok(["package", "close", root, "--spec", spec, "--package", "1", "--bug", bug, "--agent", "cursor", "--tokens", "100", "--token-price", "3"]);
  let dash = dashboard();
  let bugEntry = dash.bugs.find((item) => item.name === bug);
  assert.equal(bugEntry.usage.totals.tokens.total, 350, "investigacao mais correcao");
  assert.ok(bugEntry.usage.totals.agents.includes("cursor"));
  const linkedRecord = (await json(specPath)).packages["1"].segments.at(-1);
  assert.equal(linkedRecord.agent, "cursor");
  assert.equal(linkedRecord.source, "manual");
  assert.equal(bugEntry.references[0].spec, spec);
  assert.equal(bugEntry.references[0].package, 1);
  assert.equal(dash.summary.usage.tokens, 100, "bug nao duplica tokens das specs");
  assert.equal(dash.bugs.find((item) => item.name === untouchedBug).usage, null);
  assert.equal(dash.specs.find((item) => item.name === spec).usage.totals.costUsd, 0.0003);
  ok(["package", "close", root, "--spec", spec, "--package", "1", "--tokens", "20"]);
  assert.equal(dashboard().bugs.find((item) => item.name === bug).usage.totals.tokens.total, 350, "vinculo vale apenas para segmento explicitamente marcado");

  // Alterar a tabela reprecifica estimativas datadas, preserva override explicito.
  const revised = { PBQ_TOKEN_PRICE_HISTORY: JSON.stringify([{ effectiveFrom: "2020-01-01", usdPerToken: 0.00001 }]) };
  dash = dashboard(revised);
  bugEntry = dash.bugs.find((item) => item.name === bug);
  assert.equal(bugEntry.usage.totals.costUsd, 0.0028);
  assert.equal((await json(bugPath)).totals.costUsd, 0.00038, "dashboard nao reescreve dados");
  assert.equal(dash.specs.find((item) => item.name === spec).usage.packages[0].costUsd, 0.0005, "override 3/1M preservado; segmento de 20 usa tabela");
  const absent = dashboard({ PBQ_TOKEN_PRICE_HISTORY: JSON.stringify([{ effectiveFrom: "2020-02-01", usdPerToken: 0.000002 }]) });
  const partial = absent.bugs.find((item) => item.name === bug).usage.totals;
  assert.equal(partial.costIncomplete, true, "periodo antes da primeira vigencia e desconhecido");
  assert.equal(partial.costUsd, 0.00056, "soma somente partes precificadas mais override");

  // Legados sem eventos usam data endedAt; custos gravados continuam fixos.
  const legacy = await json(specPath);
  legacy.packages["2"] = { startedAt: "2019-12-01T00:00:00Z", endedAt: "2020-01-31T23:59:59Z", tokens: { total: 1000000 }, costUsd: null, pricePerMillionUsd: null };
  legacy.packages["3"] = { endedAt: "2020-02-01T00:00:00Z", tokens: { total: 1000000 }, costUsd: null };
  legacy.packages["4"] = { endedAt: "2019-12-31T23:59:59Z", tokens: { total: 1 }, costUsd: null };
  legacy.packages["5"] = { endedAt: "2020-02-01T00:00:00Z", tokens: { total: 1000 }, costUsd: 7, pricePerMillionUsd: 7000 };
  await writeJson(specPath, legacy);
  const packages = dashboard().specs.find((item) => item.name === spec).usage.packages;
  assert.equal(packages.find((item) => item.number === 2).costUsd, 1);
  assert.equal(packages.find((item) => item.number === 3).costUsd, 2);
  assert.equal(packages.find((item) => item.number === 4).costUsd, null);
  assert.equal(packages.find((item) => item.number === 5).costUsd, 7);
  const overridden = dashboard({ PBQ_TOKEN_PRICE_USD_PER_MILLION: "4" }).specs.find((item) => item.name === spec).usage.packages;
  assert.equal(overridden.find((item) => item.number === 2).costUsd, 4);
  assert.equal(overridden.find((item) => item.number === 5).costUsd, 7);

  for (const invalid of ["oops", "{}", '[{"effectiveFrom":"2020-02-30","usdPerToken":1}]', '[{"effectiveFrom":"2020-01-01","usdPerToken":-1}]', '[{"effectiveFrom":"2020-01-01","usdPerToken":"1"}]', JSON.stringify([history[0], history[0]])]) {
    const result = run(["dashboard", root, "--json"], { PBQ_TOKEN_PRICE_HISTORY: invalid });
    assert.notEqual(result.status, 0, "historico invalido deve falhar");
    assert.match(result.stderr, /precos|PBQ_TOKEN_PRICE_HISTORY/);
  }
  ok(["dashboard", root, "--output", "dashboard-out"]);
  const html = await readFile(path.join(root, "dashboard-out", "index.html"), "utf8");
  assert.match(html, /Consumo por bug/);
  assert.match(html, new RegExp(bug));
  assert.match(html, /parcial: falta preco/);
  assert.doesNotMatch(html, /total_token_usage|last_token_usage|malformed/, "sem conteudo dos transcripts");

  // Cursor herda selecao e isola transcripts de outros agentes na mesma janela.
  ok(["usage", "start", root, "--bug", untouchedBug, "--agent", "cursor"]);
  const untouchedPath = path.join(harness, "bugs", untouchedBug, "usage.json");
  const selectedAt = (await json(untouchedPath)).packages["1"].startedAt;
  ok(["usage", "start", root, "--bug", untouchedBug, "--agent", "codex"]);
  assert.equal((await json(untouchedPath)).packages["1"].agent, "cursor", "start idempotente nao muda agente");
  const cursorTimestamp = new Date().toISOString();
  assert.ok(cursorTimestamp > selectedAt);
  await writeFile(path.join(sessions, "cursor-distractor.jsonl"), [meta("cursor-distractor"), count(cursorTimestamp, 500, 0, 50)].map(JSON.stringify).join("\n"));
  const claudeDir = path.join(env.PBQ_CLAUDE_PROJECTS_DIR, root.replace(/[^a-zA-Z0-9]/g, "-"));
  await mkdir(claudeDir, { recursive: true });
  const claudeEvent = (id, timestamp, cwd = root) => ({ timestamp, cwd, type: "assistant", message: { id, usage: { input_tokens: 100, output_tokens: 20 } } });
  await writeFile(path.join(claudeDir, "cursor-distractor.jsonl"), JSON.stringify(claudeEvent("cursor-distractor", cursorTimestamp)));
  ok(["usage", "record", root, "--bug", untouchedBug]);
  let untouched = await json(untouchedPath);
  assert.equal(untouched.totals.tokens, null, "Cursor nao importa Codex/Claude existentes");
  assert.equal(untouched.packages["1"].segments.at(-1).agent, "cursor");
  assert.equal(untouched.packages["1"].segments.at(-1).source, "unavailable");
  ok(["usage", "record", root, "--bug", untouchedBug, "--tokens", "0", "--active-minutes", "2", "--token-price", "0"]);
  untouched = await json(untouchedPath);
  assert.equal(untouched.totals.tokens.total, 0);
  assert.equal(untouched.totals.activeMs, 120000);
  assert.equal(untouched.totals.costUsd, 0);
  assert.equal(untouched.packages["1"].segments.at(-1).agent, "cursor");
  assert.equal(untouched.packages["1"].segments.at(-1).source, "manual");
  assert.deepEqual(dashboard().bugs.find((item) => item.name === untouchedBug).usage.totals.agents, ["cursor"]);

  const beforeUsage = await readFile(untouchedPath, "utf8");
  const evaluationPath = path.join(directory, "evaluations", "package-1.md");
  const beforeEvaluation = await readFile(evaluationPath, "utf8");
  for (const command of [
    ["usage", "start", root, "--bug", untouchedBug, "--agent", "invalid"],
    ["usage", "record", root, "--bug", untouchedBug, "--agent", "invalid"],
    ["package", "close", root, "--spec", spec, "--package", "1", "--agent", "invalid"]
  ]) {
    const result = run(command);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--agent deve ser/);
  }
  assert.equal(await readFile(untouchedPath, "utf8"), beforeUsage, "agente invalido nao grava uso");
  assert.equal(await readFile(evaluationPath, "utf8"), beforeEvaluation, "agente invalido nao roda gate");

  // Selecao explicita filtra fontes em uma janela com ambos os coletores disponiveis.
  for (const agent of ["claude", "codex"]) {
    const filterBug = `bug-261119-a00${agent === "claude" ? "3" : "4"}-filtro`;
    const filterDir = path.join(harness, "bugs", filterBug);
    await mkdir(filterDir, { recursive: true });
    await writeFile(path.join(filterDir, "bug.md"), "# Bug: Filtro\n");
    ok(["usage", "start", root, "--bug", filterBug, "--agent", agent]);
    const timestamp = new Date().toISOString();
    await writeFile(path.join(sessions, `${agent}-filter.jsonl`), [meta(`${agent}-filter`), count(timestamp, 200, 0, 10)].map(JSON.stringify).join("\n"));
    await writeFile(path.join(claudeDir, `${agent}-filter.jsonl`), JSON.stringify(claudeEvent(`${agent}-filter`, timestamp)));
    ok(["usage", "record", root, "--bug", filterBug]);
    const filtered = (await json(path.join(filterDir, "usage.json"))).packages["1"];
    assert.equal(filtered.tokens.total, agent === "claude" ? 120 : 210);
    assert.equal(filtered.source, agent === "claude" ? "claude-code" : "codex");
    assert.deepEqual(filtered.agents, [agent]);
  }
  ok(["usage", "start", root, "--spec", spec, "--package", "99"]);
  ok(["usage", "record", root, "--spec", spec, "--package", "99", "--agent", "cursor",
    "--tokens", "42", "--active-minutes", "5"]);
  const standalone = (await json(specPath)).packages["99"];
  assert.equal(standalone.tokens.total, 42);
  assert.equal(standalone.activeMs, 300000);
  const beforeEstimate = (await json(specPath)).packages["1"];
  const estimateArgs = ["usage", "estimate", root, "--spec", spec, "--package", "1",
    "--basis", "Execucao comparavel com IA", "--tokens", "400", "--active-minutes", "20"];
  ok(estimateArgs);
  ok(estimateArgs);
  const afterEstimate = (await json(specPath)).packages["1"];
  assert.deepEqual(afterEstimate.segments, beforeEstimate.segments);
  assert.deepEqual(afterEstimate.estimate, { basis: "Execucao comparavel com IA", tokens: 400, activeMs: 1200000 });

  console.log("[pbq] Usage integration: Claude, Codex, Cursor, bugs e vigencias passaram.");
} finally {
  await rm(root, { recursive: true, force: true });
}
