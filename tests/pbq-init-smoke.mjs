import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";

function sha256Text(content) {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

const root = await mkdtemp(path.join(tmpdir(), "pbq-init-"));
// Isola a coleta de consumo: nenhum teste le transcripts reais de ~/.claude.
process.env.PBQ_CLAUDE_PROJECTS_DIR = path.join(root, "__sem-transcripts-claude__");
process.env.PBQ_CODEX_SESSIONS_DIR = path.join(root, "__sem-transcripts-codex__");
delete process.env.PBQ_TOKEN_PRICE_HISTORY;
delete process.env.PBQ_TOKEN_PRICE_USD_PER_MILLION;

function formatTestSpecDateId(date) {
  const year = String(date.getFullYear()).slice(-2).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

async function readDirNames(dir) {
  return readdir(dir);
}

async function renameForTest(oldPath, newPath) {
  await rename(oldPath, newPath);
}

try {
  await writeFile(
    path.join(root, "package.json"),
    JSON.stringify(
      {
        scripts: {
          build: "echo build",
          test: "echo test",
          lint: "echo lint",
          "test:e2e": "echo e2e"
        }
      },
      null,
      2
    )
  );
  await mkdir(path.join(root, "Tests", "App.E2E"), { recursive: true });
  await writeFile(path.join(root, "Tests", "App.E2E", "App.E2E.csproj"), "<Project Sdk=\"Microsoft.NET.Sdk\"></Project>\n");
  await writeFile(path.join(root, "AGENTS.md"), "# Agent rules\n\nPreserve me.\n");

  const cli = path.resolve("bin", "pbq.mjs");
  const help = spawnSync(process.execPath, [cli, "help"], {
    encoding: "utf8"
  });
  assert.equal(help.status, 0, help.stderr || help.stdout);
  assert.match(help.stdout, /Comandos:/);
  assert.match(help.stdout, /pbq help init/);

  const sensorHelp = spawnSync(process.execPath, [cli, "help", "sensor"], {
    encoding: "utf8"
  });
  assert.equal(sensorHelp.status, 0, sensorHelp.stderr || sensorHelp.stdout);
  assert.match(sensorHelp.stdout, /pbq sensor add/);

  const analyzeHelp = spawnSync(process.execPath, [cli, "help", "analyze"], {
    encoding: "utf8"
  });
  assert.equal(analyzeHelp.status, 0, analyzeHelp.stderr || analyzeHelp.stdout);
  assert.match(analyzeHelp.stdout, /pbq analyze/);
  assert.match(analyzeHelp.stdout, /Status de saida/);

  const contractHelp = spawnSync(process.execPath, [cli, "help", "contract"], {
    encoding: "utf8"
  });
  assert.equal(contractHelp.status, 0, contractHelp.stderr || contractHelp.stdout);
  assert.match(contractHelp.stdout, /pbq contract check/);
  assert.match(contractHelp.stdout, /--contract/);

  const dashboardHelp = spawnSync(process.execPath, [cli, "help", "dashboard"], {
    encoding: "utf8"
  });
  assert.equal(dashboardHelp.status, 0, dashboardHelp.stderr || dashboardHelp.stdout);
  assert.match(dashboardHelp.stdout, /pbq dashboard/);
  assert.match(dashboardHelp.stdout, /--json/);
  assert.match(dashboardHelp.stdout, /--serve/);
  assert.match(dashboardHelp.stdout, /--watch/);

  const dashboardHelpAfterCommand = spawnSync(process.execPath, [cli, "dashboard", "help"], {
    encoding: "utf8"
  });
  assert.equal(dashboardHelpAfterCommand.status, 0, dashboardHelpAfterCommand.stderr || dashboardHelpAfterCommand.stdout);
  assert.match(dashboardHelpAfterCommand.stdout, /pbq dashboard/);
  assert.match(dashboardHelpAfterCommand.stdout, /--serve/);

  const sensorHelpAfterCommand = spawnSync(process.execPath, [cli, "sensor", "--help"], {
    encoding: "utf8"
  });
  assert.equal(sensorHelpAfterCommand.status, 0, sensorHelpAfterCommand.stderr || sensorHelpAfterCommand.stdout);
  assert.match(sensorHelpAfterCommand.stdout, /pbq sensor add/);

  // spec-260716 package-1: lightweight contract-check does not need roadmap/progress/evaluations
  const contractCheckRoot = await mkdtemp(path.join(tmpdir(), "pbq-contract-check-"));
  try {
    await mkdir(path.join(contractCheckRoot, ".plan-build-qa"), { recursive: true });
    await writeFile(
      path.join(contractCheckRoot, ".plan-build-qa/sensors.json"),
      JSON.stringify(
        {
          version: 2,
          sensors: [{ name: "known-sensor", tier: "fast", command: "echo ok", enabled: true, on: ["close"] }]
        },
        null,
        2
      )
    );
    await mkdir(path.join(contractCheckRoot, ".plan-build-qa/specs/spec-contract/contracts"), { recursive: true });

    const validContract = `# Contract: Package 1

## Objetivo

Validar fixture.

## Arquivos Permitidos

| Caminho | Mudanca |
| --- | --- |
| \`fixture.txt\` | Alterar |

## Mudancas Permitidas

- Alterar fixture.

## Criterios de Aceite

1. Fixture valida passa.

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| known-sensor | global | fast |  | Sensor global cadastrado |

## Rollback

Reverter fixture.
`;
    const validContractPath = path.join(contractCheckRoot, ".plan-build-qa/specs/spec-contract/contracts/package-1.md");
    await writeFile(validContractPath, validContract);

    const contractOk = spawnSync(process.execPath, [cli, "contract", "check", contractCheckRoot, "--contract", validContractPath], {
      encoding: "utf8"
    });
    assert.equal(contractOk.status, 0, contractOk.stderr || contractOk.stdout);
    assert.match(contractOk.stdout, /Contract OK/);
    assert.ok(contractOk.stdout.trim().split(/\r?\n/).length <= 3, "contract check success output must stay short");

    const contractOkJson = spawnSync(
      process.execPath,
      [cli, "contract", "check", contractCheckRoot, "--spec", "spec-contract", "--package", "1", "--json"],
      { encoding: "utf8" }
    );
    assert.equal(contractOkJson.status, 0, contractOkJson.stderr || contractOkJson.stdout);
    const contractOkData = JSON.parse(contractOkJson.stdout);
    assert.equal(contractOkData.valid, true);
    assert.equal(contractOkData.sensors[0].name, "known-sensor");

    const missingAcceptancePath = path.join(contractCheckRoot, "missing-acceptance.md");
    await writeFile(missingAcceptancePath, validContract.replace(/\n## Criterios de Aceite[\s\S]*?\n## Sensores Obrigatorios/, "\n## Sensores Obrigatorios"));
    const missingAcceptance = spawnSync(process.execPath, [cli, "contract", "check", contractCheckRoot, "--contract", missingAcceptancePath], {
      encoding: "utf8"
    });
    assert.equal(missingAcceptance.status, 1, "contract without acceptance criteria must fail");
    assert.match(missingAcceptance.stdout, /Criterios de Aceite/);

    const missingGlobalPath = path.join(contractCheckRoot, "missing-global.md");
    await writeFile(missingGlobalPath, validContract.replace(/known-sensor/g, "ghost-sensor"));
    const missingGlobal = spawnSync(process.execPath, [cli, "contract", "check", contractCheckRoot, "--contract", missingGlobalPath], {
      encoding: "utf8"
    });
    assert.equal(missingGlobal.status, 1, "contract with missing global sensor must fail");
    assert.match(missingGlobal.stdout, /ghost-sensor/);

    const incompleteLocalPath = path.join(contractCheckRoot, "incomplete-local.md");
    await writeFile(
      incompleteLocalPath,
      validContract.replace("| known-sensor | global | fast |  | Sensor global cadastrado |", "| local-check | local | fast |  |  |")
    );
    const incompleteLocal = spawnSync(process.execPath, [cli, "contract", "check", contractCheckRoot, "--contract", incompleteLocalPath], {
      encoding: "utf8"
    });
    assert.equal(incompleteLocal.status, 1, "contract with incomplete local sensor must fail");
    assert.match(incompleteLocal.stdout, /local-check/);
    assert.match(incompleteLocal.stdout, /Comando/);
    assert.match(incompleteLocal.stdout, /Motivo/);
  } finally {
    await rm(contractCheckRoot, { recursive: true, force: true });
  }

  const result = spawnSync(process.execPath, [cli, "init", root, "--agents", "claude,codex"], {
    encoding: "utf8"
  });

  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /\| \.plan-build-qa\/constitution\/architecture\.md \| criado \| arquivo ausente \|/, "init deve listar constitution criada");
  assert.equal((result.stdout.match(/^\| \.plan-build-qa\/constitution\/[^|]+ \|/gm) || []).length, 4, "init lista cada constitution uma vez");
  // spec-017 package-1: convite ao catalogo no fim de init
  assert.match(result.stdout, /sensores no catalogo/, "init deve imprimir convite ao catalogo");

  const required = [
    ".plan-build-qa/constitution/architecture.md",
    ".plan-build-qa/constitution/testing.md",
    ".plan-build-qa/constitution/operations.md",
    ".plan-build-qa/constitution/repository-rules.md",
    ".plan-build-qa/harness/README.md",
    ".plan-build-qa/harness/scripts/check-harness-structure.ps1",
    ".plan-build-qa/harness/scripts/run-commit.ps1",
    ".plan-build-qa/harness/scripts/run-close.ps1",
    ".plan-build-qa/harness/scripts/run-commit.sh",
    ".plan-build-qa/harness/scripts/run-close.sh",
    ".plan-build-qa/harness/templates/spec.md",
    ".plan-build-qa/harness/templates/contract.md",
    ".plan-build-qa/harness/templates/progress.md",
    ".plan-build-qa/harness/templates/evaluation.md",
    ".plan-build-qa/harness/templates/bug.md",
    ".plan-build-qa/harness/templates/bug-progress.md",
    ".plan-build-qa/roadmap.md",
    ".plan-build-qa/manifest.json",
    ".plan-build-qa/harness/prompts/implement-package.md",
    ".plan-build-qa/harness/prompts/validate-contract.md",
    ".plan-build-qa/harness/prompts/run-evaluation.md",
    ".plan-build-qa/specs/README.md",
    ".plan-build-qa/bugs/README.md",
    ".plan-build-qa/sensors.json",
    ".claude/skills/pbq-spec/SKILL.md",
    ".claude/skills/pbq-sensor/SKILL.md",
    ".claude/skills/pbq-roadmap/SKILL.md",
    ".claude/skills/pbq-constitution/SKILL.md",
    ".claude/skills/pbq-implement/SKILL.md",
    ".claude/skills/pbq-test/SKILL.md",
    ".claude/skills/pbq-analyze/SKILL.md",
    ".claude/skills/pbq-bug/SKILL.md",
    ".claude/skills/pbq-retro/SKILL.md",
    ".claude/skills/pbq-backlog-sync/SKILL.md",
    ".claude/skills/pbq-create-skill/SKILL.md",
    ".agents/skills/pbq-spec/SKILL.md",
    ".agents/skills/pbq-sensor/SKILL.md",
    ".agents/skills/pbq-roadmap/SKILL.md",
    ".agents/skills/pbq-constitution/SKILL.md",
    ".agents/skills/pbq-implement/SKILL.md",
    ".agents/skills/pbq-test/SKILL.md",
    ".agents/skills/pbq-analyze/SKILL.md",
    ".agents/skills/pbq-bug/SKILL.md",
    ".agents/skills/pbq-retro/SKILL.md",
    ".agents/skills/pbq-backlog-sync/SKILL.md",
    ".agents/skills/pbq-create-skill/SKILL.md"
  ];

  for (const file of required) {
    assert.ok(existsSync(path.join(root, file)), `missing ${file}`);
  }
  assert.equal(existsSync(path.join(root, ".plan-build-qa/harness/evaluations")), false);
  for (const deprecated of [
    ".plan-build-qa/harness/scripts/run-fast.ps1",
    ".plan-build-qa/harness/scripts/run-medium.ps1",
    ".plan-build-qa/harness/scripts/run-slow.ps1",
    ".plan-build-qa/harness/scripts/run-fast.sh",
    ".plan-build-qa/harness/scripts/run-medium.sh",
    ".plan-build-qa/harness/scripts/run-slow.sh"
  ]) {
    assert.equal(existsSync(path.join(root, deprecated)), false, `deprecated runner should not be generated: ${deprecated}`);
  }

  const agents = await readFile(path.join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /Preserve me/);
  assert.match(agents, /Harness Engineering/);

  const claude = await readFile(path.join(root, "CLAUDE.md"), "utf8");
  assert.match(claude, /Harness Engineering/);

  const roadmap = await readFile(path.join(root, ".plan-build-qa/roadmap.md"), "utf8");
  assert.match(roadmap, /em andamento/);
  assert.match(roadmap, /concluido/);
  const cliDir = path.resolve(path.dirname(cli), "..");

  const analyzeInvalid = spawnSync(process.execPath, [cli, "analyze", root], {
    encoding: "utf8"
  });
  assert.equal(analyzeInvalid.status, 1, analyzeInvalid.stderr || analyzeInvalid.stdout);
  assert.match(analyzeInvalid.stdout, /Violations:/);
  assert.match(analyzeInvalid.stdout, /Nenhuma spec encontrada na tabela do roadmap/);

  const specSkill = await readFile(path.join(root, ".claude/skills/pbq-spec/SKILL.md"), "utf8");
  assert.match(specSkill, /roadmap\.md/);
  const codexSpecSkill = await readFile(path.join(root, ".agents/skills/pbq-spec/SKILL.md"), "utf8");
  const templateSpecSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-spec/SKILL.md"), "utf8");
  assert.match(codexSpecSkill, /\.claude\/skills\/pbq-spec\/SKILL\.md/);
  for (const content of [specSkill, templateSpecSkill]) {
    assert.match(content, /spec-YYMMDD-hex-name/, "spec skill deve orientar o novo padrao de ID");
    assert.match(content, /Legacy `spec-NNN-name`/, "spec skill deve documentar compatibilidade legado");
    assert.match(content, /Sensor scope in contracts/, "spec skill deve orientar scope local/global");
    assert.match(content, /Scope: global/, "spec skill deve orientar sensor global");
    assert.match(content, /Scope: local.*Scope: package/s, "spec skill deve orientar sensor local/package");
    assert.match(content, /Comando.*Motivo/s, "spec skill deve exigir comando e motivo para local");
  }

  // spec-011 package-2: implement delega verificacao a test (nao roda pbq package close direto)
  const codexImplementSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-implement/SKILL.md"), "utf8");
  assert.doesNotMatch(codexImplementSkill, /pbq package close/, "implement skill deve delegar verificacao, nao citar pbq package close");
  assert.match(codexImplementSkill, /[Dd]elegate verification to the .pbq-test. skill/, "implement skill deve delegar a test");

  const claudeTestSkill = await readFile(path.join(root, ".claude/skills/pbq-test/SKILL.md"), "utf8");
  assert.match(claudeTestSkill, /NEVER.*missing sensor evidence as success/);
  // spec-011 package-2: test skill expoe os dois modos do gate independente
  assert.match(claudeTestSkill, /contract-check/, "test skill deve documentar o modo contract-check");
  assert.match(claudeTestSkill, /acceptance-check/, "test skill deve documentar o modo acceptance-check");
  const codexTestSkill = await readFile(path.join(root, ".agents/skills/pbq-test/SKILL.md"), "utf8");
  const templateTestSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-test/SKILL.md"), "utf8");
  assert.match(codexTestSkill, /\.claude\/skills\/pbq-test\/SKILL\.md/);
  for (const content of [claudeTestSkill, templateTestSkill]) {
    assert.match(content, /required global sensor/, "test skill deve exigir registry para global");
    assert.match(content, /Scope: local.*Scope: package/s, "test skill deve aceitar local/package sem registry global");
    assert.match(content, /Local required sensors must be enforced by name/, "test skill deve manter enforcement por nome para local");
  }

  // spec-014 package-3: sensor skill deve documentar fluxo recomendado e exemplos
  const claudeSensorSkill = await readFile(path.join(root, ".claude/skills/pbq-sensor/SKILL.md"), "utf8");
  assert.match(claudeSensorSkill, /pbq sensor suggest/, "claude sensor skill deve citar pbq sensor suggest");
  assert.match(claudeSensorSkill, /sonar|Makefile|scripts\//, "claude sensor skill deve citar exemplo concreto");
  assert.match(claudeSensorSkill, /non-zero exit code/, "claude sensor skill deve preservar regra de exit code");
  // spec-017 package-3: sensor skill deve documentar catalogo e phase
  assert.match(claudeSensorSkill, /pbq sensor catalog/, "claude sensor skill deve citar pbq sensor catalog");
  assert.match(claudeSensorSkill, /--from-catalog/, "claude sensor skill deve citar --from-catalog");
  assert.match(claudeSensorSkill, /phase/, "claude sensor skill deve documentar campo phase");

  const codexSensorSkill = await readFile(path.join(root, ".agents/skills/pbq-sensor/SKILL.md"), "utf8");
  assert.match(codexSensorSkill, /\.claude\/skills\/pbq-sensor\/SKILL\.md/, "codex deve referenciar a skill Claude");

  const templateSensorSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-sensor/SKILL.md"), "utf8");
  assert.match(templateSensorSkill, /pbq sensor suggest/, "template sensor skill deve citar pbq sensor suggest");
  assert.match(templateSensorSkill, /sonar|Makefile|scripts\//, "template sensor skill deve citar exemplo concreto");
  assert.match(templateSensorSkill, /non-zero exit code/, "template sensor skill deve preservar regra de exit code");
  // spec-017 package-3
  assert.match(templateSensorSkill, /pbq sensor catalog/, "template sensor skill deve citar pbq sensor catalog");
  assert.match(templateSensorSkill, /--from-catalog/, "template sensor skill deve citar --from-catalog");
  for (const content of [claudeSensorSkill, templateSensorSkill]) {
    assert.match(content, /registry for .*global.* reusable sensors/i, "sensor skill deve declarar registry global");
    assert.match(content, /pbq sensor add --scope global/, "sensor skill deve orientar --scope global");
    assert.match(content, /Do not create local\/package sensors in `sensors\.json`/, "sensor skill nao deve criar local no registry");
    assert.match(content, /Promotion local -> global must be an explicit decision/, "sensor skill deve orientar promocao explicita");
  }

  // spec-015 package-1: analyze skill deve ser instalada e conter termos-chave
  const claudeAnalyzeSkill = await readFile(path.join(root, ".claude/skills/pbq-analyze/SKILL.md"), "utf8");
  assert.match(claudeAnalyzeSkill, /pbq analyze/, "claude analyze skill deve citar pbq analyze");
  assert.match(claudeAnalyzeSkill, /[Vv]iolations/, "claude analyze skill deve orientar sobre violations");
  assert.match(claudeAnalyzeSkill, /--strict/, "claude analyze skill deve mencionar --strict");

  const codexAnalyzeSkill = await readFile(path.join(root, ".agents/skills/pbq-analyze/SKILL.md"), "utf8");
  assert.match(codexAnalyzeSkill, /\.claude\/skills\/pbq-analyze\/SKILL\.md/);

  const templateAnalyzeSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-analyze/SKILL.md"), "utf8");
  assert.match(templateAnalyzeSkill, /pbq analyze/, "template analyze skill deve citar pbq analyze");
  assert.match(templateAnalyzeSkill, /[Vv]iolations/, "template analyze skill deve orientar sobre violations");

  // spec-023 package-1: bug skill e templates devem ser instalados
  const claudeBugSkill = await readFile(path.join(root, ".claude/skills/pbq-bug/SKILL.md"), "utf8");
  assert.match(claudeBugSkill, /\/pbq-bug/, "claude bug skill deve mencionar /pbq-bug");
  assert.match(claudeBugSkill, /\.plan-build-qa\/bugs\/bug-YYMMDD-hex-slug\/bug\.md/, "claude bug skill deve orientar bug.md");
  assert.match(claudeBugSkill, /Legacy `bug-NNN-slug`/, "claude bug skill deve documentar compatibilidade legado");
  assert.match(claudeBugSkill, /progress\.md/, "claude bug skill deve orientar progress.md");
  assert.match(claudeBugSkill, /Investigacao/, "claude bug skill deve exigir Investigacao");
  assert.match(claudeBugSkill, /Do not edit product code/, "claude bug skill nao deve implementar correcao");
  assert.match(claudeBugSkill, /apply patches/, "claude bug skill deve proibir patches");
  assert.match(claudeBugSkill, /\/pbq-implement/, "claude bug skill deve encaminhar correcao para implement");
  assert.match(claudeBugSkill, /\/pbq-test/, "claude bug skill deve encaminhar validacao para test");
  assert.match(claudeBugSkill, /offer to open a spec\/package/, "claude bug skill nao deve oferecer abertura de spec");
  assert.match(claudeBugSkill, /Do not end with a question offering to open a spec\/package, forward to `\/pbq-implement`, run `\/pbq-test`, or continue the workflow/, "claude bug skill nao deve perguntar continuidade para implement/test");
  assert.doesNotMatch(claudeBugSkill, /Fill the three required sections/, "claude bug skill nao deve executar Correcao/Teste");
  assert.doesNotMatch(claudeBugSkill, /create or link a spec\/package/, "claude bug skill nao deve criar spec/package durante /pbq-bug");

  const codexBugSkill = await readFile(path.join(root, ".agents/skills/pbq-bug/SKILL.md"), "utf8");
  assert.match(codexBugSkill, /\.claude\/skills\/pbq-bug\/SKILL\.md/);

  const templateBugSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-bug/SKILL.md"), "utf8");
  assert.match(templateBugSkill, /\.plan-build-qa\/bugs\/bug-YYMMDD-hex-slug\/bug\.md/, "template bug skill deve orientar bug.md");
  assert.match(templateBugSkill, /Legacy `bug-NNN-slug`/, "template bug skill deve documentar compatibilidade legado");
  assert.match(templateBugSkill, /Investigacao/, "template bug skill deve exigir Investigacao");
  assert.match(templateBugSkill, /Do not edit product code/, "template bug skill nao deve implementar correcao");
  assert.match(templateBugSkill, /\/pbq-implement/, "template bug skill deve encaminhar correcao para implement");
  assert.match(templateBugSkill, /\/pbq-test/, "template bug skill deve encaminhar validacao para test");
  assert.match(templateBugSkill, /offer to open a spec\/package/, "template bug skill nao deve oferecer abertura de spec");
  assert.match(templateBugSkill, /Do not end with a question offering to open a spec\/package, forward to `\/pbq-implement`, run `\/pbq-test`, or continue the workflow/, "template bug skill nao deve perguntar continuidade para implement/test");

  const bugTemplate = await readFile(path.join(root, ".plan-build-qa/harness/templates/bug.md"), "utf8");
  assert.match(bugTemplate, /^## Investigacao$/m, "bug.md deve conter secao Investigacao");
  assert.match(bugTemplate, /^## Correcao$/m, "bug.md deve conter secao Correcao");
  assert.match(bugTemplate, /^## Teste$/m, "bug.md deve conter secao Teste");
  assert.match(bugTemplate, /passos objetivos para reproduzir/, "bug.md deve exigir reproducao objetiva");
  assert.match(bugTemplate, /preenchido a partir de `\/pbq-implement`/, "bug.md deve tratar Correcao como registro externo");
  assert.match(bugTemplate, /preenchido a partir de `\/pbq-test`/, "bug.md deve tratar Teste como registro externo");
  assert.match(bugTemplate, /rollback/, "bug.md deve exigir rollback");

  // spec-261118-1bb3: specs e bugs avaliam testes unitarios, integracao e e2e
  assert.match(bugTemplate, /^## Estrategia de Testes$/m, "bug.md deve conter Estrategia de Testes");
  assert.match(bugTemplate, /\| Unitario \|[\s\S]*\| Integracao \|[\s\S]*\| E2E \|/, "bug.md deve avaliar unitario, integracao e e2e");
  assert.match(bugTemplate, /teste de regressao que reproduza o bug e falhe antes da correcao/, "bug.md deve exigir teste de regressao");
  assert.match(bugTemplate, /exige justificativa explicita/, "bug.md deve exigir justificativa para dispensar regressao");
  assert.match(bugTemplate, /`\/pbq-bug` nao escreve testes/, "bug.md nao deve mandar /pbq-bug escrever testes");
  assert.ok(bugTemplate.indexOf("## Estrategia de Testes") < bugTemplate.indexOf("## Correcao"), "Estrategia de Testes deve vir antes de Correcao");
  for (const content of [claudeBugSkill, templateBugSkill]) {
    assert.match(content, /\*\*REQUIRED\*\*: fill `## Estrategia de Testes` in `bug\.md`/, "bug skill deve exigir Estrategia de Testes");
    assert.match(content, /regression test that reproduces the bug and fails before the fix/, "bug skill deve exigir teste de regressao");
    assert.match(content, /`\/pbq-bug` never writes tests/, "bug skill nao deve escrever testes");
  }
  assert.equal(templateBugSkill, claudeBugSkill, "template bug skill deve ser identica a instalada");

  const specTemplate = await readFile(path.join(root, ".plan-build-qa/harness/templates/spec.md"), "utf8");
  assert.match(specTemplate, /^## Estrategia de Testes$/m, "spec.md deve conter Estrategia de Testes");
  assert.match(specTemplate, /\| Unitario \|[\s\S]*\| Integracao \|[\s\S]*\| E2E \|/, "spec.md deve avaliar unitario, integracao e e2e");
  assert.match(specTemplate, /`nao` exige justificativa objetiva/, "spec.md deve exigir justificativa para nao");
  for (const content of [specSkill, templateSpecSkill]) {
    assert.match(content, /\*\*REQUIRED\*\*: when creating a spec, fill `## Estrategia de Testes`/, "spec skill deve exigir Estrategia de Testes");
    assert.match(content, /unit, integration and e2e/, "spec skill deve citar os tres niveis");
    assert.match(content, /`## Testes Planejados`/, "spec skill deve levar testes ao contrato");
  }
  assert.equal(templateSpecSkill, specSkill, "template spec skill deve ser identica a instalada");

  // spec-260921-7a1b package-6: skill retro deve ser instalada nos 3 adapters, identica, sem editar constitution/sensores
  const claudeRetroSkill = await readFile(path.join(root, ".claude/skills/pbq-retro/SKILL.md"), "utf8");
  assert.match(claudeRetroSkill, /\/pbq-retro/, "claude retro skill deve mencionar /pbq-retro");
  assert.match(claudeRetroSkill, /pbq analyze/, "claude retro skill deve orientar rodar pbq analyze");
  assert.match(claudeRetroSkill, /NEVER\*\* edit `\.plan-build-qa\/constitution\/`/, "claude retro skill nao pode editar constitution diretamente");
  assert.match(claudeRetroSkill, /revisar.*incrementar.*excluir|excluir.*incrementar.*revisar/s, "claude retro skill deve classificar achados em revisar/incrementar/excluir");
  assert.match(claudeRetroSkill, /`\/pbq-constitution`|`\/pbq-sensor`/, "claude retro skill deve encaminhar aplicacao para outras skills");

  const codexRetroSkill = await readFile(path.join(root, ".agents/skills/pbq-retro/SKILL.md"), "utf8");
  assert.match(codexRetroSkill, /\.claude\/skills\/pbq-retro\/SKILL\.md/);

  const templateRetroSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-retro/SKILL.md"), "utf8");
  assert.equal(templateRetroSkill, claudeRetroSkill, "template retro skill deve ser identica a instalada");

  // backlog-sync deve verificar MCP antes do arquivamento e apontar para o OVERVIEW
  // quando indisponivel, sem duplicar instrucoes de configuracao na skill.
  const claudeBacklogSyncSkill = await readFile(path.join(root, ".claude/skills/pbq-backlog-sync/SKILL.md"), "utf8");
  for (const rule of ["--archive", "--apply", "explicit, item-by-item confirmation", "Do not perform a test write",
    "Only after the MCP confirms success with an id/link", "Preserve the local folders", "Configurar o backlog-sync",
    "planned specs never started", "Exclude active work", "Skip archived items", "another tracker MCP"]) {
    assert.ok(claudeBacklogSyncSkill.includes(rule), rule);
  }
  assert.doesNotMatch(claudeBacklogSyncSkill, /@azure-devops\/mcp|--authentication|ado_mcp_project/, "skill nao deve conter instrucoes de setup");

  const codexBacklogSyncSkill = await readFile(path.join(root, ".agents/skills/pbq-backlog-sync/SKILL.md"), "utf8");
  assert.match(codexBacklogSyncSkill, /\.claude\/skills\/pbq-backlog-sync\/SKILL\.md/);

  const templateBacklogSyncSkill = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-backlog-sync/SKILL.md"), "utf8");
  assert.equal(templateBacklogSyncSkill, claudeBacklogSyncSkill, "template backlog-sync skill deve ser identica a instalada");

  const bugProgressTemplate = await readFile(path.join(root, ".plan-build-qa/harness/templates/bug-progress.md"), "utf8");
  assert.match(bugProgressTemplate, /1\. Investigacao/, "bug-progress deve conter etapa Investigacao");
  assert.match(bugProgressTemplate, /2\. Encaminhamento para implement/, "bug-progress deve encaminhar para implement");
  assert.match(bugProgressTemplate, /3\. Evidencia de test/, "bug-progress deve registrar evidencia de test");
  assert.doesNotMatch(bugProgressTemplate, /corrigindo|em teste/, "bug-progress nao deve usar estados de execucao direta");
  const bugsReadme = await readFile(path.join(root, ".plan-build-qa/bugs/README.md"), "utf8");
  assert.match(bugsReadme, /bug-YYMMDD-hex-slug/, "bugs README deve orientar novo padrao");
  assert.match(bugsReadme, /bug-NNN-slug/, "bugs README deve mencionar legado");

  // OVERVIEW.md deve ser instalado pelo init e conter os diagramas Mermaid
  const overview = await readFile(path.join(root, ".plan-build-qa/OVERVIEW.md"), "utf8");
  assert.match(overview, /mermaid/, "OVERVIEW.md deve conter blocos Mermaid");
  assert.match(overview, /Pipeline/, "OVERVIEW.md deve conter o diagrama de pipeline");
  assert.match(overview, /### Configurar o backlog-sync/, "OVERVIEW deve explicar configuracao do backlog-sync");
  for (const agent of ["Claude Code", "Codex", "Cursor"]) {
    assert.match(overview, new RegExp(`\\*\\*${agent}\\*\\*`), `OVERVIEW deve cobrir ${agent}`);
  }
  assert.match(overview, /organization.*project.*packageType/s);
  assert.match(overview, /Contexto Azure Boards/);
  assert.match(overview, /Nunca coloque PAT, token, senha/, "OVERVIEW deve manter segredos fora do MCP");
  const templateOverview = await readFile(path.join(cliDir, "templates/harness/OVERVIEW.md"), "utf8");
  assert.equal(overview, templateOverview, "OVERVIEW instalado e template devem ser identicos");

  const architecture = await readFile(path.join(root, ".plan-build-qa/constitution/architecture.md"), "utf8");
  assert.match(architecture, /Varredura Arquitetural Inicial/);
  assert.match(architecture, /Use a estrutura atual como evidencia/);
  assert.match(architecture, /NUNCA.*arquitetura atual/);

  const testingConstitution = await readFile(path.join(root, ".plan-build-qa/constitution/testing.md"), "utf8");
  assert.match(testingConstitution, /registry de sensores globais reutilizaveis/, "testing constitution deve declarar registry global");
  assert.match(testingConstitution, /Sensor local: vive no `contracts\/package-N\.md`/, "testing constitution deve declarar sensor local em contrato");
  assert.match(testingConstitution, /Promocao local -> global e decisao explicita/, "testing constitution deve orientar promocao explicita");
  assert.match(testingConstitution, /^## Avaliacao de Testes Automatizados$/m, "testing constitution deve exigir avaliacao de testes");
  assert.match(testingConstitution, /Todo bug recomenda ao menos um teste de regressao/, "testing constitution deve exigir regressao em bugs");

  const contractTemplate = await readFile(path.join(root, ".plan-build-qa/harness/templates/contract.md"), "utf8");
  assert.match(contractTemplate, /\| Sensor \| Scope \| Comando \| Motivo \|/, "contract template deve conter colunas local/global");
  assert.match(contractTemplate, /Scope: global/, "contract template deve orientar global");
  assert.match(contractTemplate, /Scope: local.*Scope: package/s, "contract template deve orientar local/package");
  assert.match(contractTemplate, /pbq sensor add --scope global/, "contract template deve orientar criacao global");
  assert.match(contractTemplate, /Nao cadastre sensor local/, "contract template nao deve orientar local no registry");
  assert.match(contractTemplate, /^## Testes Planejados$/m, "contract template deve conter Testes Planejados");
  assert.match(contractTemplate, /teste de regressao que reproduz o erro/, "contract template deve citar regressao de bug");

  const evaluationTemplate = await readFile(path.join(root, ".plan-build-qa/harness/templates/evaluation.md"), "utf8");
  assert.match(evaluationTemplate, /Resumo De Sensores/);
  assert.match(evaluationTemplate, /\| Sensor \| Obrigatorio \| Status \| Comando \| Exit Code \| Evidencia \|/);
  assert.match(evaluationTemplate, /sensor local obrigatorio tambem deve aparecer/, "evaluation template deve exigir local na tabela");
  assert.match(evaluationTemplate, /promocao local -> global deve ser decisao explicita/, "evaluation template deve orientar promocao explicita");

  const commitScript = await readFile(path.join(root, ".plan-build-qa/harness/scripts/run-commit.ps1"), "utf8");
  assert.match(commitScript, /npm run lint/);

  const commitResult =
    process.platform === "win32"
      ? spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, ".plan-build-qa/harness/scripts/run-commit.ps1")], {
          encoding: "utf8"
        })
      : spawnSync("sh", [path.join(root, ".plan-build-qa/harness/scripts/run-commit.sh")], {
          encoding: "utf8"
        });
  assert.equal(commitResult.status, 0, commitResult.stderr || commitResult.stdout);

  const addSensor = spawnSync(
    process.execPath,
    [cli, "sensor", "add", root, "--name", "browser-e2e", "--tier", "slow", "--command", "npm run test:e2e", "--reason", "smoke e2e"],
    { encoding: "utf8" }
  );
  assert.equal(addSensor.status, 0, addSensor.stderr || addSensor.stdout);

  const sensors = JSON.parse(await readFile(path.join(root, ".plan-build-qa/sensors.json"), "utf8"));
  assert.ok(sensors.sensors.some((sensor) => sensor.name === "browser-e2e" && sensor.tier === "slow"));

  const closeScript = await readFile(path.join(root, ".plan-build-qa/harness/scripts/run-close.ps1"), "utf8");
  assert.match(closeScript, /npm run test:e2e/);
  assert.match(closeScript, /dotnet test .*Tests\/App\.E2E\/App\.E2E\.csproj/);

  const status = spawnSync(process.execPath, [cli, "run", root, "--resume"], {
    encoding: "utf8"
  });
  assert.equal(status.status, 0, status.stderr || status.stdout);
  assert.match(status.stdout, /Autonomous Development Pipeline/);
  assert.match(status.stdout, /Sprints/);
  assert.match(status.stdout, /Activity/);

  const readme = await readFile(path.resolve("README.md"), "utf8");
  assert.match(readme, /pbq dashboard \. --output \.plan-build-qa\/dashboard/, "AC3: README documenta snapshot");
  assert.match(readme, /--serve --watch --port 4173/, "AC3: README documenta modo ao vivo");

  const dashboardFixtureRoot = await mkdtemp(path.join(tmpdir(), "pbq-dashboard-"));
  try {
    const fixtureSpecDir = path.join(dashboardFixtureRoot, ".plan-build-qa", "specs", "spec-001-demo");
    await mkdir(path.join(fixtureSpecDir, "contracts"), { recursive: true });
    await mkdir(path.join(fixtureSpecDir, "evaluations"), { recursive: true });
    await writeFile(
      path.join(dashboardFixtureRoot, ".plan-build-qa", "roadmap.md"),
      `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-demo | em andamento | 1 | 2026-06-18 | - | Implementar package 1 |
| spec-002-planned-only | planejado | - | 2026-06-17 | - | Aguardar |
`
    );
    await writeFile(
      path.join(fixtureSpecDir, "spec.md"),
      `# Spec: spec-001-demo

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | obj | planejado | medium: known-sensor |

## Riscos
`
    );
    await writeFile(
      path.join(fixtureSpecDir, "progress.md"),
      `# Progress

## Package Atual

Package 1

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | ok |
| 3. implement | em andamento |
| 4. test/qa | nao-aplicavel |
| 5. roadmap | pendente |

## Packages Concluidos

Nenhum.
`
    );
    await writeFile(
      path.join(fixtureSpecDir, "contracts", "package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Tier | Nome em sensors.json | Comando |
| --- | --- | --- | --- |
| known-sensor | medium | \`known-sensor\` | \`echo known\` |
| missing-sensor | medium | \`missing-sensor\` | \`echo missing\` |
`
    );
    await writeFile(
      path.join(fixtureSpecDir, "evaluations", "package-1.md"),
      `# Evaluation: Package 1

Score: 1

## Resumo De Sensores

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| known-sensor | medium | sim | passou | \`echo known\` | 0 | ok |
`
    );
    await writeFile(
      path.join(dashboardFixtureRoot, ".plan-build-qa", "sensors.json"),
      JSON.stringify(
        {
          version: 2,
          sensors: [{ name: "known-sensor", tier: "medium", on: ["close"], command: "echo known", enabled: true }]
        },
        null,
        2
      )
    );

    const dashboardJson = spawnSync(process.execPath, [cli, "dashboard", dashboardFixtureRoot, "--json"], {
      encoding: "utf8"
    });
    assert.equal(dashboardJson.status, 0, dashboardJson.stderr || dashboardJson.stdout);
    const dashboardData = JSON.parse(dashboardJson.stdout);
    assert.equal(dashboardData.schemaVersion, 1);
    assert.equal(typeof dashboardData.generatedAt, "string");
    assert.equal(dashboardData.root, dashboardFixtureRoot);
    assert.ok(Array.isArray(dashboardData.specs));
    assert.ok(dashboardData.summary.specsByStatus["em andamento"] >= 1);

    const plannedOnly = dashboardData.specs.find((spec) => spec.name === "spec-002-planned-only");
    assert.equal(plannedOnly.materialized, false, "AC3: spec so no roadmap deve aparecer nao materializada");
    assert.equal(plannedOnly.status, "planejado");
    assert.equal(plannedOnly.updatedAt, "2026-06-17", "AC6: data de roadmap exposta no modelo");

    const materialized = dashboardData.specs.find((spec) => spec.name === "spec-001-demo");
    assert.equal(materialized.materialized, true);
    assert.equal(materialized.integrity, "warning");
    assert.match(materialized.integrityReason, /missing-sensor/, "motivo da integridade deve ficar explicito no modelo");
    assert.ok(Array.isArray(materialized.progress.stages), "AC4: etapas devem entrar no modelo");
    assert.ok(materialized.progress.stages.some((stage) => stage.stage === "1. spec" && stage.status === "ok"));
    assert.equal(dashboardData.specs[0]?.name, "spec-001-demo", "AC6: ordenacao default usa spec mais atual primeiro");
    const pkg1 = materialized.packages.find((pkg) => pkg.number === 1);
    assert.equal(pkg1.contractExists, true, "AC4: contrato presente");
    assert.equal(pkg1.evaluationExists, true, "AC4: evaluation presente");
    assert.equal(pkg1.score, 1, "AC4: score parseado");
    assert.ok(pkg1.requiredSensors.some((sensor) => sensor.name === "known-sensor"), "AC5: sensor conhecido exposto");
    assert.ok(materialized.warnings.some((warning) => /missing-sensor/.test(warning)), "AC5: warning para sensor ausente");

    const dashboardOutDir = path.join(dashboardFixtureRoot, "dashboard-out");
    const dashboardWrite = spawnSync(
      process.execPath,
      [cli, "dashboard", dashboardFixtureRoot, "--json", "--output", dashboardOutDir],
      { encoding: "utf8" }
    );
    assert.equal(dashboardWrite.status, 0, dashboardWrite.stderr || dashboardWrite.stdout);
    assert.match(dashboardWrite.stdout, /Dashboard snapshot written/);
    const writtenJson = JSON.parse(await readFile(path.join(dashboardOutDir, "status.json"), "utf8"));
    assert.equal(writtenJson.schemaVersion, 1, "AC6: arquivo escrito com schema esperado");
    const writtenHtml = await readFile(path.join(dashboardOutDir, "index.html"), "utf8");
    assert.match(writtenHtml, /PBQ Dashboard/);
    assert.match(writtenHtml, /class="topbar"/);
    assert.match(writtenHtml, /class="metrics"/);
    assert.match(writtenHtml, /Registro das etapas/);
    assert.match(writtenHtml, /Distribuicao das specs/);
    assert.match(writtenHtml, /conic-gradient/);
    assert.match(writtenHtml, /id="pbq-flow"/);
    assert.match(writtenHtml, /id="flow-spec"/);
    assert.match(writtenHtml, /id="flow-package"/);
    assert.match(writtenHtml, /aria-label="Etapas PBQ"/);
    assert.match(writtenHtml, /Concluido \(declarado\)/);
    assert.match(writtenHtml, /Confirmado por evaluation/);
    assert.match(writtenHtml, /Sem registro/);
    assert.match(writtenHtml, /Nao se aplica/);
    assert.match(writtenHtml, /contrato nao comprova|existencia do arquivo nao comprova/);
    assert.match(writtenHtml, /data-flow-state="conflict"/, "Score 1 sem sensor obrigatorio deve sinalizar divergencia");
    assert.match(writtenHtml, /data-flow-state="running"/);
    assert.match(writtenHtml, /data-flow-state="pending"/);
    assert.match(writtenHtml, /missing-sensor/);
    assert.match(writtenHtml, /spec-002-planned-only/);
    assert.match(writtenHtml, /main\s*\{\s*width:\s*100%/i);
    for (const id of ["filter-spec-text", "filter-spec-status", "filter-spec-integrity", "filter-spec-sort", "filter-empty", "filter-count", "integrity-matrix", "pbq-dashboard-data"]) {
      assert.ok(writtenHtml.includes(`id="${id}"`), `controle/estado preservado: ${id}`);
    }
    assert.match(writtenHtml, /applyDashboardFilters/);
    assert.match(writtenHtml, /applyDashboardSort/);
    assert.match(writtenHtml, /Ver packages \(1\)/);
    assert.match(writtenHtml, /Contrato: presente/);
    assert.match(writtenHtml, /Evaluation: presente/);
    assert.match(writtenHtml, /Score: 1/);
    assert.match(writtenHtml, /sensores do package/i);
    assert.match(writtenHtml, /Indicadores do topo representam o projeto inteiro/);
    assert.match(writtenHtml, /@media\(max-width:800px\)/);
    assert.doesNotMatch(writtenHtml, /<(?:script|link)[^>]+(?:src|href)=["']https?:/, "snapshot funciona sem recursos externos");
    assert.ok(writtenHtml.indexOf("spec-001-demo") < writtenHtml.indexOf("spec-002-planned-only"));
    assert.deepEqual(materialized.artifacts, { spec: true, progress: true, roadmap: true });
    assert.deepEqual(plannedOnly.artifacts, { spec: false, progress: false, roadmap: true });

    const promptJson = writtenHtml.split('<script id="pbq-analysis-prompts" type="application/json">')[1]?.split("</script>")[0];
    assert.ok(promptJson, "spec-specific analysis prompts are embedded as safe JSON");
    const prompts = JSON.parse(promptJson);
    assert.equal(prompts.length, dashboardData.specs.length);
    assert.equal((writtenHtml.match(/<button[^>]+data-analysis-prompt="/g) || []).length, dashboardData.specs.length, "each row has an analysis action");
    for (let index = 0; index < dashboardData.specs.length; index++) {
      const spec = dashboardData.specs[index];
      const prompt = prompts[index];
      assert.ok(prompt.includes(spec.name));
      assert.ok(prompt.includes(dashboardFixtureRoot));
      assert.ok(prompt.includes(`.plan-build-qa/specs/${spec.name}/`));
      assert.ok(prompt.includes(`Status no snapshot: ${spec.status}`));
      assert.match(prompt, /codigo e os testes relevantes/);
      for (const other of dashboardData.specs) if (other.name !== spec.name) assert.ok(!prompt.includes(other.name), "prompt does not mix specs");
    }
    assert.ok(writtenHtml.includes('<dialog id="spec-analysis-dialog"'));
    assert.ok(writtenHtml.includes('aria-haspopup="dialog"'));
    assert.ok(writtenHtml.includes('<textarea id="spec-analysis-text" readonly'));
    assert.ok(writtenHtml.includes('Copia automatica indisponivel'));
    assert.ok(writtenHtml.includes('promptText.select()'));

    const serverPort = 43173;
    const liveDir = path.join(dashboardFixtureRoot, "dashboard-live");
    const dashboardServer = spawn(
      process.execPath,
      [cli, "dashboard", dashboardFixtureRoot, "--serve", "--watch", "--port", String(serverPort), "--output", liveDir],
      { stdio: ["ignore", "pipe", "pipe"] }
    );
    try {
      await waitFor(async () => {
        const response = await fetch(`http://127.0.0.1:${serverPort}/`);
        if (!response.ok) throw new Error(`status ${response.status}`);
      }, 10000);

      const liveIndex = await fetch(`http://127.0.0.1:${serverPort}/`);
      assert.equal(liveIndex.status, 200, "AC1: / deve responder 200");
      const liveStatus = await fetch(`http://127.0.0.1:${serverPort}/status.json`);
      assert.equal(liveStatus.status, 200, "AC1: /status.json deve responder 200");

      await writeFile(
        path.join(dashboardFixtureRoot, ".plan-build-qa", "roadmap.md"),
        `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-demo | em andamento | 1 | 2026-06-18 | - | Implementar package 1 |
| spec-002-planned-only | planejado | - | 2026-06-18 | - | Aguardar |
| spec-003-live-watch | bloqueado | - | 2026-06-18 | - | Revisar |
`
      );

      await waitFor(async () => {
        const updated = JSON.parse(await readFile(path.join(liveDir, "status.json"), "utf8"));
        if (!updated.specs.some((spec) => spec.name === "spec-003-live-watch")) {
          throw new Error("watch ainda nao regenerou");
        }
      }, 10000);
    } finally {
      dashboardServer.kill();
      await onceExit(dashboardServer);
    }
  } finally {
    await rm(dashboardFixtureRoot, { recursive: true, force: true });
  }

  // A current progress board is not evidence for historical packages.
  const flowRoot = await mkdtemp(path.join(tmpdir(), "pbq-flow-evidence-"));
  try {
    const harness = path.join(flowRoot, ".plan-build-qa");
    const specDir = path.join(harness, "specs/spec-001-flow");
    const output = path.join(flowRoot, "out");
    await mkdir(path.join(specDir, "contracts"), { recursive: true });
    await mkdir(path.join(specDir, "evaluations"), { recursive: true });
    await writeFile(path.join(harness, "roadmap.md"), `| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-flow | em andamento | 2 | 2026-11-12 | - | - |
`);
    await writeFile(path.join(specDir, "spec.md"), `# Spec: flow

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Old | concluido | one |
| 2 | Current | em andamento | one |
`);
    const progress = `# Progress

## Package Atual
Package 2

| Etapa | Status |
| --- | --- |
| 1. spec | ok |
| 2. contract (validacao) | pendente |
| 3. implement | em andamento |
| 4. test/qa | nao-aplicavel |
| 5. roadmap | falhou |
`;
    await writeFile(path.join(specDir, "progress.md"), progress);
    const contract = `# Contract

## Sensores Obrigatorios

| Sensor | Scope | Comando | Motivo |
| --- | --- | --- | --- |
| one | local | echo ok | Test |
`;
    await writeFile(path.join(specDir, "contracts/package-1.md"), contract);
    await writeFile(path.join(specDir, "contracts/package-2.md"), contract);
    const evaluation = `# Evaluation

Score: 1

| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- | --- |
| one | - | sim | passou | echo ok | 0 | ok |
`;
    await writeFile(path.join(specDir, "evaluations/package-1.md"), evaluation);
    const generateFlow = async () => {
      const result = spawnSync(process.execPath, [cli, "dashboard", flowRoot, "--output", output], { encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr || result.stdout);
      return readFile(path.join(output, "index.html"), "utf8");
    };
    const template = (html, number) => html.match(new RegExp(`<template id="flow-0-${number}">([\\s\\S]*?)</template>`))?.[1] || "";
    let html = await generateFlow();
    const current = template(html, 2), historical = template(html, 1);
    assert.match(current, /data-stage="2" data-flow-state="pending"/, "contract file does not prove contract-check execution");
    assert.match(current, /data-stage="3" data-flow-state="running"/);
    assert.match(current, /data-stage="4" data-flow-state="skipped"/);
    assert.match(current, /data-stage="5" data-flow-state="failed"/);
    assert.match(historical, /data-stage="2" data-flow-state="missing"/, "old packages must not inherit the current board");
    assert.match(historical, /data-stage="3" data-flow-state="missing"/);
    assert.match(historical, /data-stage="4" data-flow-state="verified"/);
    assert.doesNotMatch(historical, /data-flow-state="reported"/);
    const reviewPrompt = (source) => JSON.parse(source.split('<script id="pbq-analysis-prompts" type="application/json">')[1].split("</script>")[0])[0];
    const prompt = reviewPrompt(html);
    assert.match(prompt, /Confirme o status atual no roadmap/);
    assert.match(prompt, /packages abertos ou em andamento/);
    assert.match(prompt, /Implemente o trabalho restante dos packages com contrato aprovado/);
    assert.match(prompt, /execute os sensores obrigatorios/);
    assert.match(prompt, /Preserve entregas aceitas/);

    await writeFile(path.join(specDir, "evaluations/package-1.md"), evaluation.replace("passou", "pendente"));
    html = await generateFlow();
    assert.match(template(html, 1), /data-stage="4" data-flow-state="conflict"/, "Score 1 with pending mandatory sensor is inconsistent");
    await writeFile(path.join(specDir, "evaluations/package-1.md"), evaluation.replace("Score: 1", "Score: 0").replace("passou", "falhou"));
    html = await generateFlow();
    assert.match(template(html, 1), /data-stage="4" data-flow-state="failed"/);
    await writeFile(path.join(specDir, "progress.md"), progress.replace("Package 2", "Package 3"));
    html = await generateFlow();
    assert.match(template(html, 2), /Package atual diverge/);
    assert.match(template(html, 2), /data-stage="3" data-flow-state="missing"/);
    await rm(path.join(specDir, "progress.md"));
    await rm(path.join(specDir, "spec.md"));
    await writeFile(path.join(specDir, "evaluations/package-1.md"), evaluation.replaceAll("one", '<img src=x onerror="alert(1)">'));
    html = await generateFlow();
    assert.match(template(html, 2), /data-stage="1" data-flow-state="missing"/, "directory alone does not prove spec artifact exists");
    assert.ok(html.includes("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;"));
    assert.doesNotMatch(html, /<img src=x/, "sensor names must not become executable markup");
    await rm(path.join(harness, "specs"), { recursive: true, force: true });
    await writeFile(path.join(harness, "roadmap.md"), "# Empty roadmap\n");
    html = await generateFlow();
    assert.match(html, /Nenhuma spec registrada/);
    assert.match(html, /id="flow-spec" disabled/);
    assert.doesNotMatch(html, /NaN|Infinity/);
  } finally {
    await rm(flowRoot, { recursive: true, force: true });
  }

  const analyzeRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-"));
  try {
    await mkdir(path.join(analyzeRoot, ".plan-build-qa", "specs", "spec-001-demo", "contracts"), { recursive: true });
    await writeFile(
      path.join(analyzeRoot, ".plan-build-qa", "roadmap.md"),
      `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-demo | em andamento | 1 | 2026-05-23 | - | Implementar package 1 |
`
    );
    await writeFile(
      path.join(analyzeRoot, ".plan-build-qa", "specs", "spec-001-demo", "progress.md"),
      `# Progress

## Estado Atual

\`em andamento\`

## Packages Concluidos

Nenhum.
`
    );
    await writeFile(
      path.join(analyzeRoot, ".plan-build-qa", "specs", "spec-001-demo", "contracts", "package-1.md"),
      "# Contract: Package 1\n"
    );

    const analyzeValid = spawnSync(process.execPath, [cli, "analyze", analyzeRoot], {
      encoding: "utf8"
    });
    assert.equal(analyzeValid.status, 0, analyzeValid.stderr || analyzeValid.stdout);
    assert.match(analyzeValid.stdout, /Resultado: OK/);
    assert.match(analyzeValid.stdout, /Violations: nenhuma/);
  } finally {
    await rm(analyzeRoot, { recursive: true, force: true });
  }

  // spec-013 package-1: spec planejada sem pasta materializada deve ser warning, nao violation
  const analyzePlannedMissingRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-planned-missing-"));
  try {
    await mkdir(path.join(analyzePlannedMissingRoot, ".plan-build-qa"), { recursive: true });
    await writeFile(
      path.join(analyzePlannedMissingRoot, ".plan-build-qa", "roadmap.md"),
      `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-planned | planejado | - | 2026-06-25 | - | Criar spec quando priorizada |
`
    );
    const plannedMissing = spawnSync(process.execPath, [cli, "analyze", analyzePlannedMissingRoot], { encoding: "utf8" });
    assert.equal(plannedMissing.status, 0, plannedMissing.stderr || plannedMissing.stdout);
    assert.match(plannedMissing.stdout, /Warnings:/, "spec planejada sem pasta deve aparecer como warning");
    assert.match(plannedMissing.stdout, /pasta da spec ausente/, "warning deve explicar pasta ausente");
    assert.match(plannedMissing.stdout, /Resultado: OK/, "warning nao deve falhar analyze sem --strict");
  } finally {
    await rm(analyzePlannedMissingRoot, { recursive: true, force: true });
  }

  const buildAnalyzeFixture = async (rootDir, overrides = {}) => {
    await mkdir(path.join(rootDir, ".plan-build-qa", "specs", "spec-001-demo", "contracts"), { recursive: true });
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "roadmap.md"),
      overrides.roadmap ?? `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-demo | em andamento | 1 | 2026-05-23 | - | Implementar package 1 |
`
    );
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "specs", "spec-001-demo", "progress.md"),
      overrides.progress ?? `# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nNenhum.\n`
    );
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "specs", "spec-001-demo", "contracts", "package-1.md"),
      overrides.contract ?? "# Contract: Package 1\n\n## Sensores Obrigatorios\n\n- Fast | `known-sensor` | `cmd`\n"
    );
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "sensors.json"),
      overrides.sensors ?? JSON.stringify({ version: 1, sensors: [{ name: "known-sensor", tier: "fast", command: "cmd", enabled: true }] })
    );
  };

  const analyzeStatusRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-status-"));
  try {
    await buildAnalyzeFixture(analyzeStatusRoot, {
      roadmap: `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-demo | fazendo | 1 | 2026-05-23 | - | Implementar package 1 |
`
    });
    const invalid = spawnSync(process.execPath, [cli, "analyze", analyzeStatusRoot], { encoding: "utf8" });
    assert.equal(invalid.status, 1, invalid.stderr || invalid.stdout);
    assert.match(invalid.stdout, /status invalido no roadmap: "fazendo"/);
  } finally {
    await rm(analyzeStatusRoot, { recursive: true, force: true });
  }

  const analyzeStatusValidRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-status-ok-"));
  try {
    await buildAnalyzeFixture(analyzeStatusValidRoot);
    const valid = spawnSync(process.execPath, [cli, "analyze", analyzeStatusValidRoot], { encoding: "utf8" });
    assert.equal(valid.status, 0, valid.stderr || valid.stdout);
    assert.doesNotMatch(valid.stdout, /status invalido no roadmap/);
  } finally {
    await rm(analyzeStatusValidRoot, { recursive: true, force: true });
  }

  const analyzeModernSpecRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-modern-spec-"));
  try {
    const modernName = "spec-260704-a7f3-demo";
    await buildAnalyzeFixture(analyzeModernSpecRoot, {
      roadmap: `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| ${modernName} | em andamento | 1 | 2026-07-04 | - | Implementar package 1 |
`
    });
    const oldDir = path.join(analyzeModernSpecRoot, ".plan-build-qa", "specs", "spec-001-demo");
    const modernDir = path.join(analyzeModernSpecRoot, ".plan-build-qa", "specs", modernName);
    await rm(modernDir, { recursive: true, force: true });
    await renameForTest(oldDir, modernDir);
    const modern = spawnSync(process.execPath, [cli, "analyze", analyzeModernSpecRoot], { encoding: "utf8" });
    assert.equal(modern.status, 0, modern.stderr || modern.stdout);
    assert.match(modern.stdout, /em 1 specs/, "spec-YYMMDD-hex deve ser contada pelo analyze");
    assert.doesNotMatch(modern.stdout, /Nenhuma spec encontrada/, "novo padrao nao deve ser ignorado");
  } finally {
    await rm(analyzeModernSpecRoot, { recursive: true, force: true });
  }

  // spec-016 package-1: nome entre crases e status com emoji devem ser tolerados
  const analyzeDecoratedRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-decorated-"));
  try {
    await buildAnalyzeFixture(analyzeDecoratedRoot, {
      roadmap: `# Roadmap

## Mapa De Epicos

| Epico | Status | Nota |
| --- | --- | --- |
| onda-5-cs-finalizacao | ✅ concluido | linha de indice sem pasta de spec |

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| \`spec-001-demo\` | ✅ concluido | 1 | 2026-05-24 | - | - |
`,
      progress: `# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nPackage 1\n`
    });
    await mkdir(path.join(analyzeDecoratedRoot, ".plan-build-qa", "specs", "spec-001-demo", "evaluations"), { recursive: true });
    await writeFile(
      path.join(analyzeDecoratedRoot, ".plan-build-qa", "specs", "spec-001-demo", "evaluations", "package-1.md"),
      "# Evaluation: Package 1\n\nScore: 1\n"
    );
    const decorated = spawnSync(process.execPath, [cli, "analyze", analyzeDecoratedRoot], { encoding: "utf8" });
    assert.equal(decorated.status, 0, decorated.stderr || decorated.stdout);
    assert.doesNotMatch(decorated.stdout, /Nenhuma spec encontrada/, "nome entre crases deve ser reconhecido");
    assert.doesNotMatch(decorated.stdout, /status invalido no roadmap/, "status com emoji deve normalizar para concluido");
    assert.match(decorated.stdout, /em 1 specs/, "linha de epico sem spec-NNN nao deve ser contada como spec");
  } finally {
    await rm(analyzeDecoratedRoot, { recursive: true, force: true });
  }

  const analyzeDivergentRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-divergent-"));
  try {
    await buildAnalyzeFixture(analyzeDivergentRoot, {
      progress: `# Progress\n\n## Package Atual\n\nPackage 2\n\n## Packages Concluidos\n\nNenhum.\n`
    });
    const divergent = spawnSync(process.execPath, [cli, "analyze", analyzeDivergentRoot], { encoding: "utf8" });
    assert.equal(divergent.status, 1, divergent.stderr || divergent.stdout);
    assert.match(divergent.stdout, /Package Atual divergente - roadmap=1, progress\.md=2/);
  } finally {
    await rm(analyzeDivergentRoot, { recursive: true, force: true });
  }

  const analyzeCoherentRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-coherent-"));
  try {
    await buildAnalyzeFixture(analyzeCoherentRoot);
    const coherent = spawnSync(process.execPath, [cli, "analyze", analyzeCoherentRoot], { encoding: "utf8" });
    assert.equal(coherent.status, 0, coherent.stderr || coherent.stdout);
    assert.doesNotMatch(coherent.stdout, /Package Atual divergente/);
  } finally {
    await rm(analyzeCoherentRoot, { recursive: true, force: true });
  }

  // spec-018: numeros soltos na prosa de "Packages Concluidos" nao viram packages concluidos
  const analyzeClosedProseRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-closed-prose-"));
  try {
    await buildAnalyzeFixture(analyzeClosedProseRoot, {
      progress: `# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nPackage 1 - fechado com Score 1; sensor exit 0; validacao dos AC 1-6.\n`
    });
    await mkdir(path.join(analyzeClosedProseRoot, ".plan-build-qa", "specs", "spec-001-demo", "evaluations"), { recursive: true });
    await writeFile(
      path.join(analyzeClosedProseRoot, ".plan-build-qa", "specs", "spec-001-demo", "evaluations", "package-1.md"),
      "# Evaluation: Package 1\n\nScore: 1\n"
    );
    const closedProse = spawnSync(process.execPath, [cli, "analyze", analyzeClosedProseRoot], { encoding: "utf8" });
    assert.equal(closedProse.status, 0, closedProse.stderr || closedProse.stdout);
    assert.doesNotMatch(closedProse.stdout, /package concluido 0/, "exit 0 nao deve virar package concluido");
    assert.doesNotMatch(closedProse.stdout, /package concluido 6/, "AC 1-6 nao deve virar package concluido");
    assert.doesNotMatch(closedProse.stdout, /evaluation ausente/, "package 1 tem evaluation; nao deve faltar nenhuma");
  } finally {
    await rm(analyzeClosedProseRoot, { recursive: true, force: true });
  }

  const analyzeUnknownSensorRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-unknown-sensor-"));
  try {
    await buildAnalyzeFixture(analyzeUnknownSensorRoot, {
      contract: "# Contract: Package 1\n\n## Sensores Obrigatorios\n\n- Fast | `ghost-sensor` | `cmd`\n"
    });
    const unknown = spawnSync(process.execPath, [cli, "analyze", analyzeUnknownSensorRoot], { encoding: "utf8" });
    assert.equal(unknown.status, 1, unknown.stderr || unknown.stdout);
    assert.match(unknown.stdout, /sensor obrigatorio "ghost-sensor" nao cadastrado em sensors\.json/);
  } finally {
    await rm(analyzeUnknownSensorRoot, { recursive: true, force: true });
  }

  const analyzeKnownSensorRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-known-sensor-"));
  try {
    await buildAnalyzeFixture(analyzeKnownSensorRoot);
    const known = spawnSync(process.execPath, [cli, "analyze", analyzeKnownSensorRoot], { encoding: "utf8" });
    assert.equal(known.status, 0, known.stderr || known.stdout);
    assert.doesNotMatch(known.stdout, /nao cadastrado em sensors\.json/);
  } finally {
    await rm(analyzeKnownSensorRoot, { recursive: true, force: true });
  }

  const analyzeSummaryRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-summary-"));
  try {
    await buildAnalyzeFixture(analyzeSummaryRoot);
    const summary = spawnSync(process.execPath, [cli, "analyze", analyzeSummaryRoot], { encoding: "utf8" });
    assert.equal(summary.status, 0, summary.stderr || summary.stdout);
    assert.match(summary.stdout, /\[pbq\] Resumo: 0 violacoes, 0 warnings em 1 specs/);
    assert.match(summary.stdout, /Resumo:[\s\S]*Resultado:/);
  } finally {
    await rm(analyzeSummaryRoot, { recursive: true, force: true });
  }

  const analyzeWarningOnlyRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-warn-only-"));
  try {
    await buildAnalyzeFixture(analyzeWarningOnlyRoot, {
      contract: "# Contract: Package 1\n\n## Sensores Obrigatorios\n\n- `cmd-sem-nome-cadastrado`\n"
    });
    const lenient = spawnSync(process.execPath, [cli, "analyze", analyzeWarningOnlyRoot], { encoding: "utf8" });
    assert.equal(lenient.status, 0, lenient.stderr || lenient.stdout);
    assert.match(lenient.stdout, /sensor obrigatorio citado sem nome/);
    assert.match(lenient.stdout, /Resultado: OK/);

    const strict = spawnSync(process.execPath, [cli, "analyze", analyzeWarningOnlyRoot, "--strict"], { encoding: "utf8" });
    assert.equal(strict.status, 1, strict.stderr || strict.stdout);
    assert.match(strict.stdout, /Resultado: FALHOU/);
  } finally {
    await rm(analyzeWarningOnlyRoot, { recursive: true, force: true });
  }

  const analyzeBrokenSensorsRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-broken-sensors-"));
  try {
    await buildAnalyzeFixture(analyzeBrokenSensorsRoot, {
      sensors: "{ not valid json"
    });
    const broken = spawnSync(process.execPath, [cli, "analyze", analyzeBrokenSensorsRoot], { encoding: "utf8" });
    assert.equal(broken.status, 0, broken.stderr || broken.stdout);
    assert.match(broken.stdout, /sensors\.json invalido/);

    const brokenStrict = spawnSync(process.execPath, [cli, "analyze", analyzeBrokenSensorsRoot, "--strict"], { encoding: "utf8" });
    assert.equal(brokenStrict.status, 1, brokenStrict.stderr || brokenStrict.stdout);
  } finally {
    await rm(analyzeBrokenSensorsRoot, { recursive: true, force: true });
  }

  // spec-020 package-1: matriz de packages (declarado ∪ contracts ∪ evaluations)
  const buildMatrixFixture = async (rootDir, opts) => {
    const specDir = path.join(rootDir, ".plan-build-qa", "specs", "spec-001-demo");
    await mkdir(path.join(specDir, "contracts"), { recursive: true });
    await mkdir(path.join(specDir, "evaluations"), { recursive: true });
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "roadmap.md"),
      `# Roadmap\n\n## Specs\n\n| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |\n| --- | --- | --- | --- | --- | --- |\n| spec-001-demo | em andamento | 1 | 2026-05-31 | - | - |\n`
    );
    const tableRows = opts.declaredRows.map((tok) => `| ${tok} | obj | planejado | s |`).join("\n");
    await writeFile(
      path.join(specDir, "spec.md"),
      `# Spec: spec-001-demo\n\n## Packages\n\n| Package | Objetivo | Estado | Sensores |\n| --- | --- | --- | --- |\n${tableRows}\n\n## Riscos\n`
    );
    const closedLines = (opts.closed || []).map((n) => `- Package ${n} fechado.`).join("\n");
    await writeFile(
      path.join(specDir, "progress.md"),
      `# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\n${closedLines || "Nenhum."}\n`
    );
    for (const c of opts.contracts || []) {
      await writeFile(path.join(specDir, "contracts", `package-${c}.md`), `# Contract: Package ${c}\n`);
    }
    for (const e of opts.evaluations || []) {
      const score = (opts.scores && opts.scores[e] !== undefined) ? opts.scores[e] : 1;
      await writeFile(path.join(specDir, "evaluations", `package-${e}.md`), `# Evaluation: Package ${e}\n\nScore: ${score}\n`);
    }
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "sensors.json"),
      JSON.stringify({ version: 2, sensors: [] })
    );
  };

  // AC1: sub-package package-1.1.md → violação de numeração inválida
  const mxSub = await mkdtemp(path.join(tmpdir(), "pbq-mx-sub-"));
  try {
    await buildMatrixFixture(mxSub, { declaredRows: ["1"], contracts: ["1", "1.1"], evaluations: ["1"] });
    const out = spawnSync(process.execPath, [cli, "analyze", mxSub], { encoding: "utf8" });
    assert.equal(out.status, 1, out.stderr || out.stdout);
    assert.match(out.stdout, /numeração inválida: package-1\.1\.md/, "AC1: sub-package deve gerar violação");
  } finally {
    await rm(mxSub, { recursive: true, force: true });
  }

  // AC2: materializado {1,2,3,8,10} → buracos 4,5,6,7,9
  const mxHoles = await mkdtemp(path.join(tmpdir(), "pbq-mx-holes-"));
  try {
    await buildMatrixFixture(mxHoles, {
      declaredRows: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"],
      contracts: ["1", "2", "3", "8", "10"],
      evaluations: ["1", "2", "3", "8", "10"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxHoles], { encoding: "utf8" });
    assert.equal(out.status, 1, out.stderr || out.stdout);
    assert.match(out.stdout, /buracos: faltam 4, 5, 6, 7, 9/, "AC2: deve listar buracos");
  } finally {
    await rm(mxHoles, { recursive: true, force: true });
  }

  // AC3: evaluation 8 sem contract → órfã
  const mxOrphan = await mkdtemp(path.join(tmpdir(), "pbq-mx-orphan-"));
  try {
    await buildMatrixFixture(mxOrphan, {
      declaredRows: ["1", "2", "3", "8"],
      contracts: ["1", "2", "3"],
      evaluations: ["1", "2", "3", "8"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxOrphan], { encoding: "utf8" });
    assert.equal(out.status, 1, out.stderr || out.stdout);
    assert.match(out.stdout, /evaluation package-8 sem contract correspondente/, "AC3: evaluation órfã");
  } finally {
    await rm(mxOrphan, { recursive: true, force: true });
  }

  // AC4: materializado 10 — sem 9+ → violação; com 9+ → sem violação
  const mxUndeclared = await mkdtemp(path.join(tmpdir(), "pbq-mx-undeclared-"));
  try {
    await buildMatrixFixture(mxUndeclared, {
      declaredRows: ["1", "2", "3"],
      contracts: ["1", "2", "3", "10"],
      evaluations: ["1", "2", "3", "10"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxUndeclared], { encoding: "utf8" });
    assert.match(out.stdout, /package 10 materializado mas ausente da tabela/, "AC4a: sem 9+ deve flagar");
  } finally {
    await rm(mxUndeclared, { recursive: true, force: true });
  }
  const mxOpenEnded = await mkdtemp(path.join(tmpdir(), "pbq-mx-open-"));
  try {
    await buildMatrixFixture(mxOpenEnded, {
      declaredRows: ["1", "2", "3", "9+"],
      contracts: ["1", "2", "3", "10"],
      evaluations: ["1", "2", "3", "10"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxOpenEnded], { encoding: "utf8" });
    assert.doesNotMatch(out.stdout, /package 10 materializado mas ausente da tabela/, "AC4b: 9+ cobre o 10");
  } finally {
    await rm(mxOpenEnded, { recursive: true, force: true });
  }

  // AC5: evaluation Score 0 em package fechado → violação
  const mxScore = await mkdtemp(path.join(tmpdir(), "pbq-mx-score-"));
  try {
    await buildMatrixFixture(mxScore, {
      declaredRows: ["1"],
      contracts: ["1"],
      evaluations: ["1"],
      scores: { "1": 0 },
      closed: ["1"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxScore], { encoding: "utf8" });
    assert.equal(out.status, 1, out.stderr || out.stdout);
    assert.match(out.stdout, /package 1 fechado mas evaluation tem Score 0/, "AC5: Score 0 em fechado");
  } finally {
    await rm(mxScore, { recursive: true, force: true });
  }

  // AC6: matriz coerente {1,2,3} → 0 violações
  const mxCoherent = await mkdtemp(path.join(tmpdir(), "pbq-mx-coherent-"));
  try {
    await buildMatrixFixture(mxCoherent, {
      declaredRows: ["1", "2", "3"],
      contracts: ["1", "2", "3"],
      evaluations: ["1", "2", "3"],
      closed: ["1", "2", "3"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxCoherent], { encoding: "utf8" });
    assert.equal(out.status, 0, out.stderr || out.stdout);
    assert.match(out.stdout, /Violations: nenhuma/, "AC6: matriz coerente sem violação");
  } finally {
    await rm(mxCoherent, { recursive: true, force: true });
  }

  // AC7: declarado 4 sem contract → warning, não violação
  const mxDeclared = await mkdtemp(path.join(tmpdir(), "pbq-mx-declared-"));
  try {
    await buildMatrixFixture(mxDeclared, {
      declaredRows: ["1", "2", "3", "4"],
      contracts: ["1", "2", "3"],
      evaluations: ["1", "2", "3"],
      closed: ["1", "2", "3"]
    });
    const out = spawnSync(process.execPath, [cli, "analyze", mxDeclared], { encoding: "utf8" });
    assert.equal(out.status, 0, out.stderr || out.stdout);
    assert.match(out.stdout, /package 4 declarado na spec sem contract/, "AC7: warning de declarado-sem-contract");
    assert.match(out.stdout, /Resultado: OK/, "AC7: warning não falha o analyze");
  } finally {
    await rm(mxDeclared, { recursive: true, force: true });
  }

  // spec-020 package-2: enforcement de sensores na evaluation
  const buildEnforceFixture = async (rootDir, { contractSensorTable, evalSensorTable }) => {
    const specDir = path.join(rootDir, ".plan-build-qa", "specs", "spec-001-demo");
    await mkdir(path.join(specDir, "contracts"), { recursive: true });
    await mkdir(path.join(specDir, "evaluations"), { recursive: true });
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "roadmap.md"),
      `# Roadmap\n\n## Specs\n\n| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |\n| --- | --- | --- | --- | --- | --- |\n| spec-001-demo | em andamento | 1 | 2026-05-31 | - | - |\n`
    );
    await writeFile(
      path.join(specDir, "spec.md"),
      `# Spec: spec-001-demo\n\n## Packages\n\n| Package | Objetivo | Estado | Sensores |\n| --- | --- | --- | --- |\n| 1 | obj | planejado | s |\n\n## Riscos\n`
    );
    await writeFile(path.join(specDir, "progress.md"), `# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nPackage 1 fechado.\n`);
    await writeFile(
      path.join(specDir, "contracts", "package-1.md"),
      `# Contract: Package 1\n\n## Sensores Obrigatorios\n\n${contractSensorTable}\n`
    );
    await writeFile(
      path.join(specDir, "evaluations", "package-1.md"),
      `# Evaluation: Package 1\n\nScore: 1\n\n## Resumo De Sensores\n\n${evalSensorTable}\n`
    );
    await writeFile(
      path.join(rootDir, ".plan-build-qa", "sensors.json"),
      JSON.stringify({ version: 2, sensors: [{ name: "sensor-x", on: ["close"], command: "echo x", enabled: true }] })
    );
  };
  const contractTable = "| Sensor | Tier | Nome em sensors.json | Comando |\n| --- | --- | --- | --- |\n| sensor-x | medium | `sensor-x` | `echo x` |";

  // AC1: contract exige sensor-x, evaluation nao o lista → violação ausente
  const enfAusente = await mkdtemp(path.join(tmpdir(), "pbq-enf-ausente-"));
  try {
    await buildEnforceFixture(enfAusente, {
      contractSensorTable: contractTable,
      evalSensorTable: "| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |\n| --- | --- | --- | --- | --- | --- | --- |\n| outro-sensor | medium | sim | passou | `echo y` | 0 | ok |"
    });
    const out = spawnSync(process.execPath, [cli, "analyze", enfAusente], { encoding: "utf8" });
    assert.equal(out.status, 1, out.stderr || out.stdout);
    assert.match(out.stdout, /sensor obrigatório "sensor-x" do contract ausente na evaluation/, "AC1: sensor ausente");
  } finally {
    await rm(enfAusente, { recursive: true, force: true });
  }

  // AC2: evaluation lista sensor-x com falhou → violação não passou
  const enfFalhou = await mkdtemp(path.join(tmpdir(), "pbq-enf-falhou-"));
  try {
    await buildEnforceFixture(enfFalhou, {
      contractSensorTable: contractTable,
      evalSensorTable: "| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |\n| --- | --- | --- | --- | --- | --- | --- |\n| sensor-x | medium | sim | falhou | `echo x` | 1 | erro |"
    });
    const out = spawnSync(process.execPath, [cli, "analyze", enfFalhou], { encoding: "utf8" });
    assert.equal(out.status, 1, out.stderr || out.stdout);
    assert.match(out.stdout, /sensor obrigatório "sensor-x" não passou na evaluation \(status: falhou\)/, "AC2: sensor falhou");
  } finally {
    await rm(enfFalhou, { recursive: true, force: true });
  }

  // spec-013 package-1: Score 0 em package nao fechado nao deve bloquear reexecucao do analyze
  const enfAbertoScoreZero = await mkdtemp(path.join(tmpdir(), "pbq-enf-aberto-score-zero-"));
  try {
    await buildEnforceFixture(enfAbertoScoreZero, {
      contractSensorTable: contractTable,
      evalSensorTable: "| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |\n| --- | --- | --- | --- | --- | --- | --- |\n| sensor-x | medium | sim | falhou | `echo x` | 1 | erro |"
    });
    await writeFile(
      path.join(enfAbertoScoreZero, ".plan-build-qa", "specs", "spec-001-demo", "progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nNenhum.\n"
    );
    await writeFile(
      path.join(enfAbertoScoreZero, ".plan-build-qa", "specs", "spec-001-demo", "evaluations", "package-1.md"),
      "# Evaluation: Package 1\n\nScore: 0\n\n## Resumo De Sensores\n\n| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |\n| --- | --- | --- | --- | --- | --- | --- |\n| sensor-x | medium | sim | falhou | `echo x` | 1 | erro |\n"
    );
    const out = spawnSync(process.execPath, [cli, "analyze", enfAbertoScoreZero], { encoding: "utf8" });
    assert.equal(out.status, 0, out.stderr || out.stdout);
    assert.match(out.stdout, /evaluation package-1 tem Score 0/, "Score 0 aberto deve aparecer como warning");
    assert.match(out.stdout, /enforcement de sensores ignorado/, "enforcement deve explicar skip para Score 0 aberto");
    assert.doesNotMatch(out.stdout, /não passou na evaluation/, "sensor falho em Score 0 aberto nao deve virar violation");
  } finally {
    await rm(enfAbertoScoreZero, { recursive: true, force: true });
  }

  // AC3: evaluation lista sensor-x com passou → sem violação para esse sensor
  const enfPassou = await mkdtemp(path.join(tmpdir(), "pbq-enf-passou-"));
  try {
    await buildEnforceFixture(enfPassou, {
      contractSensorTable: contractTable,
      evalSensorTable: "| Sensor | Tier | Obrigatorio | Status | Comando | Exit Code | Evidencia |\n| --- | --- | --- | --- | --- | --- | --- |\n| sensor-x | medium | sim | passou | `echo x` | 0 | ok |"
    });
    const out = spawnSync(process.execPath, [cli, "analyze", enfPassou], { encoding: "utf8" });
    assert.doesNotMatch(out.stdout, /sensor-x.*(ausente|não passou)/, "AC3: sensor passou não gera violação");
  } finally {
    await rm(enfPassou, { recursive: true, force: true });
  }

  const analyzeHelp2 = spawnSync(process.execPath, [cli, "help", "analyze"], { encoding: "utf8" });
  assert.equal(analyzeHelp2.status, 0, analyzeHelp2.stderr || analyzeHelp2.stdout);
  assert.match(analyzeHelp2.stdout, /--strict/);

  const sensorSuggestRoot = await mkdtemp(path.join(tmpdir(), "pbq-sensor-suggest-"));
  try {
    await writeFile(path.join(sensorSuggestRoot, "package.json"), JSON.stringify({ scripts: {} }, null, 2));
    await writeFile(path.join(sensorSuggestRoot, "sonar.bat"), "@echo sonar\n");
    await mkdir(path.join(sensorSuggestRoot, "scripts"), { recursive: true });
    await writeFile(path.join(sensorSuggestRoot, "scripts", "test.sh"), "#!/bin/sh\necho test\n");

    const initForSuggest = spawnSync(process.execPath, [cli, "init", sensorSuggestRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initForSuggest.status, 0, initForSuggest.stderr || initForSuggest.stdout);

    const sensorsBefore = await readFile(path.join(sensorSuggestRoot, ".plan-build-qa", "sensors.json"), "utf8");

    const cadastrados = JSON.parse(sensorsBefore).sensors;
    assert.ok(cadastrados.some((sensor) => /sonar\.bat/i.test(sensor.command)), "fixture deveria cadastrar sonar.bat no init");

    const suggestAfterInit = spawnSync(process.execPath, [cli, "sensor", "suggest", sensorSuggestRoot], { encoding: "utf8" });
    assert.equal(suggestAfterInit.status, 0, suggestAfterInit.stderr || suggestAfterInit.stdout);
    assert.match(suggestAfterInit.stdout, /Nenhum candidato pendente\./);

    await writeFile(path.join(sensorSuggestRoot, "lint.sh"), "#!/bin/sh\necho lint\n");

    const suggestPending = spawnSync(process.execPath, [cli, "sensor", "suggest", sensorSuggestRoot], { encoding: "utf8" });
    assert.equal(suggestPending.status, 0, suggestPending.stderr || suggestPending.stdout);
    assert.match(suggestPending.stdout, /--on commit,close --command.*lint\.sh/);
    assert.doesNotMatch(suggestPending.stdout, /sonar\.bat/);

    const sensorsAfter = await readFile(path.join(sensorSuggestRoot, ".plan-build-qa", "sensors.json"), "utf8");
    assert.equal(sensorsAfter, sensorsBefore, "pbq sensor suggest nao deve alterar sensors.json");

    const sensorHelp2 = spawnSync(process.execPath, [cli, "help", "sensor"], { encoding: "utf8" });
    assert.equal(sensorHelp2.status, 0, sensorHelp2.stderr || sensorHelp2.stdout);
    assert.match(sensorHelp2.stdout, /pbq sensor suggest/);
  } finally {
    await rm(sensorSuggestRoot, { recursive: true, force: true });
  }

  const sensorDetectRoot = await mkdtemp(path.join(tmpdir(), "pbq-sensor-detect-"));
  try {
    await writeFile(path.join(sensorDetectRoot, "package.json"), JSON.stringify({ scripts: {} }, null, 2));
    await writeFile(path.join(sensorDetectRoot, "sonar.bat"), "@echo sonar scan\n");
    await writeFile(path.join(sensorDetectRoot, "qa.bat"), "@echo qa run\n");
    await mkdir(path.join(sensorDetectRoot, "scripts"), { recursive: true });
    await writeFile(path.join(sensorDetectRoot, "scripts", "test.sh"), "#!/bin/sh\necho test\n");
    await writeFile(path.join(sensorDetectRoot, "Makefile"), "test:\n\techo make-test\n\nbuild:\n\techo make-build\n");

    const detectInit = spawnSync(process.execPath, [cli, "init", sensorDetectRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(detectInit.status, 0, detectInit.stderr || detectInit.stdout);

    const detectedSensors = JSON.parse(
      await readFile(path.join(sensorDetectRoot, ".plan-build-qa", "sensors.json"), "utf8")
    ).sensors;

    const onEquals = (sensor, expected) => JSON.stringify(sensor.on) === JSON.stringify(expected);

    assert.ok(
      detectedSensors.every((sensor) => sensor.tier === undefined),
      `sensores detectados por pbq init nao devem mais ter campo tier. Detectados: ${JSON.stringify(detectedSensors)}`
    );
    assert.ok(
      detectedSensors.some((sensor) => onEquals(sensor, ["commit", "close"]) && /sonar\.bat/i.test(sensor.command)),
      `sonar.bat deveria virar sensor on:[commit,close]. Detectados: ${JSON.stringify(detectedSensors)}`
    );
    assert.ok(
      detectedSensors.some((sensor) => onEquals(sensor, ["close"]) && /scripts[\/\\]test\.sh/i.test(sensor.command)),
      `scripts/test.sh deveria virar sensor on:[close]. Detectados: ${JSON.stringify(detectedSensors)}`
    );
    assert.ok(
      detectedSensors.some((sensor) => onEquals(sensor, ["close"]) && sensor.command === "make test"),
      `make test deveria virar sensor on:[close]. Detectados: ${JSON.stringify(detectedSensors)}`
    );
    assert.ok(
      detectedSensors.some(
        (sensor) =>
          onEquals(sensor, ["close"]) &&
          /qa\.bat/i.test(sensor.command) &&
          sensor.tierUncertain === true &&
          /tier-incerto/.test(sensor.reason)
      ),
      `qa.bat deveria ser on:[close] com tier-incerto. Detectados: ${JSON.stringify(detectedSensors)}`
    );
  } finally {
    await rm(sensorDetectRoot, { recursive: true, force: true });
  }

  // spec-017 package-1: pbq sensor catalog lista entradas do catalogo
  const catalogList = spawnSync(process.execPath, [cli, "sensor", "catalog", root], { encoding: "utf8" });
  assert.equal(catalogList.status, 0, catalogList.stderr || catalogList.stdout);
  assert.match(catalogList.stdout, /sonar-dotnet/, "catalog deve listar sonar-dotnet");
  assert.match(catalogList.stdout, /eslint/, "catalog deve listar eslint");
  assert.match(catalogList.stdout, /playwright-e2e/, "catalog deve listar playwright-e2e");

  // spec-017 package-1: pbq sensor add --from-catalog sonar-dotnet adiciona com campos corretos
  const addFromCatalog = spawnSync(
    process.execPath,
    [cli, "sensor", "add", "--from-catalog", "sonar-dotnet", root],
    { encoding: "utf8" }
  );
  assert.equal(addFromCatalog.status, 0, addFromCatalog.stderr || addFromCatalog.stdout);

  const sensorsAfterCatalog = JSON.parse(await readFile(path.join(root, ".plan-build-qa/sensors.json"), "utf8"));
  const sonarDotnet = sensorsAfterCatalog.sensors.find((s) => s.name === "sonar-dotnet");
  assert.ok(sonarDotnet, "sonar-dotnet deve estar em sensors.json apos add --from-catalog");
  assert.equal(sonarDotnet.tier, undefined, "sonar-dotnet nao deve mais ter campo tier");
  assert.deepEqual(sonarDotnet.on, ["edit", "close"], "sonar-dotnet deve preservar on do catalogo");
  assert.equal(sonarDotnet.enabled, false, "sonar-dotnet deve ter enabled false (vem do catalogo)");
  assert.equal(sonarDotnet.source, "catalog", "sonar-dotnet deve ter source catalog");

  const closeAfterCatalog = await readFile(path.join(root, ".plan-build-qa/harness/scripts/run-close.ps1"), "utf8");
  assert.doesNotMatch(closeAfterCatalog, /sonarscanner|sonar-scanner|npx sonar/, "sensor disabled nao deve aparecer no runner");

  // catalog marca sonar-dotnet como [cadastrado] apos o add
  const catalogListAfter = spawnSync(process.execPath, [cli, "sensor", "catalog", root], { encoding: "utf8" });
  assert.equal(catalogListAfter.status, 0, catalogListAfter.stderr || catalogListAfter.stdout);
  assert.match(catalogListAfter.stdout, /\[cadastrado\].*sonar-dotnet|\[cadastrado\][\s\S]*sonar-dotnet/, "sonar-dotnet deve aparecer como cadastrado apos o add");

  // spec-017 package-2: from-catalog propaga phase do catalogo (sonar-dotnet tem ["before","after"])
  const sensorsWithPhase = JSON.parse(await readFile(path.join(root, ".plan-build-qa/sensors.json"), "utf8"));
  const sonarPhase = sensorsWithPhase.sensors.find((s) => s.name === "sonar-dotnet");
  assert.ok(Array.isArray(sonarPhase?.phase), "sonar-dotnet deve ter campo phase como array");
  assert.ok(sonarPhase.phase.includes("before") && sonarPhase.phase.includes("after"), "sonar-dotnet phase deve incluir before e after");

  // spec-017 package-2: sensor add --phase before grava phase:["before"]
  const phaseRoot = await mkdtemp(path.join(tmpdir(), "pbq-phase-"));
  try {
    const initPhase = spawnSync(process.execPath, [cli, "init", phaseRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initPhase.status, 0, initPhase.stderr || initPhase.stdout);

    const addPhase = spawnSync(
      process.execPath,
      [cli, "sensor", "add", phaseRoot, "--name", "preflight-check", "--tier", "fast", "--command", "echo preflight", "--phase", "before"],
      { encoding: "utf8" }
    );
    assert.equal(addPhase.status, 0, addPhase.stderr || addPhase.stdout);

    const sensorsPhase = JSON.parse(await readFile(path.join(phaseRoot, ".plan-build-qa/sensors.json"), "utf8"));
    const preflight = sensorsPhase.sensors.find((s) => s.name === "preflight-check");
    assert.ok(Array.isArray(preflight?.phase), "sensor com --phase deve gravar campo phase como array");
    assert.deepEqual(preflight.phase, ["before"], "phase deve ser [\"before\"]");

    // sensor sem phase se comporta como after (AC3/AC5): package close padrao (after) inclui sensor sem phase
    const addNoPhaseSensor = spawnSync(
      process.execPath,
      [cli, "sensor", "add", phaseRoot, "--name", "no-phase-sensor", "--tier", "fast", "--command", "echo gate"],
      { encoding: "utf8" }
    );
    assert.equal(addNoPhaseSensor.status, 0, addNoPhaseSensor.stderr || addNoPhaseSensor.stdout);

    // package close padrao (--phase after): roda no-phase-sensor (sem phase = after), nao roda preflight-check (phase=before)
    const closePhaseBefore = spawnSync(
      process.execPath,
      [cli, "package", "close", phaseRoot, "--spec", "spec-phase-test", "--package", "1", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    assert.equal(closePhaseBefore.status, 0, closePhaseBefore.stderr || closePhaseBefore.stdout);
    const evalAfter = await readFile(path.join(phaseRoot, ".plan-build-qa/specs/spec-phase-test/evaluations/package-1.md"), "utf8");
    assert.match(evalAfter, /no-phase-sensor/, "package close padrao deve incluir sensor sem phase (equivale a after)");
    assert.doesNotMatch(evalAfter, /preflight-check/, "package close padrao nao deve incluir sensor com phase:before");

    // package close --phase before: roda preflight-check, nao roda no-phase-sensor
    const closePhaseBeforeExplicit = spawnSync(
      process.execPath,
      [cli, "package", "close", phaseRoot, "--spec", "spec-phase-test", "--package", "2", "--tiers", "fast", "--phase", "before"],
      { encoding: "utf8" }
    );
    assert.equal(closePhaseBeforeExplicit.status, 0, closePhaseBeforeExplicit.stderr || closePhaseBeforeExplicit.stdout);
    const evalBefore = await readFile(path.join(phaseRoot, ".plan-build-qa/specs/spec-phase-test/evaluations/package-2.md"), "utf8");
    assert.match(evalBefore, /preflight-check/, "package close --phase before deve incluir sensor com phase:before");
    assert.doesNotMatch(evalBefore, /no-phase-sensor/, "package close --phase before nao deve incluir sensor sem phase (que e after)");
  } finally {
    await rm(phaseRoot, { recursive: true, force: true });
  }

  // spec-261118-5dd7 package-1: consumo de tokens/tempo por package em usage.json
  const usageRoot = await mkdtemp(path.join(tmpdir(), "pbq-usage-"));
  const usageProjectsDir = await mkdtemp(path.join(tmpdir(), "pbq-usage-claude-"));
  try {
    const initUsage = spawnSync(process.execPath, [cli, "init", usageRoot, "--agents", "claude"], { encoding: "utf8" });
    assert.equal(initUsage.status, 0, initUsage.stderr || initUsage.stdout);
    await writeFile(path.join(usageRoot, ".plan-build-qa/sensors.json"), JSON.stringify({ version: 2, sensors: [] }, null, 2));
    const usageSpec = "spec-261118-abcd-usage";
    const usageSpecDir = path.join(usageRoot, ".plan-build-qa/specs", usageSpec);
    await mkdir(path.join(usageSpecDir, "contracts"), { recursive: true });
    await writeFile(path.join(usageSpecDir, "spec.md"), "# Spec: Usage\n\n## Packages\n\n| Package | Objetivo | Estado | Sensores |\n| --- | --- | --- | --- |\n| 1 | a | em andamento | ok-local |\n| 2 | b | planejado | ok-local |\n");
    const usageContract = (n) => `# Contract: Package ${n}\n\n## Objetivo\n\nMedir consumo.\n\n## Arquivos Permitidos\n\n- \`a.txt\`\n\n## Mudancas Permitidas\n\n- Teste.\n\n## Criterios de Aceite\n\n1. Sensor passa.\n\n## Sensores Obrigatorios\n\n| Sensor | Scope | Comando | Motivo |\n| --- | --- | --- | --- |\n| ok-local | local | \`node -e "process.exit(0)"\` | Check do teste |\n\n## Rollback\n\nRemover.\n`;
    await writeFile(path.join(usageSpecDir, "contracts/package-1.md"), usageContract(1));
    await writeFile(path.join(usageSpecDir, "contracts/package-2.md"), usageContract(2));
    const usageEnv = { ...process.env, PBQ_CLAUDE_PROJECTS_DIR: usageProjectsDir };
    delete usageEnv.PBQ_TOKEN_PRICE_USD_PER_MILLION;
    const runUsage = (args, env = usageEnv) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8", env });
    const readUsage = async () => JSON.parse(await readFile(path.join(usageSpecDir, "usage.json"), "utf8"));

    const usageCheck = runUsage(["contract", "check", usageRoot, "--spec", usageSpec, "--package", "1"]);
    assert.equal(usageCheck.status, 0, usageCheck.stderr || usageCheck.stdout);
    const firstStart = (await readUsage()).packages["1"].startedAt;
    assert.ok(firstStart, "contract check deve gravar startedAt do package");
    const usageCheckAgain = runUsage(["contract", "check", usageRoot, "--spec", usageSpec, "--package", "1"]);
    assert.equal(usageCheckAgain.status, 0, usageCheckAgain.stderr || usageCheckAgain.stdout);
    assert.equal((await readUsage()).packages["1"].startedAt, firstStart, "segundo contract check nao deve sobrescrever startedAt");

    // Simula package iniciado ha 1h e transcripts do Claude Code dentro/fora da janela.
    const now = Date.now();
    const at = (minutesAgo, extraMs = 0) => new Date(now - minutesAgo * 60000 + extraMs).toISOString();
    const startedUsage = await readUsage();
    startedUsage.packages["1"].startedAt = at(60);
    await writeFile(path.join(usageSpecDir, "usage.json"), JSON.stringify(startedUsage, null, 2));
    const assistant = (id, req, timestamp, usage, cwd = usageRoot) => JSON.stringify({
      type: "assistant", requestId: req, timestamp, cwd,
      message: { id, usage: { input_tokens: usage[0], output_tokens: usage[1], cache_creation_input_tokens: usage[2], cache_read_input_tokens: usage[3] } }
    });
    const transcriptDir = path.join(usageProjectsDir, usageRoot.replace(/[^a-zA-Z0-9]/g, "-"));
    await mkdir(path.join(transcriptDir, "session-1", "subagents"), { recursive: true });
    await writeFile(path.join(transcriptDir, "session-1.jsonl"), [
      assistant("m1", "r1", at(50), [10, 20, 30, 40]),
      assistant("m1", "r1", at(50, 1000), [10, 20, 30, 40]),
      "{ linha malformada",
      assistant("m2", "r2", at(48), [1, 2, 0, 0]),
      assistant("m3", "r3", at(120), [1000, 0, 0, 0]),
      assistant("m4", "r4", at(45), [5000, 0, 0, 0], path.join(path.dirname(usageRoot), "outro-repo"))
    ].join("\n") + "\n");
    await writeFile(path.join(transcriptDir, "session-1", "subagents", "agent-x.jsonl"), assistant("m5", "r5", at(46), [0, 100, 0, 0]) + "\n");

    const closeUsage1 = runUsage(["package", "close", usageRoot, "--spec", usageSpec, "--package", "1", "--token-price", "2"]);
    assert.equal(closeUsage1.status, 0, closeUsage1.stderr || closeUsage1.stdout);
    assert.match(closeUsage1.stdout, /Consumo package 1: tokens 203 \(claude-code\)/, "package close deve imprimir consumo do package");
    let usage = await readUsage();
    const usagePkg1 = usage.packages["1"];
    assert.equal(usagePkg1.source, "claude-code");
    assert.deepEqual(usagePkg1.tokens, { input: 11, output: 122, cacheCreation: 30, cacheRead: 40, total: 203 }, "tokens devem ser deduplicados, incluir subagente e ignorar fora da janela/outro cwd");
    assert.equal(usagePkg1.activeMs, 4 * 60000, "tempo ativo deve somar lacunas <= 5 min dentro da janela");
    assert.equal(usagePkg1.pricePerMillionUsd, 2, "preco deve ser gravado no package");
    assert.equal(usagePkg1.costUsd, 0.000406, "custo = total / 1e6 * preco");
    assert.equal(usagePkg1.attempts, 1);
    assert.equal(usage.final, false, "spec nao e final com package 2 pendente");

    const closeUsage2 = runUsage(["package", "close", usageRoot, "--spec", usageSpec, "--package", "2", "--tokens", "1000000", "--active-minutes", "30", "--token-price", "5"]);
    assert.equal(closeUsage2.status, 0, closeUsage2.stderr || closeUsage2.stdout);
    usage = await readUsage();
    assert.equal(usage.packages["2"].source, "manual");
    assert.equal(usage.packages["2"].tokens.total, 1000000);
    assert.equal(usage.packages["2"].startedAtSource, "previous-package", "sem contract check, inicio vem do fim do package anterior");
    assert.equal(usage.packages["2"].costUsd, 5);
    assert.equal(usage.packages["1"].costUsd, 0.000406, "preco novo nao altera custo ja gravado");
    assert.equal(usage.packages["1"].pricePerMillionUsd, 2);
    assert.equal(usage.totals.tokens.total, 1000203, "totais da spec somam tokens");
    assert.equal(usage.totals.activeMs, 4 * 60000 + 30 * 60000, "totais da spec somam tempo ativo");
    assert.equal(usage.totals.costUsd, 5.000406, "totais da spec somam custos gravados");
    assert.equal(usage.final, true, "spec final apos ultimo package declarado com Score 1");

    const noPriceSpec = "spec-261118-ef01-sem-transcript";
    await mkdir(path.join(usageRoot, ".plan-build-qa/specs", noPriceSpec), { recursive: true });
    await writeFile(path.join(usageRoot, ".plan-build-qa/specs", noPriceSpec, "spec.md"), "# Spec: Sem transcript\n");
    runUsage(["package", "close", usageRoot, "--spec", noPriceSpec, "--package", "1"], { ...usageEnv, PBQ_CLAUDE_PROJECTS_DIR: path.join(usageProjectsDir, "inexistente") });
    const unavailable = JSON.parse(await readFile(path.join(usageRoot, ".plan-build-qa/specs", noPriceSpec, "usage.json"), "utf8")).packages["1"];
    assert.equal(unavailable.source, "unavailable", "sem transcripts a fonte deve ser unavailable");
    assert.equal(unavailable.tokens, null, "sem transcripts tokens devem ser null, nunca 0");
    assert.equal(unavailable.costUsd, null);
    assert.equal(unavailable.pricePerMillionUsd, null, "sem preco configurado o registro grava null");

    // spec-261118-5dd7 package-2: dashboard exibe consumo; preco atual so estima packages sem preco gravado
    const estimatedSpec = "spec-261118-ab12-estimado";
    await mkdir(path.join(usageRoot, ".plan-build-qa/specs", estimatedSpec), { recursive: true });
    await writeFile(path.join(usageRoot, ".plan-build-qa/specs", estimatedSpec, "spec.md"), "# Spec: Estimado\n");
    runUsage(["package", "close", usageRoot, "--spec", estimatedSpec, "--package", "1", "--tokens", "500000"]);
    const usageDashboard = (env) => {
      const run = runUsage(["dashboard", usageRoot, "--json"], env);
      assert.equal(run.status, 0, run.stderr || run.stdout);
      return JSON.parse(run.stdout);
    };
    const pricedDashboard = usageDashboard({ ...usageEnv, PBQ_TOKEN_PRICE_USD_PER_MILLION: "4" });
    const dashUsageSpec = pricedDashboard.specs.find((spec) => spec.name === usageSpec);
    assert.equal(dashUsageSpec.usage.totals.tokens.total, 1000203, "dashboard deve somar tokens da spec");
    assert.equal(dashUsageSpec.usage.totals.costUsd, 5.000406, "dashboard deve usar custo gravado, nao o preco atual");
    assert.equal(dashUsageSpec.usage.totals.costEstimated, false);
    assert.equal(dashUsageSpec.usage.final, true);
    assert.equal(dashUsageSpec.packages.find((pkg) => pkg.number === 1).usage.pricePerMillionUsd, 2, "package deve expor preco gravado");
    const dashEstimated = pricedDashboard.specs.find((spec) => spec.name === estimatedSpec);
    assert.equal(dashEstimated.usage.totals.costUsd, 2, "sem preco gravado, dashboard estima com o preco atual");
    assert.equal(dashEstimated.usage.totals.costEstimated, true, "custo estimado deve ser sinalizado");
    const dashUnavailable = pricedDashboard.specs.find((spec) => spec.name === noPriceSpec);
    assert.equal(dashUnavailable.usage.totals.tokens, null, "spec sem tokens nao deve exibir 0");
    assert.equal(dashUnavailable.usage.totals.costUsd, null);
    assert.equal(pricedDashboard.summary.usage.currentPricePerMillionUsd, 4);
    const unpricedDashboard = usageDashboard(usageEnv);
    assert.equal(unpricedDashboard.specs.find((spec) => spec.name === estimatedSpec).usage.totals.costUsd, null, "sem preco atual nem gravado, custo e null");
    const usageHtmlDir = path.join(usageRoot, "dash-out");
    const usageHtmlRun = runUsage(["dashboard", usageRoot, "--output", usageHtmlDir], { ...usageEnv, PBQ_TOKEN_PRICE_USD_PER_MILLION: "4" });
    assert.equal(usageHtmlRun.status, 0, usageHtmlRun.stderr || usageHtmlRun.stdout);
    const usageHtml = await readFile(path.join(usageHtmlDir, "index.html"), "utf8");
    assert.match(usageHtml, /<th scope="col">Consumo<\/th>/, "HTML deve ter coluna Consumo");
    assert.match(usageHtml, /data-spec-usage-tokens="1000203"/, "HTML deve exibir tokens por spec");
    assert.match(usageHtml, /\(estimado\)/, "HTML deve sinalizar custo estimado");
    assert.match(usageHtml, /Tempo ativo:/, "HTML deve detalhar consumo por package");
    assert.match(usageHtml, /preco atual US\$ 4\/1M/, "HTML deve mostrar o preco atual");

    // spec-261118-5dd7 package-3: atribuicao exclusiva e incremental (sem dupla contagem em refechamento)
    const reclose1 = runUsage(["package", "close", usageRoot, "--spec", usageSpec, "--package", "1", "--token-price", "10"]);
    assert.equal(reclose1.status, 0, reclose1.stderr || reclose1.stdout);
    usage = await readUsage();
    assert.equal(usage.packages["1"].tokens.total, 203, "refechar sem novas entradas nao deve recontar tokens");
    assert.equal(usage.packages["1"].costUsd, 0.000406, "refechar sem novas entradas nao deve alterar custo");
    assert.equal(usage.packages["1"].attempts, 2);
    assert.equal(usage.totals.tokens.total, 1000203, "refechar P1 nao deve absorver tokens de P2");
    await appendFile(path.join(transcriptDir, "session-1.jsonl"), assistant("m6", "r6", new Date().toISOString(), [0, 7, 0, 0]) + "\n");
    const reclose2 = runUsage(["package", "close", usageRoot, "--spec", usageSpec, "--package", "1", "--token-price", "10"]);
    assert.equal(reclose2.status, 0, reclose2.stderr || reclose2.stdout);
    usage = await readUsage();
    assert.equal(usage.packages["1"].tokens.total, 210, "refechamento deve somar apenas a entrada nova");
    assert.equal(usage.packages["1"].costUsd, 0.000476, "segmento novo usa o preco atual; anteriores mantem o preco gravado");
    assert.equal(usage.packages["1"].segments[0].pricePerMillionUsd, 2, "preco do primeiro segmento continua gravado");
    assert.equal(usage.packages["1"].segments.length, 3);

    const rivalSpec = "spec-261118-cd34-concorrente";
    const rivalSpecMd = path.join(usageRoot, ".plan-build-qa/specs", rivalSpec, "spec.md");
    await mkdir(path.dirname(rivalSpecMd), { recursive: true });
    await writeFile(rivalSpecMd, "# Spec: Concorrente\n");
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60000);
    await utimes(rivalSpecMd, threeHoursAgo, threeHoursAgo);
    runUsage(["package", "close", usageRoot, "--spec", rivalSpec, "--package", "1"]);
    const rival = JSON.parse(await readFile(path.join(usageRoot, ".plan-build-qa/specs", rivalSpec, "usage.json"), "utf8")).packages["1"];
    assert.equal(rival.startedAtSource, "spec-created");
    assert.equal(rival.tokens.total, 1000, "spec concorrente so conta entradas fora de intervalos ja atribuidos");

    const contractPathCheck = runUsage(["contract", "check", usageRoot, "--contract", path.join(usageSpecDir, "contracts/package-2.md")]);
    assert.equal(contractPathCheck.status, 0, contractPathCheck.stderr || contractPathCheck.stdout);
    await writeFile(path.join(usageSpecDir, "contracts/package-3.md"), usageContract(3));
    const contractPathCheck3 = runUsage(["contract", "check", usageRoot, "--contract", path.join(usageSpecDir, "contracts/package-3.md")]);
    assert.equal(contractPathCheck3.status, 0, contractPathCheck3.stderr || contractPathCheck3.stdout);
    assert.ok((await readUsage()).packages["3"]?.startedAt, "contract check --contract deve gravar startedAt do package");
  } finally {
    await rm(usageRoot, { recursive: true, force: true });
    await rm(usageProjectsDir, { recursive: true, force: true });
  }

  const closePackage = spawnSync(
    process.execPath,
    [cli, "package", "close", root, "--spec", "spec-001-smoke", "--package", "1", "--tiers", "fast"],
    { encoding: "utf8" }
  );
  assert.equal(closePackage.status, 0, closePackage.stderr || closePackage.stdout);

  const evaluation = await readFile(path.join(root, ".plan-build-qa/specs/spec-001-smoke/evaluations/package-1.md"), "utf8");
  assert.match(evaluation, /Score: 1/);
  assert.match(evaluation, /\| npm-run-lint \| - \| sim \| passou \|/, "sensor detectado por pbq init nao tem mais tier; coluna Tier da evaluation mostra '-'");

  // Update substitui arquivos gerenciados diferentes no original.
  await writeFile(path.join(root, ".plan-build-qa/OVERVIEW.md"), "conteudo customizado que deve ser substituido\n");
  await writeFile(path.join(root, ".claude/skills/pbq-constitution/SKILL.md"), "custom constitution skill\n");
  await rm(path.join(root, ".agents/skills/pbq-roadmap/SKILL.md"), { force: true });
  const update = spawnSync(process.execPath, [cli, "update", root, "--agents", "claude,codex"], {
    encoding: "utf8"
  });
  assert.equal(update.status, 0, update.stderr || update.stdout);
  assert.match(update.stdout, /Updated:/);
  // spec-017 package-1: convite ao catalogo no fim de update
  assert.match(update.stdout, /sensores no catalogo/, "update deve imprimir convite ao catalogo");
  assert.equal(
    await readFile(path.join(root, ".claude/skills/pbq-constitution/SKILL.md"), "utf8"),
    await readFile(path.join(cliDir, "templates/adapters/skills/pbq-constitution/SKILL.md"), "utf8")
  );
  assert.equal(existsSync(path.join(root, ".claude/skills/pbq-constitution/SKILL.md.pbq-new")), false);
  assert.ok(existsSync(path.join(root, ".agents/skills/pbq-roadmap/SKILL.md")));
  // OVERVIEW.md deve ter sido substituido (nao preservado como custom)
  const overviewAfterUpdate = await readFile(path.join(root, ".plan-build-qa/OVERVIEW.md"), "utf8");
  assert.match(overviewAfterUpdate, /mermaid/, "OVERVIEW.md deve ter sido substituido pelo update, nao preservado");
  assert.doesNotMatch(overviewAfterUpdate, /conteudo customizado/, "OVERVIEW.md customizado nao deve sobreviver ao update");

  const updateMigrationRoot = await mkdtemp(path.join(tmpdir(), "pbq-update-spec-migration-"));
  try {
    const initMigration = spawnSync(process.execPath, [cli, "init", updateMigrationRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initMigration.status, 0, initMigration.stderr || initMigration.stdout);
    const legacySpecDir = path.join(updateMigrationRoot, ".plan-build-qa", "specs", "spec-001-legacy-demo");
    await mkdir(legacySpecDir, { recursive: true });
    const legacySpecPath = path.join(legacySpecDir, "spec.md");
    await writeFile(legacySpecPath, "# Spec: Legacy Demo\n\n## Objetivo\n\nMigrar.\n");
    await writeFile(
      path.join(updateMigrationRoot, ".plan-build-qa", "roadmap.md"),
      `# Roadmap

## Specs

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-001-legacy-demo | em andamento | 1 | 2026-07-04 | - | Implementar package 1 |
`
    );
    const legacySpecStat = await stat(legacySpecPath);
    const expectedDateId = formatTestSpecDateId(legacySpecStat.birthtimeMs > 0 ? legacySpecStat.birthtime : legacySpecStat.mtime);
    const emptyModernSpecDir = path.join(updateMigrationRoot, ".plan-build-qa", "specs", `spec-${expectedDateId}-0000-legacy-demo`);
    await mkdir(emptyModernSpecDir, { recursive: true });
    const updateMigration = spawnSync(process.execPath, [cli, "update", updateMigrationRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(updateMigration.status, 0, updateMigration.stderr || updateMigration.stdout);
    assert.match(updateMigration.stdout, /Spec migrated: spec-001-legacy-demo -> spec-\d{6}-[0-9a-f]{4}-legacy-demo/);
    assert.match(updateMigration.stdout, /Empty spec directory removed: spec-\d{6}-0000-legacy-demo/);
    assert.match(updateMigration.stdout, /Roadmap spec references updated/);
    assert.equal(existsSync(legacySpecDir), false, "diretorio legado deve ser renomeado");
    assert.equal(existsSync(emptyModernSpecDir), false, "diretorio moderno vazio com mesmo slug deve ser limpo");
    const migratedNames = (await readDirNames(path.join(updateMigrationRoot, ".plan-build-qa", "specs")))
      .filter((name) => name.includes("legacy-demo"));
    assert.equal(migratedNames.length, 1, "deve existir exatamente uma spec migrada");
    assert.match(migratedNames[0], new RegExp(`^spec-${expectedDateId}-[0-9a-f]{4}-legacy-demo$`), "YYMMDD deve vir da criacao de spec.md");
    const migratedRoadmap = await readFile(path.join(updateMigrationRoot, ".plan-build-qa", "roadmap.md"), "utf8");
    assert.match(migratedRoadmap, new RegExp(`\\| ${migratedNames[0]} \\| em andamento \\|`), "roadmap deve apontar para o novo nome");
    assert.doesNotMatch(migratedRoadmap, /spec-001-legacy-demo/, "roadmap nao deve manter referencia antiga");
  } finally {
    await rm(updateMigrationRoot, { recursive: true, force: true });
  }

  const bugUpdateMigrationRoot = await mkdtemp(path.join(tmpdir(), "pbq-update-bug-migration-"));
  try {
    const initBugMigration = spawnSync(process.execPath, [cli, "init", bugUpdateMigrationRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initBugMigration.status, 0, initBugMigration.stderr || initBugMigration.stdout);
    const legacyBugDir = path.join(bugUpdateMigrationRoot, ".plan-build-qa", "bugs", "bug-001-legacy-demo");
    await mkdir(legacyBugDir, { recursive: true });
    const legacyBugPath = path.join(legacyBugDir, "bug.md");
    await writeFile(legacyBugPath, "# Bug: Legacy Demo\n\n## Investigacao\n\nMigrar.\n");
    await writeFile(path.join(legacyBugDir, "progress.md"), "# Progress\n");
    const legacyBugStat = await stat(legacyBugPath);
    const expectedBugDateId = formatTestSpecDateId(legacyBugStat.birthtimeMs > 0 ? legacyBugStat.birthtime : legacyBugStat.mtime);
    const emptyModernBugDir = path.join(bugUpdateMigrationRoot, ".plan-build-qa", "bugs", `bug-${expectedBugDateId}-0000-legacy-demo`);
    await mkdir(emptyModernBugDir, { recursive: true });
    const updateBugMigration = spawnSync(process.execPath, [cli, "update", bugUpdateMigrationRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(updateBugMigration.status, 0, updateBugMigration.stderr || updateBugMigration.stdout);
    assert.match(updateBugMigration.stdout, /Bug migrated: bug-001-legacy-demo -> bug-\d{6}-[0-9a-f]{4}-legacy-demo/);
    assert.match(updateBugMigration.stdout, /Empty bug directory removed: bug-\d{6}-0000-legacy-demo/);
    assert.equal(existsSync(legacyBugDir), false, "diretorio legado de bug deve ser renomeado");
    assert.equal(existsSync(emptyModernBugDir), false, "diretorio moderno vazio de bug com mesmo slug deve ser limpo");
    const migratedBugNames = (await readDirNames(path.join(bugUpdateMigrationRoot, ".plan-build-qa", "bugs")))
      .filter((name) => name.includes("legacy-demo"));
    assert.equal(migratedBugNames.length, 1, "deve existir exatamente um bug migrado");
    assert.match(migratedBugNames[0], new RegExp(`^bug-${expectedBugDateId}-[0-9a-f]{4}-legacy-demo$`), "YYMMDD do bug deve vir da criacao de bug.md");
    assert.ok(existsSync(path.join(bugUpdateMigrationRoot, ".plan-build-qa", "bugs", migratedBugNames[0], "bug.md")), "bug.md deve permanecer no diretorio migrado");
  } finally {
    await rm(bugUpdateMigrationRoot, { recursive: true, force: true });
  }

  const duplicateModernRoot = await mkdtemp(path.join(tmpdir(), "pbq-update-modern-duplicates-"));
  try {
    const initDuplicateModern = spawnSync(process.execPath, [cli, "init", duplicateModernRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initDuplicateModern.status, 0, initDuplicateModern.stderr || initDuplicateModern.stdout);
    const specsRoot = path.join(duplicateModernRoot, ".plan-build-qa", "specs");
    const bugsRoot = path.join(duplicateModernRoot, ".plan-build-qa", "bugs");
    const firstSpecDuplicate = path.join(specsRoot, "spec-260706-1111-duplicate-demo");
    const secondSpecDuplicate = path.join(specsRoot, "spec-260706-2222-duplicate-demo");
    const firstBugDuplicate = path.join(bugsRoot, "bug-260706-1111-duplicate-demo");
    const secondBugDuplicate = path.join(bugsRoot, "bug-260706-2222-duplicate-demo");
    await mkdir(firstSpecDuplicate, { recursive: true });
    await mkdir(secondSpecDuplicate, { recursive: true });
    await mkdir(firstBugDuplicate, { recursive: true });
    await mkdir(secondBugDuplicate, { recursive: true });
    await writeFile(path.join(firstSpecDuplicate, "spec.md"), "# Spec: Duplicate Demo\n");
    await writeFile(path.join(secondSpecDuplicate, "spec.md"), "# Spec: Duplicate Demo\n");
    await writeFile(path.join(firstBugDuplicate, "bug.md"), "# Bug: Duplicate Demo\n");
    await writeFile(path.join(secondBugDuplicate, "bug.md"), "# Bug: Duplicate Demo\n");
    const duplicateUpdate = spawnSync(process.execPath, [cli, "update", duplicateModernRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(duplicateUpdate.status, 0, duplicateUpdate.stderr || duplicateUpdate.stdout);
    assert.match(
      duplicateUpdate.stdout,
      /Warning: duplicate spec slug "duplicate-demo": spec-260706-1111-duplicate-demo, spec-260706-2222-duplicate-demo/,
      "update deve avisar duplicidade moderna populada por slug"
    );
    assert.match(
      duplicateUpdate.stdout,
      /Warning: duplicate bug slug "duplicate-demo": bug-260706-1111-duplicate-demo, bug-260706-2222-duplicate-demo/,
      "update deve avisar duplicidade moderna populada por slug em bugs"
    );
  } finally {
    await rm(duplicateModernRoot, { recursive: true, force: true });
  }

  const second = spawnSync(process.execPath, [cli, "init", root, "--agents", "claude,codex"], {
    encoding: "utf8"
  });
  assert.equal(second.status, 0, second.stderr || second.stdout);
  assert.match(second.stdout, /Skipped existing/);
  assert.match(second.stdout, /\| \.plan-build-qa\/constitution\/architecture\.md \| preservado \| ja existia; init nao sobrescreve \|/);

  const freshRoot = await mkdtemp(path.join(tmpdir(), "pbq-dry-run-"));
  try {
    const dryRun = spawnSync(process.execPath, [cli, "init", freshRoot, "--agents", "claude,codex", "--dry-run"], {
      encoding: "utf8"
    });
    assert.equal(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.match(dryRun.stdout, /Would create:/);
    assert.match(dryRun.stdout, /Would update:/);
    assert.match(dryRun.stdout, /\| \.plan-build-qa\/constitution\/architecture\.md \| criaria \| arquivo ausente \|/);
  } finally {
    await rm(freshRoot, { recursive: true, force: true });
  }

  const existingConstitutionRoot = await mkdtemp(path.join(tmpdir(), "pbq-init-existing-constitution-"));
  try {
    const architecturePath = path.join(existingConstitutionRoot, ".plan-build-qa/constitution/architecture.md");
    await mkdir(path.dirname(architecturePath), { recursive: true });
    await writeFile(architecturePath, "# Constitution: Architecture\n\nRegra local.\n", "utf8");
    const initExisting = spawnSync(process.execPath, [cli, "init", existingConstitutionRoot, "--agents", "codex"], { encoding: "utf8" });
    assert.equal(initExisting.status, 0, initExisting.stderr || initExisting.stdout);
    assert.match(initExisting.stdout, /\| \.plan-build-qa\/constitution\/architecture\.md \| preservado \| ja existia; init nao sobrescreve \|/);
    assert.match(initExisting.stdout, /\| \.plan-build-qa\/constitution\/testing\.md \| criado \| arquivo ausente \|/);
    assert.equal(await readFile(architecturePath, "utf8"), "# Constitution: Architecture\n\nRegra local.\n");
  } finally {
    await rm(existingConstitutionRoot, { recursive: true, force: true });
  }

  // spec-260921-7a1b package-5: --agents obrigatorio em init/update, suporte a cursor
  const agentsRoot = await mkdtemp(path.join(tmpdir(), "pbq-agents-"));
  try {
    const initNoAgents = spawnSync(process.execPath, [cli, "init", agentsRoot], { encoding: "utf8" });
    assert.notEqual(initNoAgents.status, 0, "init sem --agents e sem --no-agent-integration deve falhar");
    assert.match(initNoAgents.stderr || initNoAgents.stdout, /Informe --agents/, "erro deve orientar --agents");
    assert.equal(existsSync(path.join(agentsRoot, ".plan-build-qa")), false, "init com erro nao deve criar nenhum arquivo");

    const updateNoAgents = spawnSync(process.execPath, [cli, "update", agentsRoot], { encoding: "utf8" });
    assert.notEqual(updateNoAgents.status, 0, "update sem --agents e sem --no-agent-integration deve falhar");
    assert.match(updateNoAgents.stderr || updateNoAgents.stdout, /Informe --agents/, "erro de update deve orientar --agents");

    const initNoIntegration = spawnSync(
      process.execPath, [cli, "init", agentsRoot, "--no-agent-integration"], { encoding: "utf8" }
    );
    assert.equal(initNoIntegration.status, 0, "--no-agent-integration sozinho deve funcionar em init");
    assert.equal(existsSync(path.join(agentsRoot, ".claude/skills")), false, "--no-agent-integration nao deve criar .claude/skills");
    assert.equal(existsSync(path.join(agentsRoot, ".agents/skills")), false, "--no-agent-integration nao deve criar .agents/skills");
    assert.equal(existsSync(path.join(agentsRoot, ".cursor/commands")), false, "--no-agent-integration nao deve criar .cursor/commands");

    const updateNoIntegration = spawnSync(
      process.execPath, [cli, "update", agentsRoot, "--no-agent-integration"], { encoding: "utf8" }
    );
    assert.equal(updateNoIntegration.status, 0, "--no-agent-integration sozinho deve funcionar em update");
  } finally {
    await rm(agentsRoot, { recursive: true, force: true });
  }

  const cursorRoot = await mkdtemp(path.join(tmpdir(), "pbq-cursor-"));
  try {
    const initCursor = spawnSync(
      process.execPath, [cli, "init", cursorRoot, "--agents", "claude,cursor"], { encoding: "utf8" }
    );
    assert.equal(initCursor.status, 0, initCursor.stderr || initCursor.stdout);
    assert.ok(existsSync(path.join(cursorRoot, ".claude/skills/pbq-spec/SKILL.md")), "cursor: claude skill deve existir");
    assert.equal(existsSync(path.join(cursorRoot, ".agents/skills/pbq-spec/SKILL.md")), false, "claude+cursor nao precisa de .agents/skills");
    assert.ok(existsSync(path.join(cursorRoot, ".cursor/commands/pbq-spec.md")), "cursor: comando /pbq-spec deve existir em .cursor/commands");
    assert.equal(existsSync(path.join(cursorRoot, ".cursor/commands/nao-existe.md")), false);

    const manifestCursor = JSON.parse(await readFile(path.join(cursorRoot, ".plan-build-qa/manifest.json"), "utf8"));
    assert.deepEqual(manifestCursor.agents, ["claude", "cursor"], "manifest deve registrar os agentes instalados");

    const updateDropCursor = spawnSync(
      process.execPath, [cli, "update", cursorRoot, "--agents", "claude"], { encoding: "utf8" }
    );
    assert.equal(updateDropCursor.status, 0, updateDropCursor.stderr || updateDropCursor.stdout);
    assert.match(updateDropCursor.stdout, /Agent file removed.*\.cursor\/commands\/pbq-spec\.md/, "update deve remover comando cursor ao tirar cursor de --agents");
    assert.equal(existsSync(path.join(cursorRoot, ".cursor/commands/pbq-spec.md")), false, "arquivo cursor nao customizado deve ser removido");
    assert.equal(existsSync(path.join(cursorRoot, ".agents/skills/pbq-spec/SKILL.md")), false, "agents/skills tambem deve sumir quando nem codex nem cursor sao selecionados");
    assert.ok(existsSync(path.join(cursorRoot, ".claude/skills/pbq-spec/SKILL.md")), "claude skill deve permanecer");
  } finally {
    await rm(cursorRoot, { recursive: true, force: true });
  }

  // O primeiro agente informado recebe conteudo integral; os demais apontam diretamente para ele.
  const selections = [
    ["claude"], ["codex"], ["cursor"],
    ["claude", "codex"], ["codex", "claude"],
    ["claude", "cursor"], ["cursor", "claude"],
    ["codex", "cursor"], ["cursor", "codex"],
    ["claude", "codex", "cursor"], ["claude", "cursor", "codex"],
    ["codex", "claude", "cursor"], ["codex", "cursor", "claude"],
    ["cursor", "claude", "codex"], ["cursor", "codex", "claude"]
  ];
  const skillPaths = {
    claude: ".claude/skills/pbq-spec/SKILL.md",
    codex: ".agents/skills/pbq-spec/SKILL.md",
    cursor: ".cursor/commands/pbq-spec.md"
  };
  const canonicalSpec = await readFile(path.join(cliDir, "templates/adapters/skills/pbq-spec/SKILL.md"), "utf8");
  for (const selection of selections) {
    const selectionRoot = await mkdtemp(path.join(tmpdir(), "pbq-agent-priority-"));
    try {
      const selected = selection.join(",");
      const initSelected = spawnSync(process.execPath, [cli, "init", selectionRoot, "--agents", selected], { encoding: "utf8" });
      assert.equal(initSelected.status, 0, `${selected}: ${initSelected.stderr || initSelected.stdout}`);
      const primary = selection[0];
      for (const [agent, relativePath] of Object.entries(skillPaths)) {
        const absolutePath = path.join(selectionRoot, relativePath);
        assert.equal(existsSync(absolutePath), selection.includes(agent), `${selected}: ${agent} presente somente quando selecionado`);
        if (!selection.includes(agent)) continue;
        const content = await readFile(absolutePath, "utf8");
        if (agent === primary) {
          assert.equal(content, canonicalSpec, `${selected}: ${primary} recebe conteudo integral`);
        } else {
          assert.ok(content.includes(skillPaths[primary]), `${selected}: ${agent} referencia ${primary}`);
          assert.doesNotMatch(content, /Sensor scope in contracts/, `${selected}: ${agent} nao duplica conteudo`);
          if (agent === "codex" || agent === "claude") {
            assert.match(content, /^---\r?\nname: pbq-spec\r?\n/, `${selected}: referencia ${agent} preserva frontmatter`);
          }
        }
      }
      const manifest = JSON.parse(await readFile(path.join(selectionRoot, ".plan-build-qa/manifest.json"), "utf8"));
      assert.deepEqual(manifest.agents, selection, `${selected}: manifest preserva a ordem do init`);
      for (const [agent, relativePath] of Object.entries(skillPaths)) {
        assert.equal(Object.hasOwn(manifest.files, relativePath), selection.includes(agent), `${selected}: manifest acompanha selecao`);
      }

      const updateRoot = await mkdtemp(path.join(tmpdir(), "pbq-agent-priority-update-"));
      try {
        const initAll = spawnSync(process.execPath, [cli, "init", updateRoot, "--agents", "claude,codex,cursor"], { encoding: "utf8" });
        assert.equal(initAll.status, 0, initAll.stderr || initAll.stdout);
        const updateSelected = spawnSync(process.execPath, [cli, "update", updateRoot, "--agents", selected], { encoding: "utf8" });
        assert.equal(updateSelected.status, 0, `${selected}: ${updateSelected.stderr || updateSelected.stdout}`);
        const updatedManifest = JSON.parse(await readFile(path.join(updateRoot, ".plan-build-qa/manifest.json"), "utf8"));
        assert.deepEqual(updatedManifest.agents, selection, `${selected}: manifest preserva a ordem do update`);
        for (const [agent, relativePath] of Object.entries(skillPaths)) {
          const absolutePath = path.join(updateRoot, relativePath);
          assert.equal(existsSync(`${absolutePath}.pbq-new`), false, `${selected}: update nao cria .pbq-new`);
          assert.equal(existsSync(absolutePath), selection.includes(agent), `${selected}: update mantem apenas ${agent} selecionado`);
          if (!selection.includes(agent)) continue;
          const content = await readFile(absolutePath, "utf8");
          if (agent === primary) assert.equal(content, canonicalSpec, `${selected}: update gera conteudo integral em ${primary}`);
          else {
            assert.ok(content.includes(skillPaths[primary]), `${selected}: update referencia ${primary}`);
            if (agent === "codex" || agent === "claude") {
              assert.match(content, /^---\r?\nname: pbq-spec\r?\n/, `${selected}: update preserva frontmatter de ${agent}`);
            }
          }
        }
      } finally {
        await rm(updateRoot, { recursive: true, force: true });
      }
    } finally {
      await rm(selectionRoot, { recursive: true, force: true });
    }
  }

  // Local skills follow the same first-agent rule, without losing instructions or resources.
  const localRoot = await mkdtemp(path.join(tmpdir(), "pbq-local-skills-"));
  try {
    const runLocal = (args) => spawnSync(process.execPath, [cli, ...args, localRoot,
      "--agents", "claude,codex,cursor"], { encoding: "utf8" });
    let result = runLocal(["init"]);
    assert.equal(result.status, 0, result.stderr);
    const custom = "---\nname: local-demo\ndescription: Custom instructions\n---\n\n# Local\nRead local-demo/data.bin.\n";
    const claudePath = path.join(localRoot, ".claude/skills/local-demo/SKILL.md");
    const codexPath = path.join(localRoot, ".agents/skills/local-demo/SKILL.md");
    const cursorPath = path.join(localRoot, ".cursor/commands/local-demo.md");
    await mkdir(path.dirname(codexPath), { recursive: true });
    await mkdir(path.join(path.dirname(codexPath), "local-demo"), { recursive: true });
    await writeFile(codexPath, custom);
    const binary = Buffer.from([0, 255, 128, 42]);
    await writeFile(path.join(path.dirname(codexPath), "local-demo/data.bin"), binary);
    result = runLocal(["update", "--dry-run"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(claudePath), false, "dry-run must not create local skills");
    assert.equal(await readFile(codexPath, "utf8"), custom);
    result = runLocal(["update"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(await readFile(claudePath, "utf8"), custom);
    assert.match(await readFile(codexPath, "utf8"), /conforme `\.claude\/skills\/local-demo\/SKILL\.md`/);
    assert.match(await readFile(cursorPath, "utf8"), /conforme `\.claude\/skills\/local-demo\/SKILL\.md`/);
    assert.deepEqual(await readFile(path.join(path.dirname(claudePath), "local-demo/data.bin")), binary);
    const before = await readFile(codexPath, "utf8");
    result = runLocal(["update"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(await readFile(codexPath, "utf8"), before, "second update must be stable");
    for (const selection of ["codex,cursor,claude", "cursor,claude,codex", "claude,codex,cursor"]) {
      result = spawnSync(process.execPath, [cli, "update", localRoot, "--agents", selection], { encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      const primaryPath = selection.startsWith("codex") ? codexPath : selection.startsWith("cursor") ? cursorPath : claudePath;
      assert.equal(await readFile(primaryPath, "utf8"), custom, "changing primary must resolve the old wrapper");
      assert.deepEqual(await readFile(path.join(path.dirname(primaryPath), "local-demo/data.bin")), binary);
    }
    const managed = path.join(localRoot, ".claude/skills/pbq-spec/SKILL.md");
    await writeFile(codexPath, "divergent local instructions");
    result = runLocal(["update"]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(await readFile(claudePath, "utf8"), custom, "primary instructions remain authoritative");
    assert.equal(await readFile(codexPath, "utf8"), before, "divergent secondary becomes a direct wrapper");
    await writeFile(path.join(path.dirname(codexPath), "local-demo/data.bin"), "secondary resource");
    await writeFile(path.join(path.dirname(codexPath), "secondary-only.txt"), "keep locally");
    result = runLocal(["update"]);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(await readFile(path.join(path.dirname(claudePath), "local-demo/data.bin")), binary);
    assert.equal(await readFile(path.join(path.dirname(codexPath), "local-demo/data.bin"), "utf8"), "secondary resource");
    assert.equal(existsSync(path.join(path.dirname(claudePath), "secondary-only.txt")), false);
    await writeFile(codexPath, before.replace(".claude/skills/local-demo/SKILL.md", ".agents/skills/local-demo/SKILL.md"));
    result = runLocal(["update"]);
    assert.equal(result.status, 0, result.stderr, "circular secondary reference is replaced");
    assert.equal(await readFile(codexPath, "utf8"), before);
    await writeFile(codexPath, before.replace(".claude/skills/local-demo/SKILL.md", ".claude/skills/missing/SKILL.md"));
    result = runLocal(["update"]);
    assert.equal(result.status, 0, result.stderr, "broken secondary reference is replaced");
    assert.equal(await readFile(codexPath, "utf8"), before);
    const selfReference = before;
    await writeFile(claudePath, selfReference);
    await writeFile(managed, "must stay until preflight passes");
    result = runLocal(["update"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /referencia circular/);
    assert.equal(await readFile(managed, "utf8"), "must stay until preflight passes");
    await writeFile(claudePath, before.replace(".claude/skills/local-demo/SKILL.md", ".claude/skills/missing/SKILL.md"));
    result = runLocal(["update"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /referencia quebrada/);
    result = spawnSync(process.execPath, [cli, "update", localRoot, "--no-agent-integration"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.match(await readFile(claudePath, "utf8"), /missing/);
    await writeFile(claudePath, custom);
    await writeFile(codexPath, custom);
    result = spawnSync(process.execPath, [cli, "update", localRoot, "--agents", "codex"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(existsSync(claudePath), "unselected local skills must remain");
    const unrelated = path.join(localRoot, ".claude/skills/only-unselected/SKILL.md");
    await mkdir(path.dirname(unrelated), { recursive: true });
    await writeFile(unrelated, "exclusive instructions");
    result = spawnSync(process.execPath, [cli, "update", localRoot, "--agents", "codex"], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(existsSync(path.join(localRoot, ".agents/skills/only-unselected/SKILL.md")), false);
  } finally {
    await rm(localRoot, { recursive: true, force: true });
  }

  // Reproduction of MAX's merge-maxcore: the first agent wins in init and update.
  for (const command of ["init", "update"]) {
    for (const selection of ["claude,codex,cursor", "codex,claude,cursor", "cursor,codex,claude"]) {
      const priorityRoot = await mkdtemp(path.join(tmpdir(), "pbq-primary-base-"));
      try {
        if (command === "update") {
          const setup = spawnSync(process.execPath, [cli, "init", priorityRoot, "--agents", selection], { encoding: "utf8" });
          assert.equal(setup.status, 0, setup.stderr);
        }
        const localPaths = { claude: ".claude/skills/merge-maxcore/SKILL.md", codex: ".agents/skills/merge-maxcore/SKILL.md", cursor: ".cursor/commands/merge-maxcore.md" };
        const originals = {}, resources = {};
        for (const [agent, relative] of Object.entries(localPaths)) {
          originals[agent] = `---\nname: merge-maxcore\ndescription: ${agent} source\n---\n\nInstructions from ${agent}.\n`;
          const directory = path.dirname(path.join(priorityRoot, relative));
          await mkdir(path.join(directory, "merge-maxcore"), { recursive: true });
          await writeFile(path.join(priorityRoot, relative), originals[agent]);
          resources[agent] = Buffer.from([0, agent.length, 255]);
          await writeFile(path.join(directory, "merge-maxcore/data.bin"), resources[agent]);
        }
        const invoke = (extra = []) => spawnSync(process.execPath, [cli, command, priorityRoot, "--agents", selection, ...extra], { encoding: "utf8" });
        const dry = invoke(["--dry-run"]);
        assert.equal(dry.status, 0, dry.stderr);
        for (const [agent, relative] of Object.entries(localPaths)) assert.equal(await readFile(path.join(priorityRoot, relative), "utf8"), originals[agent]);
        if (command === "init") assert.equal(existsSync(path.join(priorityRoot, ".plan-build-qa")), false, "init dry-run must not create harness");
        const applied = invoke();
        assert.equal(applied.status, 0, applied.stderr || applied.stdout);
        const primary = selection.split(",")[0];
        const snapshot = {};
        for (const [agent, relative] of Object.entries(localPaths)) {
          const content = await readFile(path.join(priorityRoot, relative), "utf8");
          if (agent === primary) assert.equal(content, originals[primary], "first agent is the unchanged base");
          else {
            assert.ok(content.includes(localPaths[primary]), "secondary references first agent directly");
            assert.ok(!content.includes(`Instructions from ${agent}.`), "divergent secondary instructions are replaced");
          }
          assert.deepEqual(await readFile(path.join(path.dirname(path.join(priorityRoot, relative)), "merge-maxcore/data.bin")), resources[agent], "secondary resources remain untouched");
          snapshot[agent] = { content, mtimeMs: (await stat(path.join(priorityRoot, relative))).mtimeMs };
        }
        const repeated = invoke();
        assert.equal(repeated.status, 0, repeated.stderr);
        for (const [agent, relative] of Object.entries(localPaths)) {
          assert.equal(await readFile(path.join(priorityRoot, relative), "utf8"), snapshot[agent].content);
          assert.equal((await stat(path.join(priorityRoot, relative))).mtimeMs, snapshot[agent].mtimeMs, "repeat does not rewrite unchanged local files");
        }
      } finally {
        await rm(priorityRoot, { recursive: true, force: true });
      }
    }
  }

  // Custom project skills: pbq skill create/sync keep the primary/reference layout.
  {
    const adapterRoot = path.join(cliDir, "templates/adapters/skills");
    const adapterSkills = (await readdir(adapterRoot)).filter((name) => existsSync(path.join(adapterRoot, name, "SKILL.md")));
    assert.ok(adapterSkills.includes("pbq-create-skill"), "pbq-create-skill is a PBQ skill");
    assert.ok(adapterSkills.every((skill) => skill.startsWith("pbq-")), "all PBQ skills use the prefix");
    assert.deepEqual(adapterSkills.filter((skill) => skill.endsWith("-custom")), [], "-custom namespace is reserved for projects");
    const skillCases = [
      { selection: "codex,claude", primary: ".agents/skills/pbq-report-custom/SKILL.md", references: [".claude/skills/pbq-report-custom/SKILL.md"] },
      { selection: "cursor,codex", primary: ".cursor/commands/pbq-report-custom.md", references: [".agents/skills/pbq-report-custom/SKILL.md"] }
    ];
    for (const { selection, primary, references } of skillCases) {
      const customRoot = await mkdtemp(path.join(tmpdir(), "pbq-custom-skill-"));
      try {
        const setup = spawnSync(process.execPath, [cli, "init", customRoot, "--agents", selection], { encoding: "utf8" });
        assert.equal(setup.status, 0, setup.stderr || setup.stdout);
        for (const agentPath of [primary.replace("pbq-report-custom", "pbq-create-skill"), ...references.map((r) => r.replace("pbq-report-custom", "pbq-create-skill"))]) {
          assert.ok(existsSync(path.join(customRoot, agentPath)), `pbq-create-skill installed: ${agentPath}`);
        }
        const skill = (...extra) => spawnSync(process.execPath, [cli, "skill", ...extra, "--path", customRoot], { encoding: "utf8" });
        const all = [primary, ...references];
        const description = "Gera relatorio: semanal #1";
        const dry = skill("create", "pbq-report-custom", "--description", description, "--dry-run");
        assert.equal(dry.status, 0, dry.stderr);
        assert.match(dry.stdout, new RegExp(primary.replace(/[.]/g, "\\.")));
        for (const relative of all) assert.equal(existsSync(path.join(customRoot, relative)), false, "dry-run writes nothing");
        for (const [args, label] of [
          [["create", "report", "--description", "x"], "missing -custom suffix"],
          [["create", "Report-Custom", "--description", "x"], "uppercase name"],
          [["create", "report--custom", "--description", "x"], "invalid kebab-case"],
          [["create", "pbq-report-custom"], "missing description"],
          [["create", "pbq-report-custom", "--description", "a\nb"], "multiline description"]
        ]) {
          const rejected = skill(...args);
          assert.notEqual(rejected.status, 0, label);
          for (const relative of all) assert.equal(existsSync(path.join(customRoot, relative)), false, `${label} writes nothing`);
        }
        const created = skill("create", selection.startsWith("cursor") ? "pbq-report-custom" : "report-custom", "--description", description);
        assert.equal(created.status, 0, created.stderr || created.stdout);
        const primaryContent = await readFile(path.join(customRoot, primary), "utf8");
        assert.match(primaryContent, /^---\nname: pbq-report-custom\ndescription: "Gera relatorio: semanal #1"\n---\n/, "quoted YAML description");
        assert.match(primaryContent, /## Fluxo/);
        for (const relative of references) {
          const reference = await readFile(path.join(customRoot, relative), "utf8");
          assert.ok(reference.includes(`Execute a skill \`pbq-report-custom\` deste projeto conforme \`${primary}\`.`), "reference points to primary");
          assert.ok(!reference.includes("## Fluxo"), "reference carries no body");
        }
        const duplicate = skill("create", "pbq-report-custom", "--description", "other");
        assert.notEqual(duplicate.status, 0, "existing skill is rejected");
        assert.equal(await readFile(path.join(customRoot, primary), "utf8"), primaryContent, "existing skill untouched");
        // Update keeps treating the wrappers as references, not divergent copies.
        const update = spawnSync(process.execPath, [cli, "update", customRoot, "--agents", selection], { encoding: "utf8" });
        assert.equal(update.status, 0, update.stderr || update.stdout);
        assert.equal(await readFile(path.join(customRoot, primary), "utf8"), primaryContent, "update preserves custom primary");
        await writeFile(path.join(customRoot, primary), primaryContent.replace(/^description: .*$/m, "description: Novo texto"));
        const synced = skill("sync");
        assert.equal(synced.status, 0, synced.stderr || synced.stdout);
        for (const relative of references) {
          if (relative.startsWith(".cursor/")) continue;
          assert.match(await readFile(path.join(customRoot, relative), "utf8"), /description: Novo texto/, "sync refreshes reference frontmatter");
        }
        const mtimes = await Promise.all(all.map(async (relative) => (await stat(path.join(customRoot, relative))).mtimeMs));
        const resynced = skill("sync");
        assert.equal(resynced.status, 0, resynced.stderr);
        assert.doesNotMatch(resynced.stdout, /atualizado|criado/, "second sync changes nothing");
        assert.deepEqual(await Promise.all(all.map(async (relative) => (await stat(path.join(customRoot, relative))).mtimeMs)), mtimes);
      } finally {
        await rm(customRoot, { recursive: true, force: true });
      }
    }
    const noAgentsRoot = await mkdtemp(path.join(tmpdir(), "pbq-custom-noagents-"));
    try {
      const setup = spawnSync(process.execPath, [cli, "init", noAgentsRoot, "--no-agent-integration"], { encoding: "utf8" });
      assert.equal(setup.status, 0, setup.stderr || setup.stdout);
      const manifestFile = path.join(noAgentsRoot, ".plan-build-qa/manifest.json");
      const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
      delete manifest.agents;
      await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
      const rejected = spawnSync(process.execPath, [cli, "skill", "create", "pbq-report-custom", "--description", "x", "--path", noAgentsRoot], { encoding: "utf8" });
      assert.notEqual(rejected.status, 0, "manifest without agents is rejected");
      assert.match(rejected.stderr + rejected.stdout, /pbq update/);
      manifest.agents = ["codex"];
      await writeFile(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
      const reservedWord = spawnSync(process.execPath, [cli, "skill", "create", "pbq-flag-custom", "--description", "true", "--path", noAgentsRoot], { encoding: "utf8" });
      assert.equal(reservedWord.status, 0, reservedWord.stderr || reservedWord.stdout);
      assert.match(await readFile(path.join(noAgentsRoot, ".agents/skills/pbq-flag-custom/SKILL.md"), "utf8"), /^description: "true"$/m, "YAML literals stay strings");
      await rm(path.join(noAgentsRoot, ".agents"), { recursive: true, force: true });
      for (const directory of [".claude", ".agents", ".cursor"]) assert.equal(existsSync(path.join(noAgentsRoot, directory)), false);
    } finally {
      await rm(noAgentsRoot, { recursive: true, force: true });
    }
  }

  const legacySkillRoot = await mkdtemp(path.join(tmpdir(), "pbq-legacy-skill-"));
  try {
    const runInstall = (...args) => spawnSync(process.execPath, [cli, args[0], legacySkillRoot, ...args.slice(1)], { encoding: "utf8" });
    const setup = runInstall("init", "--agents", "claude,codex,cursor");
    assert.equal(setup.status, 0, setup.stderr || setup.stdout);
    const manifestPath = path.join(legacySkillRoot, ".plan-build-qa/manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const managed = ".claude/skills/spec/SKILL.md";
    const customized = ".cursor/commands/spec.md";
    const local = ".agents/skills/spec/SKILL.md";
    const custom = ".agents/skills/legacy-custom/SKILL.md";
    for (const [relative, content] of [[managed, "original"], [customized, "edited"], [local, "local spec"], [custom, "legacy custom"]]) {
      const absolute = path.join(legacySkillRoot, relative);
      await mkdir(path.dirname(absolute), { recursive: true });
      await writeFile(absolute, content);
    }
    for (const relative of [managed, customized]) manifest.files[relative] = { sha256: sha256Text("original") };
    await writeFile(manifestPath, JSON.stringify(manifest));

    const noAgents = runInstall("update", "--no-agent-integration");
    assert.equal(noAgents.status, 0, noAgents.stderr || noAgents.stdout);
    assert.ok(existsSync(path.join(legacySkillRoot, managed)));
    const dryRun = runInstall("update", "--agents", "codex,claude,cursor", "--dry-run");
    assert.equal(dryRun.status, 0, dryRun.stderr || dryRun.stdout);
    assert.ok(existsSync(path.join(legacySkillRoot, managed)));
    const update = runInstall("update", "--agents", "codex,claude,cursor");
    assert.equal(update.status, 0, update.stderr || update.stdout);
    assert.equal(existsSync(path.join(legacySkillRoot, managed)), false);
    for (const [relative, content] of [[customized, "edited"], [local, "local spec"], [custom, "legacy custom"]]) {
      assert.equal(await readFile(path.join(legacySkillRoot, relative), "utf8"), content);
    }
    assert.match(await readFile(path.join(legacySkillRoot, skillPaths.cursor), "utf8"), /\.agents\/skills\/pbq-spec\/SKILL\.md/);
  } finally {
    await rm(legacySkillRoot, { recursive: true, force: true });
  }

  // pbq update may adjust a -custom skill but never deletes it or drops it from a selected agent.
  {
    const agentSkillPath = (agent, skill) => agent === "cursor" ? `.cursor/commands/${skill}.md`
      : `${agent === "claude" ? ".claude" : ".agents"}/skills/${skill}/SKILL.md`;
    const wrapperFor = (skill, target) => `Execute a skill \`${skill}\` deste projeto conforme \`${target}\`.`;
    const listCustom = async (base) => {
      const found = [];
      const walk = async (relative) => {
        const absolute = path.join(base, relative);
        if (!existsSync(absolute)) return;
        for (const entry of await readdir(absolute, { withFileTypes: true })) {
          const child = path.posix.join(relative, entry.name);
          if (entry.isDirectory()) await walk(child);
          else if (child.includes("-custom")) found.push(child);
        }
      };
      for (const directory of [".claude/skills", ".agents/skills", ".cursor/commands"]) await walk(directory);
      return found.sort();
    };
    const keepRoot = await mkdtemp(path.join(tmpdir(), "pbq-custom-keep-"));
    try {
      const init = spawnSync(process.execPath, [cli, "init", keepRoot, "--agents", "codex,claude"], { encoding: "utf8" });
      assert.equal(init.status, 0, init.stderr || init.stdout);
      const created = spawnSync(process.execPath, [cli, "skill", "create", "pbq-sgn-custom", "--description", "SGN flow", "--path", keepRoot], { encoding: "utf8" });
      assert.equal(created.status, 0, created.stderr || created.stdout);
      const codexBody = path.join(keepRoot, ".agents/skills/pbq-sgn-custom/SKILL.md");
      await writeFile(codexBody, (await readFile(codexBody, "utf8")).replace("1. TODO", "1. Meu fluxo SGN"));
      await mkdir(path.join(keepRoot, ".agents/skills/pbq-sgn-custom/scripts"), { recursive: true });
      await writeFile(path.join(keepRoot, ".agents/skills/pbq-sgn-custom/scripts/x.sh"), "echo sgn\n");
      for (const selection of ["claude,codex", "claude", "cursor", "codex,claude,cursor", "codex,claude"]) {
        const before = await listCustom(keepRoot);
        const beforeAgents = selection === "cursor" ? {
          agents: await readFile(codexBody, "utf8"),
          claude: await readFile(path.join(keepRoot, ".claude/skills/pbq-sgn-custom/SKILL.md"), "utf8")
        } : null;
        const update = spawnSync(process.execPath, [cli, "update", keepRoot, "--agents", selection, "--force"], { encoding: "utf8" });
        assert.equal(update.status, 0, `${selection}: ${update.stderr || update.stdout}`);
        const after = await listCustom(keepRoot);
        for (const relative of before) assert.ok(after.includes(relative), `${selection}: ${relative} must not be deleted`);
        const agents = selection.split(",");
        const primaryPath = agentSkillPath(agents[0], "pbq-sgn-custom");
        assert.match(await readFile(path.join(keepRoot, primaryPath), "utf8"), /1\. Meu fluxo SGN/, `${selection}: primary keeps the body`);
        for (const agent of agents.slice(1)) {
          const reference = await readFile(path.join(keepRoot, agentSkillPath(agent, "pbq-sgn-custom")), "utf8");
          assert.ok(reference.includes(wrapperFor("pbq-sgn-custom", primaryPath)), `${selection}: ${agent} references the primary`);
        }
        if (beforeAgents) {
          assert.equal(await readFile(path.join(keepRoot, ".cursor/commands/pbq-sgn-custom/scripts/x.sh"), "utf8"), "echo sgn\n", "resource follows the Cursor primary");
          assert.equal(await readFile(codexBody, "utf8"), beforeAgents.agents, "unselected codex copy untouched");
          assert.equal(await readFile(path.join(keepRoot, ".claude/skills/pbq-sgn-custom/SKILL.md"), "utf8"), beforeAgents.claude, "unselected claude copy untouched");
        }
      }
    } finally {
      await rm(keepRoot, { recursive: true, force: true });
    }
    // Reverse layout: a Cursor-only custom skill seeds a codex primary, keeping the pbq-cur-custom/ resource path.
    const reverseRoot = await mkdtemp(path.join(tmpdir(), "pbq-custom-reverse-"));
    try {
      const init = spawnSync(process.execPath, [cli, "init", reverseRoot, "--agents", "cursor"], { encoding: "utf8" });
      assert.equal(init.status, 0, init.stderr || init.stdout);
      const created = spawnSync(process.execPath, [cli, "skill", "create", "pbq-cur-custom", "--description", "Cursor flow", "--path", reverseRoot], { encoding: "utf8" });
      assert.equal(created.status, 0, created.stderr || created.stdout);
      await mkdir(path.join(reverseRoot, ".cursor/commands/pbq-cur-custom/scripts"), { recursive: true });
      await writeFile(path.join(reverseRoot, ".cursor/commands/pbq-cur-custom/scripts/y.sh"), "echo cur\n");
      const cursorBody = await readFile(path.join(reverseRoot, ".cursor/commands/pbq-cur-custom.md"), "utf8");
      const update = spawnSync(process.execPath, [cli, "update", reverseRoot, "--agents", "codex", "--force"], { encoding: "utf8" });
      assert.equal(update.status, 0, update.stderr || update.stdout);
      assert.equal(await readFile(path.join(reverseRoot, ".agents/skills/pbq-cur-custom/SKILL.md"), "utf8"), cursorBody, "codex primary receives the Cursor body");
      assert.equal(await readFile(path.join(reverseRoot, ".agents/skills/pbq-cur-custom/pbq-cur-custom/scripts/y.sh"), "utf8"), "echo cur\n", "resource keeps its pbq-cur-custom/ relative path");
      assert.equal(await readFile(path.join(reverseRoot, ".cursor/commands/pbq-cur-custom.md"), "utf8"), cursorBody, "Cursor files remain");
      assert.ok(existsSync(path.join(reverseRoot, ".cursor/commands/pbq-cur-custom/scripts/y.sh")));
    } finally {
      await rm(reverseRoot, { recursive: true, force: true });
    }
  }

  const trimRoot = await mkdtemp(path.join(tmpdir(), "pbq-agent-trim-"));
  try {
    const initCursorOnly = spawnSync(process.execPath, [cli, "init", trimRoot, "--agents", "cursor"], { encoding: "utf8" });
    assert.equal(initCursorOnly.status, 0, initCursorOnly.stderr || initCursorOnly.stdout);
    const commandPath = path.join(trimRoot, skillPaths.cursor);
    const withEdgeWhitespace = `  \n\n${canonicalSpec}\n \n`;
    await writeFile(commandPath, withEdgeWhitespace, "utf8");
    const updateTrim = spawnSync(process.execPath, [cli, "update", trimRoot, "--agents", "cursor"], { encoding: "utf8" });
    assert.equal(updateTrim.status, 0, updateTrim.stderr || updateTrim.stdout);
    assert.equal(await readFile(commandPath, "utf8"), withEdgeWhitespace, "update preserva conteudo equivalente");
    assert.equal(existsSync(`${commandPath}.pbq-new`), false, "update nao gera candidato por whitespace nas extremidades");
  } finally {
    await rm(trimRoot, { recursive: true, force: true });
  }

  const directUpdateRoot = await mkdtemp(path.join(tmpdir(), "pbq-direct-update-"));
  try {
    const initCursor = spawnSync(process.execPath, [cli, "init", directUpdateRoot, "--agents", "cursor"], { encoding: "utf8" });
    assert.equal(initCursor.status, 0, initCursor.stderr || initCursor.stdout);
    const cursorPath = path.join(directUpdateRoot, ".cursor/commands/pbq-spec.md");
    const manifestPath = path.join(directUpdateRoot, ".plan-build-qa/manifest.json");
    const roadmapPath = path.join(directUpdateRoot, ".plan-build-qa/roadmap.md");
    const sensorsPath = path.join(directUpdateRoot, ".plan-build-qa/sensors.json");
    await writeFile(cursorPath, "cursor customizado\n", "utf8");
    await writeFile(roadmapPath, "# Roadmap local\n\nPreservar este estado.\n", "utf8");
    const localSensors = JSON.stringify({ version: 2, sensors: [{ name: "local-only", command: "echo ok", on: ["manual"] }] }, null, 2) + "\n";
    await writeFile(sensorsPath, localSensors, "utf8");
    const oldManifest = await readFile(manifestPath, "utf8");

    const dryRunUpdate = spawnSync(process.execPath, [cli, "update", directUpdateRoot, "--agents", "claude,codex,cursor", "--dry-run"], { encoding: "utf8" });
    assert.equal(dryRunUpdate.status, 0, dryRunUpdate.stderr || dryRunUpdate.stdout);
    assert.match(dryRunUpdate.stdout, /Updated:/);
    assert.equal(await readFile(cursorPath, "utf8"), "cursor customizado\n", "dry-run nao escreve o comando");
    assert.equal(await readFile(manifestPath, "utf8"), oldManifest, "dry-run nao escreve manifest");
    assert.equal(existsSync(`${cursorPath}.pbq-new`), false, "dry-run nao cria candidato");

    const directUpdate = spawnSync(process.execPath, [cli, "update", directUpdateRoot, "--agents", "claude,codex,cursor"], { encoding: "utf8" });
    assert.equal(directUpdate.status, 0, directUpdate.stderr || directUpdate.stdout);
    assert.match(await readFile(cursorPath, "utf8"), /\.claude\/skills\/pbq-spec\/SKILL\.md/, "update sobrescreve comando customizado com referencia prioritaria");
    assert.equal(existsSync(`${cursorPath}.pbq-new`), false, "update nao cria candidato");
    const updatedManifest = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.deepEqual(updatedManifest.agents, ["claude", "codex", "cursor"], "manifest original atualiza a selecao");
    assert.equal(existsSync(`${manifestPath}.pbq-new`), false, "manifest nao cria candidato");
    assert.equal(await readFile(roadmapPath, "utf8"), "# Roadmap local\n\nPreservar este estado.\n", "roadmap local e preservado");
    assert.equal(await readFile(sensorsPath, "utf8"), localSensors, "sensores locais sao preservados");
  } finally {
    await rm(directUpdateRoot, { recursive: true, force: true });
  }

  const constitutionRoot = await mkdtemp(path.join(tmpdir(), "pbq-constitution-review-"));
  try {
    const initConstitution = spawnSync(process.execPath, [cli, "init", constitutionRoot, "--agents", "codex"], { encoding: "utf8" });
    assert.equal(initConstitution.status, 0, initConstitution.stderr || initConstitution.stdout);
    const architectureKey = ".plan-build-qa/constitution/architecture.md";
    const testingKey = ".plan-build-qa/constitution/testing.md";
    const operationsKey = ".plan-build-qa/constitution/operations.md";
    const architecturePath = path.join(constitutionRoot, architectureKey);
    const testingPath = path.join(constitutionRoot, testingKey);
    const operationsPath = path.join(constitutionRoot, operationsKey);
    const manifestPath = path.join(constitutionRoot, ".plan-build-qa/manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    const oldArchitectureHash = manifest.files[architectureKey].sha256;
    const localArchitecture = `${await readFile(architecturePath, "utf8")}\n## Decisao local MAX\n\nPreservar esta regra.\n`;
    const localOperations = "# Constitution: Operations\n\nRegra local sem baseline.\n";
    const oldTesting = "# Constitution: Testing\n\nVersao gerenciada antiga.\n";
    await writeFile(architecturePath, localArchitecture, "utf8");
    await writeFile(operationsPath, localOperations, "utf8");
    await writeFile(testingPath, oldTesting, "utf8");
    manifest.files[testingKey].sha256 = sha256Text(oldTesting);
    delete manifest.files[operationsKey];
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
    const beforeDryRunManifest = await readFile(manifestPath, "utf8");

    const reviewDryRun = spawnSync(process.execPath, [cli, "update", constitutionRoot, "--agents", "codex", "--dry-run"], { encoding: "utf8" });
    assert.equal(reviewDryRun.status, 0, reviewDryRun.stderr || reviewDryRun.stdout);
    assert.match(reviewDryRun.stdout, /\| \.plan-build-qa\/constitution\/architecture\.md \| preservado para revisao \| alterado localmente \|/);
    assert.match(reviewDryRun.stdout, /\| \.plan-build-qa\/constitution\/operations\.md \| preservado para revisao \| sem versao anterior confiavel \|/);
    assert.match(reviewDryRun.stdout, /\| \.plan-build-qa\/constitution\/testing\.md \| atualizaria \| versao gerada diferente \|/);
    assert.equal(await readFile(architecturePath, "utf8"), localArchitecture, "dry-run preserva architecture");
    assert.equal(await readFile(testingPath, "utf8"), oldTesting, "dry-run preserva testing");
    assert.equal(await readFile(manifestPath, "utf8"), beforeDryRunManifest, "dry-run preserva manifest");

    const reviewUpdate = spawnSync(process.execPath, [cli, "update", constitutionRoot, "--agents", "codex"], { encoding: "utf8" });
    assert.equal(reviewUpdate.status, 0, reviewUpdate.stderr || reviewUpdate.stdout);
    assert.equal((reviewUpdate.stdout.match(/^\| \.plan-build-qa\/constitution\/[^|]+ \|/gm) || []).length, 4, "update lista cada constitution uma vez");
    assert.equal((reviewUpdate.stdout.match(/\[pbq\] Constitution:/g) || []).length, 1, "update imprime uma tabela de constitution");
    assert.doesNotMatch(reviewUpdate.stdout, /\[pbq\] Constitution preservada para revisao/, "update nao duplica linhas individuais");
    assert.match(reviewUpdate.stdout, /\| \.plan-build-qa\/constitution\/testing\.md \| atualizado \| versao gerada diferente \|/);
    assert.match(reviewUpdate.stdout, /\| \.plan-build-qa\/constitution\/architecture\.md \| preservado para revisao \| alterado localmente \|/);
    assert.equal(await readFile(architecturePath, "utf8"), localArchitecture, "constitution local alterada e preservada");
    assert.equal(await readFile(operationsPath, "utf8"), localOperations, "constitution sem baseline e preservada");
    assert.doesNotMatch(await readFile(testingPath, "utf8"), /Versao gerenciada antiga/, "constitution igual ao hash anterior recebe update");
    assert.equal(existsSync(`${architecturePath}.pbq-new`), false, "revisao nao cria candidato");
    const reviewedManifest = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.equal(reviewedManifest.files[architectureKey].sha256, oldArchitectureHash, "manifest retém hash anterior da constitution preservada");
    assert.equal(Object.hasOwn(reviewedManifest.files, operationsKey), false, "manifest nao inventa baseline para constitution preservada");
    assert.equal(reviewedManifest.files[testingKey].sha256, sha256Text(await readFile(testingPath, "utf8")), "manifest registra constitution atualizada");

    const forcedUpdate = spawnSync(process.execPath, [cli, "update", constitutionRoot, "--agents", "codex", "--force"], { encoding: "utf8" });
    assert.equal(forcedUpdate.status, 0, forcedUpdate.stderr || forcedUpdate.stdout);
    assert.doesNotMatch(await readFile(architecturePath, "utf8"), /Decisao local MAX/, "force substitui constitution revisada");
    assert.doesNotMatch(await readFile(operationsPath, "utf8"), /Regra local sem baseline/, "force substitui constitution sem baseline");
    const forcedManifest = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.equal(forcedManifest.files[architectureKey].sha256, sha256Text(await readFile(architecturePath, "utf8")));
    assert.equal(forcedManifest.files[operationsKey].sha256, sha256Text(await readFile(operationsPath, "utf8")));

    const equivalentArchitecture = ` \n${await readFile(architecturePath, "utf8")}\n \n`;
    await writeFile(architecturePath, equivalentArchitecture, "utf8");
    const equivalentUpdate = spawnSync(process.execPath, [cli, "update", constitutionRoot, "--agents", "codex"], { encoding: "utf8" });
    assert.equal(equivalentUpdate.status, 0, equivalentUpdate.stderr || equivalentUpdate.stdout);
    assert.equal(await readFile(architecturePath, "utf8"), equivalentArchitecture, "constitution equivalente apos trim nao e reescrita");
    const equivalentManifest = JSON.parse(await readFile(manifestPath, "utf8"));
    assert.equal(equivalentManifest.files[architectureKey].sha256, sha256Text(equivalentArchitecture), "manifest registra bytes realmente mantidos");
  } finally {
    await rm(constitutionRoot, { recursive: true, force: true });
  }

  const cursorPreserveRoot = await mkdtemp(path.join(tmpdir(), "pbq-cursor-preserve-"));
  try {
    const initPreserve = spawnSync(
      process.execPath, [cli, "init", cursorPreserveRoot, "--agents", "claude,cursor"], { encoding: "utf8" }
    );
    assert.equal(initPreserve.status, 0, initPreserve.stderr || initPreserve.stdout);
    const cursorCommandPath = path.join(cursorPreserveRoot, ".cursor/commands/pbq-spec.md");
    await writeFile(cursorCommandPath, `${await readFile(cursorCommandPath, "utf8")}\nCUSTOM\n`, "utf8");

    const updateDropCustomized = spawnSync(
      process.execPath, [cli, "update", cursorPreserveRoot, "--agents", "claude"], { encoding: "utf8" }
    );
    assert.equal(updateDropCustomized.status, 0, updateDropCustomized.stderr || updateDropCustomized.stdout);
    assert.match(updateDropCustomized.stdout, /preservado.*\.cursor\/commands\/pbq-spec\.md/, "update nao deve apagar arquivo cursor customizado");
    assert.match(await readFile(cursorCommandPath, "utf8"), /CUSTOM/, "conteudo customizado deve ser preservado");
  } finally {
    await rm(cursorPreserveRoot, { recursive: true, force: true });
  }

  // spec-260921-7a1b package-3 (correcao): update deve remover arquivo deprecado orfao
  // (nao gerado mais pelo gerador atual, mas ainda listado no manifest de uma instalacao antiga)
  const deprecatedRoot = await mkdtemp(path.join(tmpdir(), "pbq-deprecated-file-"));
  try {
    const initDeprecated = spawnSync(
      process.execPath, [cli, "init", deprecatedRoot, "--agents", "claude,codex"], { encoding: "utf8" }
    );
    assert.equal(initDeprecated.status, 0, initDeprecated.stderr || initDeprecated.stdout);

    const deprecatedRelPath = ".plan-build-qa/harness/scripts/run-fast.sh";
    const deprecatedAbsPath = path.join(deprecatedRoot, deprecatedRelPath);
    const deprecatedContent = "#!/bin/sh\necho legacy-run-fast\n";
    await mkdir(path.dirname(deprecatedAbsPath), { recursive: true });
    await writeFile(deprecatedAbsPath, deprecatedContent, "utf8");

    const manifestPath = path.join(deprecatedRoot, ".plan-build-qa/manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.files[deprecatedRelPath] = { sha256: sha256Text(deprecatedContent) };
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

    const dryRunDeprecated = spawnSync(
      process.execPath, [cli, "update", deprecatedRoot, "--agents", "claude,codex", "--dry-run"], { encoding: "utf8" }
    );
    assert.equal(dryRunDeprecated.status, 0, dryRunDeprecated.stderr || dryRunDeprecated.stdout);
    assert.match(
      dryRunDeprecated.stdout,
      /Would remove deprecated file.*run-fast\.sh/,
      "dry-run deve reportar remocao do arquivo deprecado orfao"
    );
    assert.ok(existsSync(deprecatedAbsPath), "dry-run nao deve apagar nada de verdade");

    const realUpdateDeprecated = spawnSync(
      process.execPath, [cli, "update", deprecatedRoot, "--agents", "claude,codex"], { encoding: "utf8" }
    );
    assert.equal(realUpdateDeprecated.status, 0, realUpdateDeprecated.stderr || realUpdateDeprecated.stdout);
    assert.match(realUpdateDeprecated.stdout, /Deprecated file removed.*run-fast\.sh/);
    assert.equal(existsSync(deprecatedAbsPath), false, "update real deve remover o arquivo deprecado orfao nao customizado");
  } finally {
    await rm(deprecatedRoot, { recursive: true, force: true });
  }

  // mesmo cenario, mas com o arquivo deprecado customizado pelo usuario: deve ser preservado
  const deprecatedCustomRoot = await mkdtemp(path.join(tmpdir(), "pbq-deprecated-custom-"));
  try {
    const initCustom = spawnSync(
      process.execPath, [cli, "init", deprecatedCustomRoot, "--agents", "claude,codex"], { encoding: "utf8" }
    );
    assert.equal(initCustom.status, 0, initCustom.stderr || initCustom.stdout);

    const deprecatedRelPath = ".plan-build-qa/harness/scripts/run-medium.sh";
    const deprecatedAbsPath = path.join(deprecatedCustomRoot, deprecatedRelPath);
    const originalContent = "#!/bin/sh\necho legacy-run-medium\n";
    await mkdir(path.dirname(deprecatedAbsPath), { recursive: true });

    const manifestPath = path.join(deprecatedCustomRoot, ".plan-build-qa/manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.files[deprecatedRelPath] = { sha256: sha256Text(originalContent) };
    await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");

    const customizedContent = `${originalContent}echo CUSTOM\n`;
    await writeFile(deprecatedAbsPath, customizedContent, "utf8");

    const updateCustomDeprecated = spawnSync(
      process.execPath, [cli, "update", deprecatedCustomRoot, "--agents", "claude,codex"], { encoding: "utf8" }
    );
    assert.equal(updateCustomDeprecated.status, 0, updateCustomDeprecated.stderr || updateCustomDeprecated.stdout);
    assert.match(
      updateCustomDeprecated.stdout,
      /Deprecated file preservado \(customizado\).*run-medium\.sh/,
      "update deve reportar preservacao do arquivo deprecado customizado"
    );
    assert.equal(await readFile(deprecatedAbsPath, "utf8"), customizedContent, "arquivo deprecado customizado nao deve ser apagado nem alterado");
  } finally {
    await rm(deprecatedCustomRoot, { recursive: true, force: true });
  }

  // spec-019 package-1: sensor add --on (AC1, AC2)
  const onRoot = await mkdtemp(path.join(tmpdir(), "pbq-on-sensor-"));
  try {
    const initOn = spawnSync(process.execPath, [cli, "init", onRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initOn.status, 0, initOn.stderr || initOn.stdout);

    // AC1: --on commit,close
    const addOn = spawnSync(
      process.execPath,
      [cli, "sensor", "add", onRoot, "--name", "explicit-on-sensor", "--on", "commit,close", "--command", "echo ok"],
      { encoding: "utf8" }
    );
    assert.equal(addOn.status, 0, addOn.stderr || addOn.stdout);
    const sensorsOn = JSON.parse(await readFile(path.join(onRoot, ".plan-build-qa/sensors.json"), "utf8"));
    assert.equal(sensorsOn.version, 2, "sensors.json deve ter version 2 apos sensor add");
    const explicitOn = sensorsOn.sensors.find((s) => s.name === "explicit-on-sensor");
    assert.ok(explicitOn, "sensor com --on deve ser cadastrado");
    assert.deepEqual(explicitOn.on, ["commit", "close"], "on deve ser [commit,close]");

    // AC2: --tier medium (no --on) → on:["close"], tier cosmético preservado
    const addTier = spawnSync(
      process.execPath,
      [cli, "sensor", "add", onRoot, "--name", "tier-only-sensor", "--tier", "medium", "--command", "echo medium"],
      { encoding: "utf8" }
    );
    assert.equal(addTier.status, 0, addTier.stderr || addTier.stdout);
    const sensorsTier = JSON.parse(await readFile(path.join(onRoot, ".plan-build-qa/sensors.json"), "utf8"));
    const tierOnly = sensorsTier.sensors.find((s) => s.name === "tier-only-sensor");
    assert.ok(tierOnly, "sensor com --tier deve ser cadastrado");
    assert.deepEqual(tierOnly.on, ["close"], "tier medium deve derivar on:[close]");
    assert.equal(tierOnly.tier, "medium", "tier deve ser preservado como cosmético");

    // --tier fast → on:["commit","close"]
    const addFast = spawnSync(
      process.execPath,
      [cli, "sensor", "add", onRoot, "--name", "fast-tier-sensor", "--tier", "fast", "--command", "echo fast"],
      { encoding: "utf8" }
    );
    assert.equal(addFast.status, 0, addFast.stderr || addFast.stdout);
    const sensorsFast = JSON.parse(await readFile(path.join(onRoot, ".plan-build-qa/sensors.json"), "utf8"));
    const fastTier = sensorsFast.sensors.find((s) => s.name === "fast-tier-sensor");
    assert.deepEqual(fastTier.on, ["commit", "close"], "tier fast deve derivar on:[commit,close]");

    // evidência real: AC4
    const closeOn = spawnSync(
      process.execPath,
      [cli, "package", "close", onRoot, "--spec", "spec-on-test", "--package", "1", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    // fast-tier-sensor (tier:fast) e explicit-on-sensor (sem tier) passam (echo retorna 0) → Score 1
    assert.equal(closeOn.status, 0, closeOn.stderr || closeOn.stdout);
    const evalOn = await readFile(path.join(onRoot, ".plan-build-qa/specs/spec-on-test/evaluations/package-1.md"), "utf8");
    assert.doesNotMatch(evalOn, /fast-tier-sensor.*Executado em \d{4}/, "evidencia nao deve ser apenas timestamp");
  } finally {
    await rm(onRoot, { recursive: true, force: true });
  }

  // spec-019 package-2: pbq guard + hooks
  const guardRoot = await mkdtemp(path.join(tmpdir(), "pbq-guard-"));
  try {
    const initGuard = spawnSync(process.execPath, [cli, "init", guardRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initGuard.status, 0, initGuard.stderr || initGuard.stdout);

    // Add failing sensor with on:commit
    const addFailing = spawnSync(
      process.execPath,
      [cli, "sensor", "add", guardRoot, "--name", "failing-commit", "--on", "commit", "--command", "exit 1"],
      { encoding: "utf8" }
    );
    assert.equal(addFailing.status, 0, addFailing.stderr || addFailing.stdout);

    // AC1: advisory (no active spec with blocking) → exit 0 even with failing sensor
    const guardAdvisory = spawnSync(
      process.execPath, [cli, "guard", "--event", "commit", guardRoot], { encoding: "utf8" }
    );
    assert.equal(guardAdvisory.status, 0, "AC1: advisory guard deve ter exit 0 mesmo com sensor falhado");
    assert.match(guardAdvisory.stdout, /failing-commit/, "AC1: output deve mencionar o sensor");

    // AC3: 0 specs em andamento → advisory
    const guardZeroSpecs = spawnSync(
      process.execPath, [cli, "guard", "--event", "commit", guardRoot], { encoding: "utf8" }
    );
    assert.equal(guardZeroSpecs.status, 0, "AC3: 0 specs ativas → advisory exit 0");

    // Setup: add spec with Enforcement: blocking to roadmap and spec.md
    await mkdir(path.join(guardRoot, ".plan-build-qa/specs/spec-099-block-test/contracts"), { recursive: true });
    await writeFile(
      path.join(guardRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap\n\n## Specs\n\n| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |\n| --- | --- | --- | --- | --- | --- |\n| spec-099-block-test | em andamento | 1 | 2026-05-30 | - | - |\n`
    );
    await writeFile(
      path.join(guardRoot, ".plan-build-qa/specs/spec-099-block-test/spec.md"),
      "# Spec: spec-099-block-test\n\nEnforcement: blocking\n"
    );
    await writeFile(
      path.join(guardRoot, ".plan-build-qa/specs/spec-099-block-test/progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nNenhum.\n"
    );
    await writeFile(
      path.join(guardRoot, ".plan-build-qa/specs/spec-099-block-test/contracts/package-1.md"),
      "# Contract: Package 1\n"
    );

    // AC2: blocking + sensor falhado → exit 1
    const guardBlocking = spawnSync(
      process.execPath, [cli, "guard", "--event", "commit", guardRoot], { encoding: "utf8" }
    );
    assert.equal(guardBlocking.status, 1, "AC2: blocking guard com sensor falhado deve ter exit 1");

    // AC4: >1 spec em andamento → advisory
    await mkdir(path.join(guardRoot, ".plan-build-qa/specs/spec-098-block-test2/contracts"), { recursive: true });
    await writeFile(
      path.join(guardRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap\n\n## Specs\n\n| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |\n| --- | --- | --- | --- | --- | --- |\n| spec-099-block-test | em andamento | 1 | 2026-05-30 | - | - |\n| spec-098-block-test2 | em andamento | 1 | 2026-05-30 | - | - |\n`
    );
    await writeFile(path.join(guardRoot, ".plan-build-qa/specs/spec-098-block-test2/progress.md"), "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\nNenhum.\n");
    await writeFile(path.join(guardRoot, ".plan-build-qa/specs/spec-098-block-test2/contracts/package-1.md"), "# Contract: Package 1\n");
    const guardMultiSpec = spawnSync(
      process.execPath, [cli, "guard", "--event", "commit", guardRoot], { encoding: "utf8" }
    );
    assert.equal(guardMultiSpec.status, 0, "AC4: >1 spec ativa sem --path → advisory exit 0");

    // AC4b: >1 spec em andamento, --path casa com Arquivos Permitidos de exatamente uma
    // (spec-099-block-test, que tem Enforcement: blocking) → deve aplicar o Enforcement dela
    await writeFile(
      path.join(guardRoot, ".plan-build-qa/specs/spec-099-block-test/contracts/package-1.md"),
      "# Contract: Package 1\n\n## Arquivos Permitidos\n\n- src/blocked-file.js\n"
    );
    const guardMultiSpecPathMatch = spawnSync(
      process.execPath,
      [cli, "guard", "--event", "commit", guardRoot, "--path", "src/blocked-file.js"],
      { encoding: "utf8" }
    );
    assert.equal(guardMultiSpecPathMatch.status, 1, "AC4b: --path casa com 1 spec ativa blocking → exit 1");

    // AC4c: >1 spec em andamento, --path nao casa com nenhuma → advisory
    const guardMultiSpecNoMatch = spawnSync(
      process.execPath,
      [cli, "guard", "--event", "commit", guardRoot, "--path", "src/unrelated-file.js"],
      { encoding: "utf8" }
    );
    assert.equal(guardMultiSpecNoMatch.status, 0, "AC4c: --path nao casa com nenhuma spec ativa → advisory exit 0");

    // AC5: edit event with harness path → runs analyze
    const guardEdit = spawnSync(
      process.execPath,
      [cli, "guard", "--event", "edit", guardRoot, "--path", ".plan-build-qa/roadmap.md"],
      { encoding: "utf8" }
    );
    assert.equal(guardEdit.status, 0, "AC5: guard edit exit code");
    assert.match(guardEdit.stdout, /\[pbq\] Analyze/, "AC5: guard edit deve rodar analyze");

    // AC6: pbq hooks status runs without error
    const hooksStatus = spawnSync(
      process.execPath, [cli, "hooks", "status", guardRoot], { encoding: "utf8" }
    );
    assert.equal(hooksStatus.status, 0, "AC6: pbq hooks status deve rodar sem erro");
    assert.match(hooksStatus.stdout, /hooks status/, "AC6: output legivel");

    // AC7: pbq update gera .plan-build-qa/harness/hooks/pre-commit
    assert.ok(
      existsSync(path.join(guardRoot, ".plan-build-qa/harness/hooks/pre-commit")),
      "AC7: pre-commit hook deve existir apos init"
    );
    assert.ok(
      existsSync(path.join(guardRoot, ".plan-build-qa/harness/hooks/pre-commit.ps1")),
      "AC7: pre-commit.ps1 hook deve existir apos init"
    );
    const preCommitContent = await readFile(path.join(guardRoot, ".plan-build-qa/harness/hooks/pre-commit"), "utf8");
    assert.match(preCommitContent, /pbq guard --event commit/, "AC7: pre-commit deve chamar pbq guard");

    // AC8: pbq update mescla PostToolUse em settings.json preservando hooks existentes
    const existingHook = {
      hooks: {
        PostToolUse: [
          { matcher: "Bash", hooks: [{ type: "command", command: "echo existing-hook" }] }
        ]
      }
    };
    await mkdir(path.join(guardRoot, ".claude"), { recursive: true });
    await writeFile(
      path.join(guardRoot, ".claude/settings.json"),
      JSON.stringify(existingHook, null, 2) + "\n"
    );
    const updateHook = spawnSync(process.execPath, [cli, "update", guardRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(updateHook.status, 0, "AC8: pbq update deve rodar sem erro");
    const settingsAfter = JSON.parse(await readFile(path.join(guardRoot, ".claude/settings.json"), "utf8"));
    assert.ok(
      settingsAfter.hooks.PostToolUse.some((e) => e.hooks?.some((h) => h.command === "echo existing-hook")),
      "AC8: hook existente deve ser preservado"
    );
    assert.ok(
      settingsAfter.hooks.PostToolUse.some((e) => e.hooks?.some((h) => h.command === "pbq guard --event edit")),
      "AC8: novo hook pbq guard deve ser adicionado"
    );
    // Run update again — idempotent (no duplicate hook)
    const updateHook2 = spawnSync(process.execPath, [cli, "update", guardRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(updateHook2.status, 0, "AC8: segundo update deve rodar sem erro");
    const settingsAfter2 = JSON.parse(await readFile(path.join(guardRoot, ".claude/settings.json"), "utf8"));
    const guardHooks = settingsAfter2.hooks.PostToolUse.filter((e) =>
      e.hooks?.some((h) => h.command === "pbq guard --event edit")
    );
    assert.equal(guardHooks.length, 1, "AC8: hook nao deve ser duplicado em update idempotente");
  } finally {
    await rm(guardRoot, { recursive: true, force: true });
  }

  // spec-019 package-1: migração v1→v2 via pbq update (AC5)
  const migrateRoot = await mkdtemp(path.join(tmpdir(), "pbq-migrate-v1-"));
  try {
    const initMigrate = spawnSync(process.execPath, [cli, "init", migrateRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initMigrate.status, 0, initMigrate.stderr || initMigrate.stdout);
    // overwrite com sensors.json v1 (sem campo on)
    await writeFile(
      path.join(migrateRoot, ".plan-build-qa/sensors.json"),
      JSON.stringify({
        version: 1,
        sensors: [
          { name: "build-core", tier: "medium", command: "echo build", enabled: true },
          { name: "lint-fast", tier: "fast", command: "echo lint", enabled: true }
        ]
      }, null, 2)
    );
    const updateMigrate = spawnSync(process.execPath, [cli, "update", migrateRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(updateMigrate.status, 0, updateMigrate.stderr || updateMigrate.stdout);
    const migrated = JSON.parse(await readFile(path.join(migrateRoot, ".plan-build-qa/sensors.json"), "utf8"));
    assert.equal(migrated.version, 2, "sensors.json deve ter version 2 apos pbq update");
    const buildCore = migrated.sensors.find((s) => s.name === "build-core");
    assert.deepEqual(buildCore.on, ["close"], "sensor medium deve ter on:[close] apos migracao");
    const lintFast = migrated.sensors.find((s) => s.name === "lint-fast");
    assert.deepEqual(lintFast.on, ["commit", "close"], "sensor fast deve ter on:[commit,close] apos migracao");
  } finally {
    await rm(migrateRoot, { recursive: true, force: true });
  }

  const migratePhaseStringRoot = await mkdtemp(path.join(tmpdir(), "pbq-migrate-phase-string-"));
  try {
    const initPhaseString = spawnSync(process.execPath, [cli, "init", migratePhaseStringRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initPhaseString.status, 0, initPhaseString.stderr || initPhaseString.stdout);
    await writeFile(
      path.join(migratePhaseStringRoot, ".plan-build-qa/sensors.json"),
      JSON.stringify(
        {
          version: 1,
          sensors: [
            { name: "preflight-docs", tier: "medium", phase: "before,after", command: "echo docs", enabled: true }
          ]
        },
        null,
        2
      )
    );
    const updatePhaseString = spawnSync(process.execPath, [cli, "update", migratePhaseStringRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(updatePhaseString.status, 0, updatePhaseString.stderr || updatePhaseString.stdout);
    const migratedPhaseString = JSON.parse(await readFile(path.join(migratePhaseStringRoot, ".plan-build-qa/sensors.json"), "utf8"));
    const sensor = migratedPhaseString.sensors.find((s) => s.name === "preflight-docs");
    assert.deepEqual(sensor.phase, ["before", "after"], "phase string deve normalizar para array");
    assert.deepEqual(sensor.on, ["edit", "close"], "phase string deve gerar on coerente");
  } finally {
    await rm(migratePhaseStringRoot, { recursive: true, force: true });
  }

  // spec-025 package-1: sensor scope local/global foundation
  const scopeRoot = await mkdtemp(path.join(tmpdir(), "pbq-sensor-scope-"));
  try {
    const initScope = spawnSync(process.execPath, [cli, "init", scopeRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initScope.status, 0, initScope.stderr || initScope.stdout);

    await writeFile(
      path.join(scopeRoot, ".plan-build-qa/sensors.json"),
      JSON.stringify(
        {
          version: 2,
          sensors: [
            { name: "legacy-global", tier: "fast", command: "echo legacy", enabled: true, on: ["close"] },
            { name: "explicit-global", scope: "global", tier: "medium", command: "echo explicit", enabled: true, on: ["close"] }
          ]
        },
        null,
        2
      )
    );
    await mkdir(path.join(scopeRoot, ".plan-build-qa/specs/spec-025-scope/contracts"), { recursive: true });
    await writeFile(
      path.join(scopeRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-025-scope | em andamento | 1 | 2026-06-28 | teste | implementar |
`
    );
    await writeFile(
      path.join(scopeRoot, ".plan-build-qa/specs/spec-025-scope/spec.md"),
      `# Spec: spec-025-scope

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Scope | planejado | legacy-global, explicit-global, local-check |
`
    );
    await writeFile(
      path.join(scopeRoot, ".plan-build-qa/specs/spec-025-scope/progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\n_(nenhum)_\n"
    );
    await writeFile(
      path.join(scopeRoot, ".plan-build-qa/specs/spec-025-scope/contracts/package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando | Motivo |
| --- | --- | --- | --- | --- |
| legacy-global | global | fast |  | referencia global sem scope no registry |
| explicit-global | global | medium | echo explicit | referencia global explicita |
| local-check | local | fast | echo local | sensor local inline |
| local-sem-comando | local | fast |  | invalido como local executavel |

## Rollback

Reverter fixture.
`
    );

    const dashboardScope = spawnSync(process.execPath, [cli, "dashboard", scopeRoot, "--json"], { encoding: "utf8" });
    assert.equal(dashboardScope.status, 0, dashboardScope.stderr || dashboardScope.stdout);
    const scopeData = JSON.parse(dashboardScope.stdout);
    const legacyGlobal = scopeData.sensors.find((sensor) => sensor.name === "legacy-global");
    const explicitGlobal = scopeData.sensors.find((sensor) => sensor.name === "explicit-global");
    assert.equal(legacyGlobal.scope, "global", "AC1: sensor sem scope deve normalizar para global em memoria");
    assert.equal(explicitGlobal.scope, "global", "AC2: sensor com scope global deve continuar aceito");

    const packageOne = scopeData.specs.find((spec) => spec.name === "spec-025-scope").packages.find((pkg) => pkg.number === 1);
    const legacyRequired = packageOne.requiredSensors.find((sensor) => sensor.name === "legacy-global");
    const localRequired = packageOne.requiredSensors.find((sensor) => sensor.name === "local-check");
    const legacyLocal = packageOne.requiredSensors.find((sensor) => sensor.name === "local-sem-comando");
    assert.equal(legacyRequired.scope, "global", "AC4: contrato legado/global deve continuar como referencia global");
    assert.equal(legacyRequired.registered, true, "AC4: referencia global registrada deve ser reconhecida");
    assert.equal(localRequired.scope, "local", "AC3: sensor local deve preservar scope");
    assert.equal(localRequired.local, true, "AC3: sensor local com comando deve ser classificado como local executavel futuramente");
    assert.equal(localRequired.command, "echo local", "AC3: comando local deve ser parseado");
    assert.equal(localRequired.tier, "fast", "AC3: tier local deve ser parseado");
    assert.equal(legacyLocal.scope, "local", "AC5: linha local sem comando preserva escopo declarado");
    assert.equal(legacyLocal.local, false, "AC5: linha local sem comando nao deve virar local valido");
  } finally {
    await rm(scopeRoot, { recursive: true, force: true });
  }

  // spec-025 package-2: package close executes contract-required global and local sensors
  const packageScopeRoot = await mkdtemp(path.join(tmpdir(), "pbq-package-scope-"));
  try {
    const initPackageScope = spawnSync(process.execPath, [cli, "init", packageScopeRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initPackageScope.status, 0, initPackageScope.stderr || initPackageScope.stdout);

    const packageScopeSensorsPath = path.join(packageScopeRoot, ".plan-build-qa/sensors.json");
    await writeFile(
      packageScopeSensorsPath,
      JSON.stringify(
        {
          version: 2,
          sensors: [
            { name: "selected-global", tier: "fast", command: "node -e \"console.log('selected-ok')\"", enabled: true, on: ["close"] },
            { name: "required-commit", tier: "slow", command: "node -e \"console.log('required-ok')\"", enabled: true, on: ["commit"] }
          ]
        },
        null,
        2
      )
    );
    const packageScopeSensorsBefore = await readFile(packageScopeSensorsPath, "utf8");
    await mkdir(path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/contracts"), { recursive: true });

    await writeFile(
      path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/contracts/package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| selected-global | global | fast |  |
| required-commit | global | slow |  |
| local-ok | local | fast | node -e "console.log('local-ok')" |
`
    );
    const closeScopeOk = spawnSync(
      process.execPath,
      [cli, "package", "close", packageScopeRoot, "--spec", "spec-025-package-scope", "--package", "1", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    assert.equal(closeScopeOk.status, 0, closeScopeOk.stderr || closeScopeOk.stdout);
    const evalScopeOk = await readFile(path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/evaluations/package-1.md"), "utf8");
    assert.match(evalScopeOk, /Score: 1/, "AC2: sensor local ok deve permitir Score 1");
    assert.match(evalScopeOk, /required-commit[\s\S]*passou/, "AC1: sensor global obrigatorio fora do filtro deve executar");
    assert.match(evalScopeOk, /local-ok[\s\S]*passou[\s\S]*local-ok/, "AC2: sensor local inline deve executar e registrar evidencia");
    assert.equal((evalScopeOk.match(/selected-global/g) || []).length, 1, "AC6: sensor selecionado e obrigatorio deve aparecer uma vez");
    assert.equal(await readFile(packageScopeSensorsPath, "utf8"), packageScopeSensorsBefore, "AC8: sensor local nao deve persistir em sensors.json");

    await writeFile(
      path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/contracts/package-2.md"),
      `# Contract: Package 2

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| local-fail | local | fast | node -e "process.exit(1)" |
`
    );
    const closeLocalFail = spawnSync(
      process.execPath,
      [cli, "package", "close", packageScopeRoot, "--spec", "spec-025-package-scope", "--package", "2", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    assert.equal(closeLocalFail.status, 1, "AC3: sensor local falho deve retornar exit 1");
    const evalLocalFail = await readFile(path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/evaluations/package-2.md"), "utf8");
    assert.match(evalLocalFail, /Score: 0/, "AC3: sensor local falho deve gerar Score 0");
    assert.match(evalLocalFail, /local-fail[\s\S]*falhou/, "AC3: sensor local falho deve aparecer como falhou");

    await writeFile(
      path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/contracts/package-3.md"),
      `# Contract: Package 3

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| local-sem-comando | local | fast |  |
`
    );
    const closeLocalPending = spawnSync(
      process.execPath,
      [cli, "package", "close", packageScopeRoot, "--spec", "spec-025-package-scope", "--package", "3", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    assert.equal(closeLocalPending.status, 1, "AC4: sensor local sem comando deve retornar exit 1");
    const evalLocalPending = await readFile(path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/evaluations/package-3.md"), "utf8");
    assert.match(evalLocalPending, /Score: 0/, "AC4: sensor local sem comando deve gerar Score 0");
    assert.match(evalLocalPending, /local-sem-comando[\s\S]*pendente/, "AC4: sensor local sem comando deve aparecer como pendente");

    await writeFile(
      path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/contracts/package-4.md"),
      `# Contract: Package 4

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| missing-global | global | fast |  |
`
    );
    const closeMissingGlobal = spawnSync(
      process.execPath,
      [cli, "package", "close", packageScopeRoot, "--spec", "spec-025-package-scope", "--package", "4", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    assert.equal(closeMissingGlobal.status, 1, "AC5: sensor global ausente deve retornar exit 1");
    const evalMissingGlobal = await readFile(path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/evaluations/package-4.md"), "utf8");
    assert.match(evalMissingGlobal, /Score: 0/, "AC5: sensor global ausente deve gerar Score 0");
    assert.match(evalMissingGlobal, /missing-global[\s\S]*pendente/, "AC5: sensor global ausente deve aparecer como pendente");

    await writeFile(
      path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/contracts/package-5.md"),
      `# Contract: Package 5

## Objetivo

Sem secao de sensores obrigatorios.
`
    );
    const closeNoRequired = spawnSync(
      process.execPath,
      [cli, "package", "close", packageScopeRoot, "--spec", "spec-025-package-scope", "--package", "5", "--tiers", "fast"],
      { encoding: "utf8" }
    );
    assert.equal(closeNoRequired.status, 0, closeNoRequired.stderr || closeNoRequired.stdout);
    const evalNoRequired = await readFile(path.join(packageScopeRoot, ".plan-build-qa/specs/spec-025-package-scope/evaluations/package-5.md"), "utf8");
    assert.match(evalNoRequired, /selected-global/, "AC7: sem secao obrigatoria deve rodar selecionados por tier/evento");
    assert.doesNotMatch(evalNoRequired, /required-commit/, "AC7: sem secao obrigatoria nao deve incluir sensor fora do filtro");
  } finally {
    await rm(packageScopeRoot, { recursive: true, force: true });
  }

  // spec-025 package-3: sensor add/list --scope and analyze local/global validation
  const sensorCliScopeRoot = await mkdtemp(path.join(tmpdir(), "pbq-sensor-cli-scope-"));
  try {
    const initSensorCliScope = spawnSync(process.execPath, [cli, "init", sensorCliScopeRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initSensorCliScope.status, 0, initSensorCliScope.stderr || initSensorCliScope.stdout);
    const sensorCliScopePath = path.join(sensorCliScopeRoot, ".plan-build-qa/sensors.json");

    const addGlobalScope = spawnSync(
      process.execPath,
      [cli, "sensor", "add", sensorCliScopeRoot, "--name", "scoped-global", "--scope", "global", "--tier", "fast", "--command", "node -e \"console.log('scope')\""],
      { encoding: "utf8" }
    );
    assert.equal(addGlobalScope.status, 0, addGlobalScope.stderr || addGlobalScope.stdout);
    let sensorCliScopeData = JSON.parse(await readFile(sensorCliScopePath, "utf8"));
    assert.equal(
      sensorCliScopeData.sensors.find((sensor) => sensor.name === "scoped-global").scope,
      "global",
      "AC1: sensor add --scope global deve persistir scope global"
    );

    const addDefaultScope = spawnSync(
      process.execPath,
      [cli, "sensor", "add", sensorCliScopeRoot, "--name", "default-global", "--tier", "fast", "--command", "node -e \"console.log('default')\""],
      { encoding: "utf8" }
    );
    assert.equal(addDefaultScope.status, 0, addDefaultScope.stderr || addDefaultScope.stdout);
    sensorCliScopeData = JSON.parse(await readFile(sensorCliScopePath, "utf8"));
    assert.equal(
      sensorCliScopeData.sensors.find((sensor) => sensor.name === "default-global").scope,
      "global",
      "AC2: sensor add sem --scope deve persistir como global"
    );

    const beforeLocalReject = await readFile(sensorCliScopePath, "utf8");
    const addLocalScope = spawnSync(
      process.execPath,
      [cli, "sensor", "add", sensorCliScopeRoot, "--name", "local-registry", "--scope", "local", "--tier", "fast", "--command", "echo local"],
      { encoding: "utf8" }
    );
    assert.notEqual(addLocalScope.status, 0, "AC3: sensor add --scope local deve falhar");
    assert.match(addLocalScope.stderr + addLocalScope.stdout, /Sensores locais devem ser declarados no contrato/, "AC3: rejeicao local deve orientar contrato");
    assert.equal(await readFile(sensorCliScopePath, "utf8"), beforeLocalReject, "AC3: rejeicao local nao deve alterar sensors.json");

    const addPackageScope = spawnSync(
      process.execPath,
      [cli, "sensor", "add", sensorCliScopeRoot, "--name", "package-registry", "--scope", "package", "--tier", "fast", "--command", "echo package"],
      { encoding: "utf8" }
    );
    assert.notEqual(addPackageScope.status, 0, "AC3: sensor add --scope package deve falhar");
    assert.match(addPackageScope.stderr + addPackageScope.stdout, /Sensores locais devem ser declarados no contrato/, "AC3: rejeicao package deve orientar contrato");
    assert.equal(await readFile(sensorCliScopePath, "utf8"), beforeLocalReject, "AC3: rejeicao package nao deve alterar sensors.json");

    const listScope = spawnSync(process.execPath, [cli, "sensor", "list", sensorCliScopeRoot], { encoding: "utf8" });
    assert.equal(listScope.status, 0, listScope.stderr || listScope.stdout);
    assert.match(listScope.stdout, /enabled\tglobal\tscoped-global/, "AC4: sensor list deve mostrar scope global");
    assert.match(listScope.stdout, /enabled\tglobal\tdefault-global/, "AC4: sensor list deve mostrar default global");
  } finally {
    await rm(sensorCliScopeRoot, { recursive: true, force: true });
  }

  const analyzeLocalOkRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-local-ok-"));
  try {
    const initAnalyzeLocalOk = spawnSync(process.execPath, [cli, "init", analyzeLocalOkRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initAnalyzeLocalOk.status, 0, initAnalyzeLocalOk.stderr || initAnalyzeLocalOk.stdout);
    await mkdir(path.join(analyzeLocalOkRoot, ".plan-build-qa/specs/spec-025-local-ok/contracts"), { recursive: true });
    await writeFile(
      path.join(analyzeLocalOkRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-025-local-ok | em andamento | 1 | 2026-06-28 | teste | validar |
`
    );
    await writeFile(
      path.join(analyzeLocalOkRoot, ".plan-build-qa/specs/spec-025-local-ok/spec.md"),
      `# Spec: spec-025-local-ok

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Local ok | planejado | local-ok |
`
    );
    await writeFile(
      path.join(analyzeLocalOkRoot, ".plan-build-qa/specs/spec-025-local-ok/progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\n_(nenhum)_\n"
    );
    await writeFile(
      path.join(analyzeLocalOkRoot, ".plan-build-qa/specs/spec-025-local-ok/contracts/package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| local-ok | local | fast | node -e "console.log('ok')" |
`
    );
    const analyzeLocalOk = spawnSync(process.execPath, [cli, "analyze", analyzeLocalOkRoot], { encoding: "utf8" });
    assert.equal(analyzeLocalOk.status, 0, analyzeLocalOk.stderr || analyzeLocalOk.stdout);
    assert.doesNotMatch(analyzeLocalOk.stdout + analyzeLocalOk.stderr, /local-ok" nao cadastrado em sensors\.json/, "AC5: local com comando nao deve exigir registry global");
  } finally {
    await rm(analyzeLocalOkRoot, { recursive: true, force: true });
  }

  const analyzeLocalMissingRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-local-missing-"));
  try {
    const initAnalyzeLocalMissing = spawnSync(process.execPath, [cli, "init", analyzeLocalMissingRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initAnalyzeLocalMissing.status, 0, initAnalyzeLocalMissing.stderr || initAnalyzeLocalMissing.stdout);
    await mkdir(path.join(analyzeLocalMissingRoot, ".plan-build-qa/specs/spec-025-local-missing/contracts"), { recursive: true });
    await writeFile(
      path.join(analyzeLocalMissingRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-025-local-missing | em andamento | 1 | 2026-06-28 | teste | validar |
`
    );
    await writeFile(
      path.join(analyzeLocalMissingRoot, ".plan-build-qa/specs/spec-025-local-missing/spec.md"),
      `# Spec: spec-025-local-missing

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Local missing | planejado | local-missing-command |
`
    );
    await writeFile(
      path.join(analyzeLocalMissingRoot, ".plan-build-qa/specs/spec-025-local-missing/progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\n_(nenhum)_\n"
    );
    await writeFile(
      path.join(analyzeLocalMissingRoot, ".plan-build-qa/specs/spec-025-local-missing/contracts/package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| local-missing-command | local | fast |  |
`
    );
    const analyzeLocalMissing = spawnSync(process.execPath, [cli, "analyze", analyzeLocalMissingRoot], { encoding: "utf8" });
    assert.notEqual(analyzeLocalMissing.status, 0, "AC6: local sem comando deve falhar no analyze");
    assert.match(
      analyzeLocalMissing.stdout + analyzeLocalMissing.stderr,
      /sensor local obrigatorio "local-missing-command" sem comando no contrato/,
      "AC6: local sem comando deve ter diagnostico proprio"
    );
  } finally {
    await rm(analyzeLocalMissingRoot, { recursive: true, force: true });
  }

  const analyzeGlobalMissingRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-global-missing-"));
  try {
    const initAnalyzeGlobalMissing = spawnSync(process.execPath, [cli, "init", analyzeGlobalMissingRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initAnalyzeGlobalMissing.status, 0, initAnalyzeGlobalMissing.stderr || initAnalyzeGlobalMissing.stdout);
    await mkdir(path.join(analyzeGlobalMissingRoot, ".plan-build-qa/specs/spec-025-global-missing/contracts"), { recursive: true });
    await writeFile(
      path.join(analyzeGlobalMissingRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-025-global-missing | em andamento | 1 | 2026-06-28 | teste | validar |
`
    );
    await writeFile(
      path.join(analyzeGlobalMissingRoot, ".plan-build-qa/specs/spec-025-global-missing/spec.md"),
      `# Spec: spec-025-global-missing

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Global missing | planejado | missing-global |
`
    );
    await writeFile(
      path.join(analyzeGlobalMissingRoot, ".plan-build-qa/specs/spec-025-global-missing/progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\n_(nenhum)_\n"
    );
    await writeFile(
      path.join(analyzeGlobalMissingRoot, ".plan-build-qa/specs/spec-025-global-missing/contracts/package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| missing-global | global | fast |  |
`
    );
    const analyzeGlobalMissing = spawnSync(process.execPath, [cli, "analyze", analyzeGlobalMissingRoot], { encoding: "utf8" });
    assert.notEqual(analyzeGlobalMissing.status, 0, "AC7: global ausente deve continuar falhando");
    assert.match(
      analyzeGlobalMissing.stdout + analyzeGlobalMissing.stderr,
      /sensor obrigatorio "missing-global" nao cadastrado em sensors\.json/,
      "AC7: global ausente deve manter diagnostico existente"
    );
  } finally {
    await rm(analyzeGlobalMissingRoot, { recursive: true, force: true });
  }

  const analyzeLocalFailedRoot = await mkdtemp(path.join(tmpdir(), "pbq-analyze-local-failed-"));
  try {
    const initAnalyzeLocalFailed = spawnSync(process.execPath, [cli, "init", analyzeLocalFailedRoot, "--agents", "claude,codex"], { encoding: "utf8" });
    assert.equal(initAnalyzeLocalFailed.status, 0, initAnalyzeLocalFailed.stderr || initAnalyzeLocalFailed.stdout);
    await mkdir(path.join(analyzeLocalFailedRoot, ".plan-build-qa/specs/spec-025-local-failed/contracts"), { recursive: true });
    await mkdir(path.join(analyzeLocalFailedRoot, ".plan-build-qa/specs/spec-025-local-failed/evaluations"), { recursive: true });
    await writeFile(
      path.join(analyzeLocalFailedRoot, ".plan-build-qa/roadmap.md"),
      `# Roadmap

| Spec | Status | Package Atual | Ultima Atualizacao | Evidencia | Proxima Acao |
| --- | --- | --- | --- | --- | --- |
| spec-025-local-failed | em andamento | 1 | 2026-06-28 | teste | validar |
`
    );
    await writeFile(
      path.join(analyzeLocalFailedRoot, ".plan-build-qa/specs/spec-025-local-failed/spec.md"),
      `# Spec: spec-025-local-failed

## Packages

| Package | Objetivo | Estado | Sensores |
| --- | --- | --- | --- |
| 1 | Local failed | planejado | local-fail |
`
    );
    await writeFile(
      path.join(analyzeLocalFailedRoot, ".plan-build-qa/specs/spec-025-local-failed/progress.md"),
      "# Progress\n\n## Package Atual\n\nPackage 1\n\n## Packages Concluidos\n\n- Package 1\n"
    );
    await writeFile(
      path.join(analyzeLocalFailedRoot, ".plan-build-qa/specs/spec-025-local-failed/contracts/package-1.md"),
      `# Contract: Package 1

## Sensores Obrigatorios

| Sensor | Scope | Tier | Comando |
| --- | --- | --- | --- |
| local-fail | local | fast | node -e "process.exit(1)" |
`
    );
    await writeFile(
      path.join(analyzeLocalFailedRoot, ".plan-build-qa/specs/spec-025-local-failed/evaluations/package-1.md"),
      `# Evaluation: Package 1

Score: 1

| Sensor | Tier | Obrigatorio | Status | Exit Code | Evidencia |
| --- | --- | --- | --- | --- | --- |
| local-fail | fast | sim | falhou | 1 | falhou |
`
    );
    const analyzeLocalFailed = spawnSync(process.execPath, [cli, "analyze", analyzeLocalFailedRoot], { encoding: "utf8" });
    assert.notEqual(analyzeLocalFailed.status, 0, "AC8: evaluation local falha deve violar enforcement");
    assert.match(
      analyzeLocalFailed.stdout + analyzeLocalFailed.stderr,
      /sensor obrigat.rio "local-fail" n.o passou na evaluation/,
      "AC8: enforcement por nome deve continuar para sensor local"
    );
  } finally {
    await rm(analyzeLocalFailedRoot, { recursive: true, force: true });
  }
} finally {
  await rm(root, { recursive: true, force: true });
}

async function waitFor(task, timeoutMs) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      await task();
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  await task();
}

async function onceExit(child) {
  if (child.exitCode !== null) return;
  await new Promise((resolve) => child.once("exit", resolve));
}
