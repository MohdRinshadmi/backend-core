/**
 * Checks 16-capstone/COVERAGE.md against the topic folders that really exist on disk.
 *
 * - Finds every module (NN-name/) and topic (NN-name/NN-topic/ with a README.md) by itself. No counts are hard-coded.
 * - Every topic must have exactly one row; every row must point at a real topic, with the name used in its module README.
 * - Milestone references (01:M5) must name a project from the Projects table; once a project folder exists, the
 *   milestone heading and the acceptance files named in the evidence must exist too.
 * - Intermediate projects must use >= 6 modules, advanced projects >= 10; ★ topics need >= 2 projects on >= 2 stacks.
 *
 * Run: npx tsx 16-capstone/tools/check-coverage.ts [--strict]
 *   --strict  every project folder, milestone and test file must exist (use once all projects are written)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const capstoneDir = path.resolve(here, "..");
const repoRoot = path.resolve(capstoneDir, "..");
const capstoneName = path.basename(capstoneDir);
const coverageFile = path.join(capstoneDir, "COVERAGE.md");
const strict = process.argv.includes("--strict");

const NUMBERED = /^\d{2}-[a-z0-9-]+$/;
const MIN_MODULES: Record<string, number> = { Intermediate: 6, Advanced: 10 };
const MILESTONES_MIN = 6;
const MILESTONES_MAX = 10;
const STAR_MIN_PROJECTS = 2;
const STAR_MIN_STACKS = 2;
const MIN_EVIDENCE_CHARS = 40;
const PROJECT_FILES = ["README.md", "openapi.yaml", "milestones.md", "hints.md", "rubric.md", "interview.md", "acceptance/README.md"];

const errors: string[] = [];
const pending: string[] = [];
const err = (line: number | null, msg: string) => errors.push(line ? `COVERAGE.md:${line}: ${msg}` : msg);

// ---------- discover topics on disk ----------

interface Topic { module: string; key: string; name: string | undefined }

function listNumberedDirs(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && NUMBERED.test(d.name))
    .map((d) => d.name)
    .sort();
}

function namesFromModuleReadme(moduleDir: string): Map<string, string> {
  const names = new Map<string, string>();
  const readme = path.join(moduleDir, "README.md");
  if (!fs.existsSync(readme)) return names;
  const text = fs.readFileSync(readme, "utf8");
  for (const m of text.matchAll(/^\|\s*\d{2}\s*\|\s*\[([^\]]+)\]\(([^)]+?)\/?\)/gm)) names.set(m[2]!, m[1]!);
  return names;
}

const modules = listNumberedDirs(repoRoot).filter((m) => m !== capstoneName);
const topics = new Map<string, Topic>();
for (const module of modules) {
  const moduleDir = path.join(repoRoot, module);
  const names = namesFromModuleReadme(moduleDir);
  for (const dir of listNumberedDirs(moduleDir)) {
    if (!fs.existsSync(path.join(moduleDir, dir, "README.md"))) continue;
    topics.set(`${module}/${dir}`, { module, key: `${module}/${dir}`, name: names.get(dir) });
  }
}

// ---------- parse COVERAGE.md ----------

function splitRow(line: string): string[] | null {
  const t = line.trim();
  if (!t.startsWith("|") || !t.endsWith("|")) return null;
  const cells: string[] = [];
  let cur = "";
  let inCode = false;
  for (let i = 1; i < t.length - 1; i++) {
    const c = t[i]!;
    if (c === "\\" && t[i + 1] === "|") { cur += "|"; i++; continue; }
    if (c === "`") inCode = !inCode;
    if (c === "|" && !inCode) { cells.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

const isSeparator = (cells: string[]) => cells.every((c) => /^:?-{3,}:?$/.test(c));
const refsIn = (cell: string) => [...cell.matchAll(/\b(\d{2}):M(\d+)\b/g)].map((m) => ({ project: m[1]!, milestone: Number(m[2]) }));
const numbersIn = (cell: string) => [...cell.matchAll(/\b(\d{2})\b/g)].map((m) => m[1]!);
const testFilesIn = (cell: string) => [...cell.matchAll(/`([\w.-]+\.test\.ts)`/g)].map((m) => m[1]!);

interface Project { num: string; name: string; stack: string; level: string; folder: string; line: number }
interface Ref { project: string; milestone: number }
interface Row { line: number; cells: string[]; refs: Ref[] }
interface TopicRow extends Row { key: string; name: string; star: boolean }

if (!fs.existsSync(coverageFile)) {
  console.error(`Missing ${path.relative(repoRoot, coverageFile)}`);
  process.exit(1);
}
const lines = fs.readFileSync(coverageFile, "utf8").split(/\r?\n/);
const projects = new Map<string, Project>();
const stackRows: Row[] = [];
const topicRows: TopicRow[] = [];
let section = "";
let inFence = false;

lines.forEach((raw, i) => {
  const line = i + 1;
  if (/^\s*```/.test(raw)) { inFence = !inFence; return; }
  if (inFence) return;
  const heading = raw.match(/^##\s+(.*)$/);
  if (heading) { section = heading[1]!.trim(); return; }
  const cells = splitRow(raw);
  if (!cells || isSeparator(cells)) return;

  if (section === "Projects") {
    if (!/^\d{2}$/.test(cells[0] ?? "")) return; // header row
    if (cells.length !== 5) return err(line, `project row needs 5 cells, found ${cells.length}`);
    const [num, name, stack, level, folderCell] = cells as [string, string, string, string, string];
    const folder = folderCell.replace(/`/g, "");
    if (projects.has(num)) err(line, `project ${num} listed twice`);
    if (!(level in MIN_MODULES)) err(line, `level must be one of ${Object.keys(MIN_MODULES).join(", ")}, found "${level}"`);
    if (!NUMBERED.test(folder) || !folder.startsWith(`${num}-`)) err(line, `folder "${folder}" must look like ${num}-name-stack`);
    projects.set(num, { num, name, stack, level, folder, line });
    return;
  }

  if (section === "Stack coverage") {
    if (cells[0] === "Framework") return;
    if (cells.length !== 5) return err(line, `stack row needs 5 cells, found ${cells.length}`);
    stackRows.push({ line, cells, refs: refsIn(cells[3]!) });
    return;
  }

  const link = (cells[1] ?? "").match(/\]\(\.\.\/(\d{2}-[a-z0-9-]+\/\d{2}-[a-z0-9-]+)\/?\)/);
  if (!link) {
    if (cells[0] !== "Topic" && /^Module /.test(section)) err(line, "row in a module table has no topic link like (../NN-module/NN-topic/)");
    return;
  }
  if (cells.length !== 5) return err(line, `topic row needs 5 cells, found ${cells.length}`);
  const star = cells[0]!.includes("★");
  topicRows.push({ line, cells, refs: refsIn(cells[3]!), key: link[1]!, name: cells[0]!.replace("★", "").trim(), star });
});

// ---------- project folders on disk ----------

interface ProjectState { exists: boolean; milestones: Set<number>; tests: Set<string> }
const state = new Map<string, ProjectState>();
for (const p of projects.values()) {
  const dir = path.join(capstoneDir, p.folder);
  const exists = fs.existsSync(dir);
  const milestones = new Set<number>();
  const tests = new Set<string>();
  if (exists) {
    for (const f of PROJECT_FILES) if (!fs.existsSync(path.join(dir, f))) err(null, `${p.folder}: missing required file ${f}`);
    const ms = path.join(dir, "milestones.md");
    if (fs.existsSync(ms)) {
      for (const m of fs.readFileSync(ms, "utf8").matchAll(/^##\s+M(\d+)\b/gm)) milestones.add(Number(m[1]));
      if (milestones.size < MILESTONES_MIN || milestones.size > MILESTONES_MAX) {
        err(null, `${p.folder}/milestones.md: has ${milestones.size} milestones (## M1 …), needs ${MILESTONES_MIN}–${MILESTONES_MAX}`);
      }
    }
    const acc = path.join(dir, "acceptance");
    if (fs.existsSync(acc)) for (const f of fs.readdirSync(acc)) if (f.endsWith(".test.ts")) tests.add(f);
  } else if (strict) {
    err(p.line, `project folder ${p.folder} does not exist (--strict)`);
  }
  state.set(p.num, { exists, milestones, tests });
}

function checkRefs(row: Row, label: string, projectsCell?: string) {
  if (row.refs.length === 0) return err(row.line, `${label}: no milestone reference like 01:M3`);
  for (const r of row.refs) {
    const p = projects.get(r.project);
    if (!p) { err(row.line, `${label}: ${r.project}:M${r.milestone} names a project that is not in the Projects table`); continue; }
    if (r.milestone < 1 || r.milestone > MILESTONES_MAX) err(row.line, `${label}: milestone M${r.milestone} out of range 1–${MILESTONES_MAX}`);
    const s = state.get(r.project)!;
    if (s.exists) {
      if (!s.milestones.has(r.milestone)) err(row.line, `${label}: ${p.folder}/milestones.md has no "## M${r.milestone}" heading`);
    } else {
      pending.push(`${label}: ${r.project}:M${r.milestone} (project not written yet)`);
    }
  }
  if (projectsCell !== undefined) {
    const listed = new Set(numbersIn(projectsCell));
    const referenced = new Set(row.refs.map((r) => r.project));
    const same = listed.size === referenced.size && [...listed].every((n) => referenced.has(n));
    if (!same) err(row.line, `${label}: Projects cell (${[...listed].join(", ")}) does not match milestone references (${[...referenced].join(", ")})`);
  }
  const evidence = row.cells[4] ?? "";
  if (evidence.length < MIN_EVIDENCE_CHARS) err(row.line, `${label}: evidence is too thin (${evidence.length} chars, need ${MIN_EVIDENCE_CHARS}+)`);
  const rowProjects = [...new Set(row.refs.map((r) => r.project))].filter((n) => projects.has(n));
  for (const file of testFilesIn(evidence)) {
    const written = rowProjects.filter((n) => state.get(n)!.exists);
    if (written.some((n) => state.get(n)!.tests.has(file))) continue;
    if (written.length === rowProjects.length) {
      err(row.line, `${label}: acceptance file ${file} not found in ${rowProjects.map((n) => projects.get(n)!.folder + "/acceptance/").join(" or ")}`);
    } else {
      pending.push(`${label}: ${file} (project not written yet)`);
    }
  }
}

// ---------- checks ----------

if (projects.size === 0) err(null, 'no projects found under "## Projects"');
const stacks = new Set([...projects.values()].map((p) => p.stack));

const seen = new Map<string, number>();
for (const row of topicRows) {
  const label = row.key;
  const topic = topics.get(row.key);
  if (!topic) {
    err(row.line, `${label}: no such topic folder (invalid path)`);
  } else if (topic.name && topic.name !== row.name) {
    err(row.line, `${label}: topic name "${row.name}" differs from its module README ("${topic.name}")`);
  }
  if (seen.has(row.key)) err(row.line, `${label}: mapped twice (first on line ${seen.get(row.key)})`);
  seen.set(row.key, row.line);
  checkRefs(row, label, row.cells[2]);
  if (row.star) {
    const ps = new Set(row.refs.map((r) => r.project).filter((n) => projects.has(n)));
    const ss = new Set([...ps].map((n) => projects.get(n)!.stack));
    if (ps.size < STAR_MIN_PROJECTS || ss.size < STAR_MIN_STACKS) {
      err(row.line, `${label}: ★ topic needs ${STAR_MIN_PROJECTS}+ projects on ${STAR_MIN_STACKS}+ stacks, has ${ps.size} on ${ss.size}`);
    }
  }
}

const missing = [...topics.keys()].filter((k) => !seen.has(k));
for (const k of missing) err(null, `missing topic: ${k} (${topics.get(k)!.name ?? "name not found in module README"})`);

for (const row of stackRows) {
  const stack = row.cells[0]!;
  const label = `stack ${stack} / ${row.cells[1]}`;
  if (!stacks.has(stack)) err(row.line, `${label}: "${stack}" is not a stack in the Projects table`);
  checkRefs(row, label, row.cells[2]);
  for (const r of row.refs) {
    const p = projects.get(r.project);
    if (p && p.stack !== stack) err(row.line, `${label}: project ${r.project} uses ${p.stack}, not ${stack}`);
  }
}
for (const s of stacks) if (!stackRows.some((r) => r.cells[0] === s)) err(null, `Stack coverage has no row for ${s}`);

const modulesByProject = new Map<string, Set<string>>();
for (const row of topicRows) {
  const module = row.key.split("/")[0]!;
  for (const r of row.refs) {
    if (!modulesByProject.has(r.project)) modulesByProject.set(r.project, new Set());
    modulesByProject.get(r.project)!.add(module);
  }
}

// ---------- report ----------

const count = <T>(items: T[], key: (t: T) => string) =>
  items.reduce<Record<string, number>>((acc, t) => ((acc[key(t)] = (acc[key(t)] ?? 0) + 1), acc), {});
const fmt = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(", ");
const projectList = [...projects.values()].sort((a, b) => a.num.localeCompare(b.num));

console.log(`Topics on disk:  ${topics.size} in ${modules.length} modules (${capstoneName} excluded)`);
for (const m of modules) {
  const all = [...topics.values()].filter((t) => t.module === m).length;
  const mapped = [...topics.values()].filter((t) => t.module === m && seen.has(t.key)).length;
  console.log(`  ${m.padEnd(34)} ${String(mapped).padStart(2)}/${all}`);
}
console.log(`Mapped:          ${topics.size - missing.length}/${topics.size} · ★ core topics: ${topicRows.filter((r) => r.star).length}`);
console.log(`Projects:        ${projects.size} (${fmt(count(projectList, (p) => p.level))}) · ${fmt(count(projectList, (p) => p.stack))}`);
console.log(`Written:         ${projectList.filter((p) => state.get(p.num)!.exists).length}/${projects.size}`);
console.log("Modules used per project:");
for (const p of projectList) {
  const used = modulesByProject.get(p.num) ?? new Set<string>();
  const min = MIN_MODULES[p.level] ?? 0;
  const ok = used.size >= min;
  if (!ok) err(p.line, `${p.num} ${p.name}: uses ${used.size} modules, ${p.level} needs ${min}+`);
  const nums = [...used].map((m) => m.slice(0, 2)).sort().join(" ");
  console.log(`  ${ok ? "ok  " : "FAIL"} ${p.num} ${p.name.padEnd(12)} ${p.stack.padEnd(8)} ${p.level.padEnd(12)} ${String(used.size).padStart(2)} (min ${min}): ${nums}`);
}

if (pending.length) {
  console.log(`Pending:         ${pending.length} references wait for projects that are not written yet${strict ? "" : " (allowed without --strict)"}`);
  if (strict) for (const p of pending) err(null, `pending: ${p}`);
}

if (errors.length) {
  console.error(`\n${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`\nCoverage OK${strict ? " (strict)" : ""}.`);
