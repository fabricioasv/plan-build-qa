import { createHash, randomUUID } from "node:crypto";
import { open, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { linksPath, readAzureSettings } from "./azure-mcp.mjs";

// The scope returned to the agent binds a verified remote read to the same destination at record time.
function scopeOf({ organization, project, sourceId }) {
  return createHash("sha256").update(JSON.stringify([organization.toLowerCase(), project.toLowerCase(), sourceId])).digest("hex");
}

const itemKey = /^(?:spec-(?:\d{6}-[0-9a-f]{4}|\d{3})-[a-z0-9-]+(?:\/package-[1-9]\d*)?|bug-(?:\d{6}-[0-9a-f]{4}|\d{3})-[a-z0-9-]+)$/i;

async function readMap(file, initialize = false) {
  let raw;
  try {
    raw = await readFile(file, "utf8");
  } catch (error) {
    if (initialize && error.code === "ENOENT") return { version: 1, targets: [] };
    throw error;
  }
  try {
    const map = JSON.parse(raw);
    if (map.version !== 1 || !Array.isArray(map.targets)) throw Error();
    const aliases = map.aliases ?? {};
    if (typeof aliases !== "object" || Array.isArray(aliases)) throw Error();
    const previousNames = new Set();
    for (const [current, previous] of Object.entries(aliases)) {
      if (!/^(spec|bug)-\d{6}-[0-9a-f]{4}-[a-z0-9-]+$/i.test(current) ||
          !/^(spec|bug)-\d{3}-[a-z0-9-]+$/i.test(previous) ||
          current.split("-")[0] !== previous.split("-")[0] || previousNames.has(previous)) throw Error();
      previousNames.add(previous);
    }
    const scopes = new Set();
    for (const target of map.targets) {
      if (![target.organization, target.project, target.sourceId].every((s) => typeof s === "string" && s.trim())) throw Error();
      const scope = scopeOf(target);
      if (scopes.has(scope) || !target.items || typeof target.items !== "object" || Array.isArray(target.items)) throw Error();
      scopes.add(scope);
      const ids = new Set();
      for (const [key, id] of Object.entries(target.items)) {
        if (!itemKey.test(key) || !Number.isSafeInteger(id) || id <= 0 || ids.has(id)) throw Error();
        ids.add(id);
      }
      if (target.imports !== undefined && (!target.imports || typeof target.imports !== "object" ||
        Array.isArray(target.imports) || Object.entries(target.imports).some(([key, type]) =>
          !Object.hasOwn(target.items, key) || !key.startsWith("spec-") ||
          (key.includes("/") ? typeof type !== "string" || !type.trim() : !["Feature", "Bug"].includes(type))))) throw Error();
      if (target.sync !== undefined) {
        if (!target.sync || typeof target.sync !== "object" || Array.isArray(target.sync)) throw Error();
        for (const [key, entry] of Object.entries(target.sync)) {
          if (!itemKey.test(key) || !["pendente", "sincronizado"].includes(entry?.status)) throw Error();
          if (entry.status === "sincronizado" && (!target.items[key] || !entry.fields || !entry.revision)) throw Error();
          if (entry.revision !== undefined && !isDigest(entry.revision)) throw Error();
          if (entry.fields !== undefined && (!entry.fields || typeof entry.fields !== "object" ||
            Array.isArray(entry.fields) || !entry.fields.title || !entry.fields.description ||
            Object.entries(entry.fields).some(([field, hashes]) => !managedFields.includes(field) ||
              !isDigest(hashes?.local) || !(hashes.remote === null || isDigest(hashes.remote))))) throw Error();
        }
      }
    }
    return map;
  } catch {
    throw new Error(`De-para invalido em ${linksPath}. Restaure ou corrija o arquivo.`);
  }
}

const numericFields = ["hours", "tokens"];
const managedFields = ["title", "description", "acceptanceCriteria", "state", "estimateSource", ...numericFields];
const digest = (value) => createHash("sha256").update(value).digest("hex");
const isDigest = (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

function resolveKey(map, key) {
  const [folder, child] = key.split("/");
  const migrated = Object.entries(map.aliases ?? {}).find(([, previous]) => previous === folder)?.[0];
  return migrated ? [migrated, child].filter(Boolean).join("/") : key;
}

async function sourceRevision(root, key) {
  const [folder, child] = key.split("/");
  const bug = folder.startsWith("bug-");
  const harness = path.join(root, ".plan-build-qa");
  const directory = path.join(harness, bug ? "bugs" : "specs", folder);
  async function content(file) {
    try {
      return (await readFile(file, "utf8")).replace(/\r\n/g, "\n");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }
  }
  const record = child ? path.join("contracts", child + ".md") : bug ? "bug.md" : "spec.md";
  const [body, progress, roadmap, parentSpec, usage] = await Promise.all([
    content(path.join(directory, record)), content(path.join(directory, "progress.md")),
    bug ? null : content(path.join(harness, "roadmap.md")),
    child ? content(path.join(directory, "spec.md")) : null,
    child ? content(path.join(directory, "usage.json")) : null
  ]);
  const row = roadmap?.split("\n").find((line) => line.split("|")[1]?.replace(/`/g, "").trim() === folder);
  return digest(JSON.stringify([body, progress, row ?? null, parentSpec, usage]));
}

function validFieldValue(field, value) {
  if (!managedFields.includes(field)) return false;
  if (!numericFields.includes(field)) return typeof value === "string";
  return Number.isFinite(value) && value >= 0 && (field !== "tokens" || Number.isSafeInteger(value));
}

async function readFields() {
  process.stdin.setEncoding("utf8");
  let input = "";
  for await (const chunk of process.stdin) input += chunk;
  let fields;
  try { fields = JSON.parse(input); } catch { throw new Error("Informe JSON com local e remote em stdin."); }
  for (const key of ["local", "remote"]) {
    const values = fields?.[key];
    if (!values || typeof values !== "object" || Array.isArray(values) ||
      Object.entries(values).some(([field, value]) => !validFieldValue(field, value))) {
      throw new Error("Campos aceitos em local/remote: title, description (bloco PBQ), acceptanceCriteria, state, hours e tokens.");
    }
  }
  if (!fields.local.title || typeof fields.local.description !== "string") throw new Error("local exige title e description.");
  return fields;
}

// Azure Boards stores HTML fields and returns them reformatted: whitespace before block closing
// tags and quotes as entities. Those fields are compared in canonical form; inline tags, <pre>,
// &amp;, &lt;, &gt; and &nbsp; are kept so a visible difference is never hidden.
const htmlFields = ["description", "acceptanceCriteria"];
const blockClose = /[ \t\r\n]+(<\/(?:p|li|ul|ol|h[1-6]|div|table|thead|tbody|tr|td|th|blockquote)\s*>)/gi;
const quoteEntities = [[/&quot;|&#34;/g, '"'], [/&#39;|&#x27;|&apos;/gi, "'"]];

function canonicalValue(field, value) {
  let text = String(value);
  if (!htmlFields.includes(field)) return text;
  text = text.replace(/\r\n/g, "\n").replace(blockClose, "$1");
  for (const [pattern, replacement] of quoteEntities) text = text.replace(pattern, replacement);
  return text;
}

// Canonical digest plus the exact one: baselines recorded before canonical comparison hold exact digests.
function fieldDigests(field, value) {
  if (value === undefined) return { canonical: null, exact: null };
  return { canonical: digest(canonicalValue(field, value)), exact: digest(String(value)) };
}

const sameAs = (digests, recorded) => recorded !== undefined && (digests.canonical === recorded || digests.exact === recorded);

function mergeFields({ local, remote }, baseline) {
  const patch = {};
  const conflicts = [];
  const verified = { ...baseline };
  for (const [field, value] of Object.entries(local)) {
    const desired = fieldDigests(field, value);
    const observed = fieldDigests(field, remote[field]);
    const before = baseline?.[field];
    if (desired.canonical !== observed.canonical && !sameAs(desired, before?.local)) {
      // On first adoption there is no common ancestor for an existing remote value.
      if ((!before && observed.canonical !== null && remote[field] !== "") || (before && !sameAs(observed, before.remote))) conflicts.push(field);
      else patch[field] = value;
    }
    verified[field] = { local: desired.canonical, remote: observed.canonical };
  }
  return { patch, conflicts, verified };
}

async function describeLinks(root, map, target, destination, scope, identityOnly = false) {
  const items = target?.items ?? {};
  const imports = target?.imports ?? {};
  if (identityOnly) return { scope, ...destination, aliases: map.aliases ?? {}, items, imports };
  const status = {};
  for (const name of new Set([...Object.keys(items), ...Object.keys(target?.sync ?? {})])) {
    const state = target?.sync?.[name];
    status[name] = state?.status === "sincronizado" && state.revision === await sourceRevision(root, name)
      ? "sincronizado" : "pendente";
  }
  return { scope, ...destination, aliases: map.aliases ?? {}, items, imports, status };
}

export async function dashboardAzureLinks(root) {
  const settings = await readAzureSettings(root);
  const { organization, project, sourceId } = settings;
  const destination = { organization, project, sourceId };
  const scope = scopeOf(destination);
  const map = await readMap(path.join(root, linksPath));
  const target = map.targets.find((entry) => scopeOf(entry) === scope);
  return describeLinks(root, map, target, destination, scope);
}

export async function runAzureLinks(root, args) {
  const [action, key, idText, expectedScope, detail] = args;
  const revision = action === "record" ? detail : undefined;
  const lengths = { list: [1, 2], tags: [2], pending: [2], revision: [2], merge: [3], record: [4, 5], adopt: [5] };
  if (!Object.hasOwn(lengths, action) || !lengths[action].includes(args.length) ||
    (action === "list" && key !== undefined && key !== "--identity-only")) {
    throw new Error("Uso: pbq azure-links list [--identity-only] | tags <chave> | pending <chave> | revision <chave> | merge <chave> <revisao> | record <chave> <id> <scope> [revisao] | adopt <chave> <id> <scope> <tipo>");
  }
  if (action !== "list" && !itemKey.test(key)) throw new Error("Chave PBQ invalida.");
  const file = path.join(root, linksPath);
  const { organization, project, sourceId, packageType } = await readAzureSettings(root);
  const destination = { organization, project, sourceId };
  const scope = scopeOf(destination);
  const currentTarget = (map) => map.targets.find((target) => scopeOf(target) === scope);

  if (["list", "tags", "merge", "revision"].includes(action)) {
    const map = await readMap(file);
    const target = currentTarget(map);
    if (action === "list") {
      console.log(JSON.stringify(await describeLinks(root, map, target, destination, scope, key === "--identity-only")));
      return;
    }
    const localKey = resolveKey(map, key);
    if (action === "tags") {
      const [folder, packageId] = localKey.split("/");
      const historicFolder = map.aliases?.[folder] ?? folder;
      const historicKey = [historicFolder, packageId].filter(Boolean).join("/");
      const label = localKey.replace("/", "-");
      const identity = "pbq-id-" + digest(JSON.stringify([sourceId, historicKey])).slice(0, 32);
      const legacy = "pbq-" + sourceId + "-" + historicKey.replace("/", "-");
      console.log(JSON.stringify({ label, identity, legacy }));
      return;
    }
    const current = await sourceRevision(root, localKey);
    if (action === "revision") {
      console.log(current);
      return;
    }
    if (idText !== current) throw new Error("Revisao local alterada. Releia a spec antes do merge.");
    const fields = await readFields();
    if (target?.items[localKey] && !fields.remote.title) {
      throw new Error(`Releia o work item vinculado ${target.items[localKey]} antes do merge.`);
    }
    const { patch, conflicts } = mergeFields(fields, target?.sync?.[localKey]?.fields);
    console.log(JSON.stringify({ patch: conflicts.length ? {} : patch, conflicts }));
    return;
  }

  const id = Number(idText);
  if (action === "record" || action === "adopt") {
    if (!/^[1-9]\d*$/.test(idText) || !Number.isSafeInteger(id)) throw new Error("ID Azure invalido.");
    if (expectedScope !== scope) throw new Error("Destino alterado. Revalide o work item no projeto configurado.");
    if (revision !== undefined && !isDigest(revision)) throw new Error("Revisao local invalida.");
  }
  if (action === "adopt" && (!key.startsWith("spec-") ||
    (key.includes("/") ? detail !== packageType : !["Feature", "Bug"].includes(detail)))) {
    throw new Error("A importacao aceita Feature ou Bug na raiz e o tipo de package configurado nos filhos.");
  }
  const fields = revision || action === "adopt" ? await readFields() : null;
  if (action === "adopt" && (!fields.remote.title || typeof fields.remote.description !== "string" ||
    Object.keys(fields.local).length !== Object.keys(fields.remote).length ||
    Object.entries(fields.local).some(([field, value]) => fields.remote[field] !== value))) {
    throw new Error("Informe os mesmos valores observados em local e remote para estabelecer a baseline da importacao.");
  }
  let pendingReason;
  await changeMap(file, false, async (map) => {
    const localKey = resolveKey(map, key);
    let target = currentTarget(map);
    if (!target) {
      target = { ...destination, items: {} };
      map.targets.push(target);
    }
    if (action === "pending") {
      let changed = false;
      for (const t of map.targets) {
        if (t.sourceId !== sourceId || (t !== target && !t.items[localKey] && !t.sync?.[localKey])) continue;
        t.sync ??= {};
        if (t.sync[localKey]?.status === "pendente") continue;
        t.sync[localKey] = { ...t.sync[localKey], status: "pendente" };
        changed = true;
      }
      return changed;
    }
    const linked = target.items[localKey];
    if (linked !== id && (linked || Object.values(target.items).includes(id))) {
      throw new Error(`Vinculo conflitante para ${key} ou work item ${id} em ${linksPath}.`);
    }
    if (action === "adopt") {
      const parent = localKey.split("/")[0];
      if (parent !== localKey && !target.imports?.[parent]) {
        throw new Error("Adote a Feature ou Bug antes dos packages.");
      }
      if (linked) {
        if (target.imports?.[localKey] === detail) return false;
        throw new Error(`Vinculo existente para ${key}; preserve a vinculacao original.`);
      }
      target.items[localKey] = id;
      target.imports ??= {};
      target.imports[localKey] = detail;
      target.sync ??= {};
      target.sync[localKey] = { status: "pendente", fields: mergeFields(fields).verified };
      return true;
    }
    target.items[localKey] = id;
    if (!fields) return linked !== id; // Legacy identity-only call cannot clear pending changes.
    const previous = target.sync?.[localKey];
    const { patch, conflicts, verified } = mergeFields(fields, previous?.fields);
    let next;
    if (!fields.remote.title || conflicts.length || Object.keys(patch).length) {
      pendingReason = "Campos remotos divergentes. Releia o work item.";
      next = { ...previous, status: "pendente" };
    } else {
      if (await sourceRevision(root, localKey) !== revision) pendingReason = "Revisao local alterada durante a sincronizacao.";
      next = { status: pendingReason ? "pendente" : "sincronizado", revision, fields: verified };
    }
    target.sync ??= {};
    target.sync[localKey] = next;
    return linked !== id || JSON.stringify(previous) !== JSON.stringify(next);
  });
  if (pendingReason) throw new Error(pendingReason + " Vinculo preservado; sincronizacao pendente.");
}

export async function retainAzureIdentity(root, oldName, newName) {
  await changeMap(path.join(root, linksPath), true, (map) => {
    map.aliases ??= {};
    if (map.aliases[newName] === oldName) return false;
    if (map.aliases[newName] || Object.values(map.aliases).includes(oldName)) {
      throw new Error(`Alias conflitante para ${oldName} em ${linksPath}.`);
    }
    for (const target of map.targets) {
      for (const records of [target.items, target.sync ?? {}, target.imports ?? {}]) {
        for (const [key, value] of Object.entries(records)) {
          if (key !== oldName && !key.startsWith(oldName + "/")) continue;
          const next = newName + key.slice(oldName.length);
          if (Object.hasOwn(records, next)) throw new Error(`Vinculo ja existente para ${next}.`);
          records[next] = value;
          delete records[key];
        }
      }
    }
    map.aliases[newName] = oldName;
    return true;
  });
}

async function changeMap(file, initialize, change) {
  const lock = file + ".lock";
  try {
    const handle = await open(lock, "wx");
    await handle.close();
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw new Error(`De-para ocupado. Tente novamente. Se a gravacao foi interrompida, revise ${linksPath}.lock antes de remove-lo.`);
  }
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    const map = await readMap(file, initialize);
    if (!await change(map)) return;
    await writeFile(temporary, JSON.stringify(map, null, 2) + "\n", { flag: "wx" });
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
    await rm(lock);
  }
}
