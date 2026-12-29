/**
 * Git hooks on real repositories: a pre-commit hook that must read the STAGED content (not the working tree), a
 * commit-msg hook, hooks that a fresh clone does not have until core.hooksPath is set, and --no-verify, which is why
 * the real gate is a check in CI on the pushed commits.
 * Needs git and node on the PATH.  Run: npx tsx 15-development-workflow/07-git-hooks-and-automation/code/hooks.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = mkdtempSync(join(tmpdir(), "hooks-"));
const env = { ...process.env, GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "a@example.com", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "a@example.com" };
const gitIn = (dir: string) => (...a: string[]) => execFileSync("git", ["-C", dir, "-c", "core.autocrlf=false", ...a], { env, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
const tryCommit = (git: (...a: string[]) => string, ...args: string[]) => {
  try { git("commit", "-q", ...args); return { ok: true, why: "" }; }
  catch (e) { return { ok: false, why: String((e as { stderr?: string }).stderr ?? "").trim().split("\n")[0] }; }
};
const FAKE_KEY = ["AKIA", "EXAMPLE", "FAKEKEY12"].join("").slice(0, 20); // built at runtime so scanners do not flag this file
const SECRET_RE = "AKIA[0-9A-Z]{16}";

// Two versions of the same pre-commit check. Both look for an AWS-style key and for console.log in staged .ts files.
const naiveCheck = `
  import { execFileSync } from "node:child_process";
  import { readFileSync } from "node:fs";
  const files = execFileSync("git", ["diff", "--cached", "--name-only", "--diff-filter=ACM"], { encoding: "utf8" }).split("\\n").filter(Boolean);
  let bad = [];
  for (const f of files) {
    const text = readFileSync(f, "utf8");                                  // WRONG: reads the working tree
    if (/${SECRET_RE}/.test(text)) bad.push(f + ": looks like an AWS access key");
    if (f.endsWith(".ts") && /console\\.log/.test(text)) bad.push(f + ": console.log");
  }
  if (bad.length) { console.error("pre-commit: " + bad.join("; ")); process.exit(1); }`;
const stagedCheck = naiveCheck.replace(
  `const text = readFileSync(f, "utf8");                                  // WRONG: reads the working tree`,
  `const text = execFileSync("git", ["show", ":" + f], { encoding: "utf8" }); // RIGHT: the staged blob, what will be committed`);
const commitMsgCheck = `
  import { readFileSync } from "node:fs";
  const header = readFileSync(process.argv[2], "utf8").split("\\n")[0];
  if (!/^(feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert)(\\([\\w./-]+\\))?!?: .{1,72}$/.test(header)) {
    console.error("commit-msg: use 'type(scope): subject', got: " + header); process.exit(1);
  }`;
function installHooks(hooksDir: string, preCommit: string) {
  mkdirSync(hooksDir, { recursive: true });
  for (const [name, code] of [["pre-commit", preCommit], ["commit-msg", commitMsgCheck]]) {
    writeFileSync(join(hooksDir, `${name}.mjs`), code);
    writeFileSync(join(hooksDir, name), `#!/bin/sh\nexec node "$(dirname "$0")/${name}.mjs" "$@"\n`);
    chmodSync(join(hooksDir, name), 0o755);
  }
}

// ── 1. Staged content against the working tree ──
console.log("1. The secret is staged, then removed from the working tree but NOT unstaged (git add was not run again):");
const results: Record<string, boolean> = {};
for (const [name, check] of [["hook reads the working tree", naiveCheck], ["hook reads the staged blob", stagedCheck]] as const) {
  const dir = join(root, name.replace(/\W+/g, "-"));
  const git = gitIn(root); git("init", "-q", "-b", "main", dir);
  const g = gitIn(dir);
  installHooks(join(dir, ".git", "hooks"), check);
  writeFileSync(join(dir, "config.ts"), `export const key = "${FAKE_KEY}";\n`);
  g("add", "config.ts");
  writeFileSync(join(dir, "config.ts"), `export const key = process.env.AWS_KEY;\n`); // fixed in the editor, not staged
  const r = tryCommit(g, "-m", "feat: add config");
  const committed = r.ok ? g("show", "HEAD:config.ts") : "";
  results[name] = r.ok && committed.includes(FAKE_KEY);
  console.log(`   ${name.padEnd(28)} ${r.ok ? `commit ACCEPTED, committed content: ${committed.includes(FAKE_KEY) ? "contains the key" : "clean"}` : `commit rejected: ${r.why}`}`);
}
assert.equal(results["hook reads the working tree"], true); // the secret went in
assert.equal(results["hook reads the staged blob"], false);

// ── 2. commit-msg ──
const dir2 = join(root, "msg"); gitIn(root)("init", "-q", "-b", "main", dir2);
const g2 = gitIn(dir2);
installHooks(join(dir2, ".git", "hooks"), stagedCheck);
writeFileSync(join(dir2, "a.ts"), "export const a = 1;\n"); g2("add", ".");
const badMsg = tryCommit(g2, "-m", "fixed stuff");
const goodMsg = tryCommit(g2, "-m", "feat: add a");
console.log("\n2. commit-msg hook:");
console.log(`   "fixed stuff"    -> ${badMsg.ok ? "accepted" : `rejected (${badMsg.why})`}`);
console.log(`   "feat: add a"    -> ${goodMsg.ok ? "accepted" : "rejected"}`);
assert.ok(!badMsg.ok && goodMsg.ok);

// ── 3. Hooks are not cloned. A versioned hooks directory plus core.hooksPath fixes that. ──
const origin = join(root, "origin"); gitIn(root)("init", "-q", "-b", "main", origin);
const go = gitIn(origin);
installHooks(join(origin, ".githooks"), stagedCheck); // committed to the repository
writeFileSync(join(origin, "README.md"), "# app\n"); go("add", "."); go("commit", "-q", "--no-verify", "-m", "chore: add hooks");
const clone = join(root, "clone"); gitIn(root)("clone", "-q", origin, clone);
const gc = gitIn(clone);
writeFileSync(join(clone, "secret.ts"), `export const k = "${FAKE_KEY}";\n`); gc("add", ".");
const beforeConfig = tryCommit(gc, "-m", "feat: add secret");
gc("reset", "-q", "--soft", "HEAD~1");
gc("config", "core.hooksPath", ".githooks"); // what husky's "prepare" script does on npm install
const afterConfig = tryCommit(gc, "-m", "feat: add secret");
console.log("\n3. A fresh clone of a repository that keeps its hooks in .githooks/:");
console.log(`   before core.hooksPath is set:     commit with a key ${beforeConfig.ok ? "ACCEPTED (no hooks run)" : "rejected"}`);
console.log(`   after  core.hooksPath=.githooks:  ${afterConfig.ok ? "accepted" : `rejected (${afterConfig.why})`}`);
assert.ok(beforeConfig.ok && !afterConfig.ok);

// ── 4. --no-verify skips hooks. CI checks what was actually pushed. ──
const skipped = tryCommit(gc, "--no-verify", "-m", "feat: add secret (hooks skipped)");
const pushedRange = gc("rev-list", "origin/main..HEAD").split("\n").filter(Boolean);
const ciFindings = pushedRange.flatMap((sha) => gc("show", "--format=", "--unified=0", sha).split("\n").filter((l) => l.startsWith("+") && new RegExp(SECRET_RE).test(l)).map(() => sha.slice(0, 7)));
console.log("\n4. git commit --no-verify:");
console.log(`   hooks: skipped, commit ${skipped.ok ? "accepted" : "rejected"}`);
console.log(`   CI scanning the pushed commits (origin/main..HEAD): key found in ${ciFindings.length} commit(s): ${ciFindings.join(", ")} -> build fails`);
assert.ok(skipped.ok && ciFindings.length === 1);

rmSync(root, { recursive: true, force: true, maxRetries: 5 });
