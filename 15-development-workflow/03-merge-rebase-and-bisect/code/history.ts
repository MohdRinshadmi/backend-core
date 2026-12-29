/**
 * Integrating a branch three ways on a real repository (merge, rebase, squash), finding a bug with `git bisect run` in
 * a clean history, a squashed history and a history full of commits that do not build, and what rewriting a pushed
 * branch does to a teammate, with and without --force-with-lease.
 * Needs git on the PATH.  Run: npx tsx 15-development-workflow/03-merge-rebase-and-bisect/code/history.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "history-"));
const env = { ...process.env, GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "a@example.com", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "a@example.com", GIT_EDITOR: "true" };
const run = (cwd: string, args: string[], input?: string) => execFileSync("git", ["-C", cwd, "-c", "core.autocrlf=false", "-c", "advice.detachedHead=false", ...args], { env, encoding: "utf8", input, stdio: ["pipe", "pipe", "pipe"] });
const repo = (name: string) => { const d = join(root, name); run(root, ["init", "-q", "-b", "main", d]); return (...a: string[]) => run(d, a).trim(); };

/** Builds a history in one process with git fast-import. Each commit sets whole files. */
function fastImport(dir: string, commits: { branch: string; message: string; files: Record<string, string>; from?: string }[]) {
  let mark = 0, out = "", t = 1700000000;
  const marks: Record<string, number> = {};
  for (const c of commits) {
    mark++; t += 60;
    out += `commit refs/heads/${c.branch}\nmark :${mark}\ncommitter Ada <a@example.com> ${t} +0000\ndata ${Buffer.byteLength(c.message)}\n${c.message}\n`;
    if (c.from) out += `from :${marks[c.from]}\n`;
    for (const [path, content] of Object.entries(c.files)) out += `M 100644 inline ${path}\ndata ${Buffer.byteLength(content)}\n${content}\n`;
    marks[c.message] = mark;
  }
  run(dir, ["fast-import", "--quiet"], out);
}

// ── 1. Three ways to integrate a branch ──
console.log("1. main has 2 new commits since feature branched off; feature has 3 commits");
const shapes: Record<string, { commits: number; linear: boolean; featureIdsKept: boolean }> = {};
for (const how of ["merge", "rebase", "squash"]) {
  const g = repo(how);
  const dir = join(root, how);
  fastImport(dir, [
    { branch: "main", message: "base", files: { "app.ts": "export const a = 1;\n" } },
    { branch: "feature", message: "feat: add b", files: { "b.ts": "export const b = 2;\n" }, from: "base" },
    { branch: "feature", message: "feat: use b in c", files: { "c.ts": "import { b } from './b';\n" } },
    { branch: "feature", message: "test: cover c", files: { "c.test.ts": "// test\n" } },
    { branch: "main", message: "fix: typo in a", files: { "app.ts": "export const a = 10;\n" }, from: "base" },
    { branch: "main", message: "chore: bump deps", files: { "deps.txt": "x@2\n" } },
  ]);
  g("checkout", "-q", "main"); g("reset", "-q", "--hard");
  const featureIds = g("rev-list", "main..feature").split("\n");
  if (how === "merge") g("merge", "-q", "--no-ff", "--no-edit", "feature");
  if (how === "rebase") { g("checkout", "-q", "feature"); g("rebase", "-q", "main"); g("checkout", "-q", "main"); g("merge", "-q", "--ff-only", "feature"); }
  if (how === "squash") { g("merge", "-q", "--squash", "feature"); g("commit", "-q", "-m", "feat: add b and use it in c (#42)"); }
  const all = g("rev-list", "HEAD").split("\n");
  const merges = g("rev-list", "--merges", "HEAD").split("\n").filter(Boolean).length;
  shapes[how] = { commits: all.length, linear: merges === 0, featureIdsKept: featureIds.every((id) => all.includes(id)) };
  console.log(`\n   git ${how}:`);
  console.log(g("log", "--graph", "--format=%h %s", "main").split("\n").map((l) => `     ${l}`).join("\n"));
}
assert.deepEqual(shapes.merge, { commits: 7, linear: false, featureIdsKept: true });
assert.deepEqual(shapes.rebase, { commits: 6, linear: true, featureIdsKept: false });
assert.deepEqual(shapes.squash, { commits: 4, linear: true, featureIdsKept: false });

// ── 2. Finding the commit that broke it with git bisect run ──
// 128 commits each change a pricing table. One of them introduces a bug: the total for "gold" goes wrong.
const N = 128, BAD = 77;
const pricing = (i: number) => {
  const lines = Array.from({ length: 16 }, (_, k) => `rate_${k} ${100 + ((i + k) % 7)}`);
  return `${lines.join("\n")}\ngold ${i >= BAD ? 85 : 90}\n`;
};
writeFileSync(join(root, "check.mjs"), `
  import { readFileSync, existsSync } from "node:fs";
  if (existsSync("BUILD") && readFileSync("BUILD", "utf8").startsWith("broken")) process.exit(125);           // cannot test this commit: tell bisect to skip it
  const gold = Number(readFileSync("pricing.txt", "utf8").match(/^gold (\\d+)/m)[1]);
  process.exit(gold === 90 ? 0 : 1);`);
