import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";

const settingsPath = ".plan-build-qa/azure-devops.json";
export const linksPath = ".plan-build-qa/azure-links.json";
const clientPaths = {
  claude: ".mcp.json",
  codex: ".codex/config.toml",
  cursor: ".cursor/mcp.json"
};
const server = "pbq-azure-devops";
const begin = "# BEGIN PBQ Azure DevOps";
const end = "# END PBQ Azure DevOps";

async function readOptional(root, relative) {
  try {
    return await readFile(path.join(root, relative), "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseConfig(raw, file, parse = JSON.parse) {
  try {
    const data = parse(raw.replace(/^\uFEFF/, ""));
    if (isRecord(data)) return data;
  } catch {
    // Parser messages can include existing tokens from unrelated servers.
  }
  throw new Error(`Configuracao invalida em ${file}.`);
}

function fingerprint(entry) {
  return createHash("sha256").update(JSON.stringify(entry)).digest("hex");
}

function stateDefaults(packageType) {
  const agile = packageType === "User Story";
  return {
    _packageMetricsHelp: "Veja .plan-build-qa/OVERVIEW.md em Como encontrar os campos de horas e tokens.",
    packageHoursField: "",
    packageTokensField: "",
    packageEstimateSourceField: "",
    specStates: { planejado: "New", "em andamento": agile ? "Active" : "In Progress",
      bloqueado: agile ? "Active" : "In Progress", concluido: agile ? "Closed" : "Done", cancelado: "Removed" },
    packageStates: { planejado: "New", "em andamento": agile ? "Active" : "Committed",
      bloqueado: agile ? "Active" : "Committed", concluido: agile ? "Closed" : "Done", cancelado: "Removed" },
    bugStates: { planejado: "New", "em andamento": "New", investigando: "New", encaminhado: agile ? "Active" : "Committed",
      bloqueado: agile ? "Active" : "Committed", resolvido: agile ? "Closed" : "Done", cancelado: "Removed" }
  };
}

const patLauncher = [
  'const { spawn } = require("node:child_process");',
  'const pat = process.env.ADO_MCP_AUTH_TOKEN;',
  'if (!pat) { console.error("Defina ADO_MCP_AUTH_TOKEN com o PAT bruto."); process.exit(1); }',
  'const organization = process.argv[1];',
  'if (!/^[a-z0-9][a-z0-9-]*$/i.test(organization)) process.exit(1);',
  'const env = { ...process.env, PERSONAL_ACCESS_TOKEN: Buffer.from(":" + pat, "utf8").toString("base64") };',
  'delete env.ADO_MCP_AUTH_TOKEN;',
  'const args = ["-y", "@azure-devops/mcp", organization, "--authentication", "pat"];',
  'const child = spawn("npx", args, { env, stdio: "inherit", shell: process.platform === "win32" });',
  'child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });',
  'child.on("exit", (code) => { process.exitCode = code ?? 1; });'
].join("\n");

function clientEntry(settings, agent) {
  const args = ["-y", "@azure-devops/mcp", settings.organization, "--authentication", settings.authentication];
  const windows = process.platform === "win32";
  const entry = {
    command: windows ? "cmd" : "npx",
    args: windows ? ["/d", "/c", "npx", ...args] : args,
    env: { ado_mcp_project: settings.project }
  };
  if (settings.authentication === "pat") {
    entry.command = "node";
    entry.args = ["-e", patLauncher, settings.organization];
    if (agent === "codex") entry.env_vars = ["ADO_MCP_AUTH_TOKEN"];
    else entry.env.ADO_MCP_AUTH_TOKEN = agent === "claude" ? "${ADO_MCP_AUTH_TOKEN}" : "${env:ADO_MCP_AUTH_TOKEN}";
  }
  return entry;
}

function mergeJson(raw, file, entry, priorHash) {
  const config = parseConfig(raw ?? "{}", file);
  if (!Object.hasOwn(config, "mcpServers")) config.mcpServers = {};
  if (!isRecord(config.mcpServers)) throw new Error(`mcpServers invalido em ${file}.`);
  const current = config.mcpServers[server];
  if (entry && JSON.stringify(current) === JSON.stringify(entry)) return raw;
  if (current !== undefined && fingerprint(current) !== priorHash) {
    if (!entry) return raw; // Preserve a customized entry when deselecting a client.
    throw new Error(`Entrada ${server} existente ou modificada em ${file}. Revise antes de atualizar.`);
  }
  if (entry) config.mcpServers[server] = entry;
  else if (current !== undefined) delete config.mcpServers[server];
  else return raw;
  return JSON.stringify(config, null, 2) + "\n";
}

function tomlBlock(entry) {
  return [begin, `[mcp_servers.${server}]`, `command = ${JSON.stringify(entry.command)}`,
    `args = ${JSON.stringify(entry.args)}`,
    ...(entry.env_vars ? ['env_vars = ["ADO_MCP_AUTH_TOKEN"]'] : []),
    `[mcp_servers.${server}.env]`, `ado_mcp_project = ${JSON.stringify(entry.env.ado_mcp_project)}`, end].join("\n");
}

async function mergeToml(raw, file, entry, priorHash) {
  const { parse: parseToml } = await import("smol-toml");
  const source = raw ?? "";
  const config = parseConfig(source, file, parseToml);
  const current = config.mcp_servers?.[server];
  const block = /^# BEGIN PBQ Azure DevOps\r?\n[\s\S]*?^# END PBQ Azure DevOps\r?$/m.exec(source);
  const previous = block?.[0].replace(/\r\n/g, "\n").trimEnd();
  const next = entry ? tomlBlock(entry) : "";
  if (block && current && (fingerprint(previous) === priorHash || previous === next)) {
    const remaining = source.slice(0, block.index) + source.slice(block.index + block[0].length);
    if (!parseConfig(remaining, file, parseToml).mcp_servers?.[server]) {
      const merged = source.slice(0, block.index) + next + source.slice(block.index + block[0].length);
      parseConfig(merged, file, parseToml);
      return merged;
    }
  }
  if (!entry) return raw;
  if (current !== undefined || source.includes(begin) || source.includes(end)) {
    throw new Error(`Entrada ${server} existente ou modificada em ${file}. Revise antes de atualizar.`);
  }
  const merged = source + (source ? "\n" : "") + next + "\n";
  parseConfig(merged, file, parseToml);
  return merged;
}

export async function planAzureMcp(root, options) {
  const files = new Map();
  const provider = options["--mcp"];
  if (provider !== undefined && provider !== "azure-devops") throw new Error("Use --mcp azure-devops.");
  if (!provider && Object.keys(options).some((key) => key.startsWith("--ado-"))) {
    throw new Error("Opcoes --ado-* exigem --mcp azure-devops.");
  }
  if (!options.integrateAgents) {
    if (provider) throw new Error("--mcp exige --agents.");
    return files;
  }
  const raw = await readOptional(root, settingsPath);
  if (!provider && raw === null) return files;
  if (raw === null) {
    const template = { organization: "", project: "", authentication: options["--ado-auth"] ?? "pat",
      specType: "Feature", packageType: "Product Backlog Item", bugType: "Bug", ...stateDefaults("Product Backlog Item") };
    if (!options.dryRun) {
      await mkdir(path.join(root, path.dirname(settingsPath)), { recursive: true });
      await writeFile(path.join(root, settingsPath), JSON.stringify(template, null, 2) + "\n", { flag: "wx" });
    }
    throw new Error(`Preencha ${settingsPath} (organization, project, packageType) e repita o comando. Use User Story (Agile) ou Product Backlog Item (Scrum) em packageType.`);
  }
  const saved = parseConfig(raw, settingsPath);
  const settings = {
    ...stateDefaults(saved.packageType),
    ...saved,
    authentication: options["--ado-auth"] ?? saved.authentication,
    sourceId: saved.sourceId ?? randomUUID(),
    managed: {}
  };
  if (saved.managed && !saved.sourceId) throw new Error(`Restaure sourceId em ${settingsPath} a partir do controle de versao.`);
  validateAzureSettings(settings);
  for (const [agent, file] of Object.entries(clientPaths)) {
    const selected = options.agents.has(agent);
    const priorHash = saved.managed?.[agent];
    if (!selected && !priorHash) continue;
    const current = await readOptional(root, file);
    const entry = selected ? clientEntry(settings, agent) : null;
    const codex = agent === "codex";
    const next = codex ? await mergeToml(current, file, entry, priorHash) : mergeJson(current, file, entry, priorHash);
    if (next !== current) files.set(file, next);
    if (entry) settings.managed[agent] = fingerprint(codex ? tomlBlock(entry) : entry);
  }
  const serialized = JSON.stringify(settings, null, 2) + "\n";
  if (raw !== serialized) files.set(settingsPath, serialized);
  if (await readOptional(root, linksPath) === null) files.set(linksPath, '{"version":1,"targets":[]}\n');
  return files;
}

function validateAzureSettings(settings) {
  const fields = ["organization", "project", "specType", "packageType", "bugType", "authentication", "sourceId"];
  const invalid = new Set(fields.filter((key) => typeof settings[key] !== "string" ||
    !settings[key].trim() || settings[key].trim() !== settings[key] || /[\x00-\x1f\x7f]/.test(settings[key])));
  if (!/^[a-z\d][a-z\d-]*$/i.test(settings.organization)) invalid.add("organization");
  if (!["interactive", "pat"].includes(settings.authentication)) invalid.add("authentication");
  for (const key of ["specStates", "packageStates", "bugStates"]) {
    if (settings[key] !== undefined && (!isRecord(settings[key]) ||
      Object.values(settings[key]).some((v) => typeof v !== "string" || !v.trim()))) invalid.add(key);
  }
  const metricFields = ["packageHoursField", "packageTokensField", "packageEstimateSourceField"];
  for (const key of metricFields) {
    const value = settings[key];
    if (value == null) continue;
    if (typeof value !== "string" || /[\x00-\x1f\x7f]/.test(value)) {
      invalid.add(key);
    } else {
      settings[key] = value.trim();
    }
  }
  const normalizedNames = metricFields.map((key) =>
    typeof settings[key] === "string" ? settings[key].toLowerCase() : "");
  for (const [index, name] of normalizedNames.entries()) {
    if (name && normalizedNames.filter((other) => other === name).length > 1) invalid.add(metricFields[index]);
  }
  if (invalid.size) throw new Error(`Corrija ${settingsPath}. Campos ausentes ou invalidos: ${[...invalid].join(", ")}. packageType segue o processo do projeto (User Story ou Product Backlog Item).`);
}

export async function readAzureSettings(root) {
  const raw = await readOptional(root, settingsPath);
  if (raw === null) throw new Error(`Arquivo ausente: ${settingsPath}. Rode init ou update com --mcp azure-devops.`);
  const settings = parseConfig(raw, settingsPath);
  validateAzureSettings(settings);
  return settings;
}