function bisect(name: string, commits: { message: string; files: Record<string, string> }[], badCommitMessage: (m: string) => boolean) {
  const g = repo(name);
  const dir = join(root, name);
  fastImport(dir, commits.map((c) => ({ branch: "main", ...c })));
  g("checkout", "-q", "main"); g("reset", "-q", "--hard");
  const first = g("rev-list", "--max-parents=0", "HEAD");
  g("bisect", "start", "HEAD", first);
  let log: string;
  try { log = run(dir, ["bisect", "run", "node", join(root, "check.mjs")]); }
  catch (e) { log = String((e as { stdout?: string }).stdout ?? ""); } // bisect run exits non-zero when it cannot decide
  const steps = (log.match(/^running/gm) ?? []).length;
  const found = log.match(/([0-9a-f]{40}) is the first bad commit/);
  const skipped = (log.match(/exit code 125|skip/gi) ?? []).length;
  const ambiguous = /There are only 'skip'ped commits left/.test(log);
  let message = found ? g("log", "-1", "--format=%s", found[1]) : "(ambiguous)";
  const candidates = ambiguous ? log.split("could be any of:")[1].trim().split("\n").filter((l) => /^[0-9a-f]{40}$/.test(l)).length : 1;
  if (ambiguous) message = `could be any of ${candidates} commits, none of which builds`;
  g("bisect", "reset");
  return { steps, message, ok: found ? badCommitMessage(message) : false, ambiguous, skipped };
}
const clean = Array.from({ length: N }, (_, i) => ({ message: `change ${i}${i === BAD ? " (adjust gold discount)" : ""}`, files: { "pricing.txt": pricing(i) } }));
const squashed = Array.from({ length: N / 16 }, (_, j) => ({ message: `sprint ${j}: changes ${j * 16}..${j * 16 + 15}`, files: { "pricing.txt": pricing(j * 16 + 15) } }));
// 40% of commits are "wip" snapshots that do not build. The bad change happens to land in one of them.
const broken = (i: number) => i % 10 >= 6 && i > 0 && i < N - 1;
const messy = clean.map((c, i) => broken(i) ? { message: `wip ${i}`, files: { ...c.files, BUILD: "broken\n" } } : { message: c.message, files: { ...c.files, BUILD: "ok\n" } });
const cleanR = bisect("bisect-clean", clean, (m) => m.includes("adjust gold"));
const squashR = bisect("bisect-squashed", squashed, (m) => m.startsWith("sprint 4"));
const messyR = bisect("bisect-messy", messy, () => false);
console.log(`\n2. git bisect run on ${N} commits, one of which breaks the gold price:`);
console.log(`   small commits that all build: ${cleanR.steps} test runs -> "${cleanR.message}"`);
console.log(`   squashed into ${N / 16} sprint commits:  ${squashR.steps} test runs -> "${squashR.message}": the bug is one of 16 changes inside`);
console.log(`   40% "wip" commits that do not build: ${messyR.steps} test runs -> ${messyR.message}`);
assert.ok(cleanR.ok && cleanR.steps <= 8);
assert.ok(squashR.ok && squashR.steps <= 4);
assert.ok(messyR.ambiguous && messyR.steps > cleanR.steps);

// ── 3. Rewriting a pushed branch ──
const remote = join(root, "remote.git");
run(root, ["init", "-q", "--bare", "-b", "main", remote]);
const clone = (name: string) => { run(root, ["clone", "-q", remote, join(root, name)]); return (...a: string[]) => run(join(root, name), a).trim(); };
const alice = repo("alice-seed");
writeFileSync(join(root, "alice-seed", "f.txt"), "1\n"); alice("add", "."); alice("commit", "-qm", "base");
alice("remote", "add", "origin", remote); alice("push", "-q", "origin", "main");
const a = clone("alice"), b = clone("bob");
a("switch", "-q", "-c", "feature");
for (const n of [1, 2]) { writeFileSync(join(root, "alice", `a${n}.txt`), `${n}\n`); a("add", "."); a("commit", "-qm", `alice ${n}`); }
a("push", "-q", "-u", "origin", "feature");
b("fetch", "-q"); b("switch", "-q", "feature");
writeFileSync(join(root, "bob", "b.txt"), "bob\n"); b("add", "."); b("commit", "-qm", "bob builds on alice's work");
// Alice tidies her two commits into one and force-pushes. Bob pulls (merge).
a("reset", "-q", "--soft", "HEAD~2"); a("commit", "-qm", "alice 1+2 (squashed)");
a("push", "-q", "--force", "origin", "feature");
b("fetch", "-q", "origin"); b("merge", "-q", "-m", "Merge origin/feature into feature", "origin/feature"); // what git pull (merge mode) does
const bobLog = b("log", "--format=%s");
const duplicated = bobLog.includes("alice 1") && bobLog.includes("alice 1+2 (squashed)");
console.log("\n3. Alice squashes two pushed commits and force-pushes. Bob had built on them and pulls:");
console.log(bobLog.split("\n").map((l) => `     ${l}`).join("\n"));
console.log(`   Bob now has the old and the new version of Alice's work: ${duplicated}`);
// Bob pushes his merge. Alice, unaware, rewrites again: --force-with-lease refuses to overwrite Bob's push.
b("push", "-q", "origin", "feature");
a("commit", "-q", "--amend", "-m", "alice 1+2 (squashed, reworded)");
let leaseRefused = false;
try { a("push", "-q", "--force-with-lease", "origin", "feature"); } catch { leaseRefused = true; }
console.log(`   Alice rewrites again; git push --force-with-lease: ${leaseRefused ? "REFUSED, because origin/feature moved since she last fetched" : "accepted"}`);
assert.ok(duplicated && leaseRefused);

rmSync(root, { recursive: true, force: true, maxRetries: 5 });
