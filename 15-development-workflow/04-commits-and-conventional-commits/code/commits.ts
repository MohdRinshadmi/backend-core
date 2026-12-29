/**
 * Commit messages a machine can read: a Conventional Commits parser and linter, the next semantic version computed
 * from the commits since the last tag, and a changelog generated from a real git history.
 * Needs git on the PATH.  Run: npx tsx 15-development-workflow/04-commits-and-conventional-commits/code/commits.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// ── 1. Parse and lint ──
const TYPES = ["feat", "fix", "perf", "refactor", "docs", "test", "build", "ci", "chore", "style", "revert"];
type Parsed = { type: string; scope?: string; breaking: boolean; subject: string; body: string; footers: Record<string, string> };
function parse(message: string): Parsed | null {
  const [header, ...rest] = message.replace(/\r\n/g, "\n").split("\n");
  const m = header.match(/^(\w+)(?:\(([\w\-./]+)\))?(!)?: (.+)$/);
  if (!m) return null;
  const text = rest.join("\n").trim();
  const footers: Record<string, string> = {};
  const lines = text.split("\n");
  let i = lines.length;
  while (i > 0 && /^([\w-]+|BREAKING CHANGE)(: | #)/.test(lines[i - 1])) i--; // trailing footer block
  for (const l of lines.slice(i)) { const f = l.match(/^([\w-]+|BREAKING CHANGE)(?:: | #)(.*)$/)!; footers[f[1]] = f[2]; }
  return { type: m[1], scope: m[2], breaking: !!m[3] || "BREAKING CHANGE" in footers || "BREAKING-CHANGE" in footers, subject: m[4], body: lines.slice(0, i).join("\n").trim(), footers };
}
function lint(message: string): string[] {
  const problems: string[] = [];
  const header = message.split("\n")[0];
  const p = parse(message);
  if (!p) return [`header "${header}" is not "type(scope): subject"`];
  if (!TYPES.includes(p.type)) problems.push(`type "${p.type}" is not one of ${TYPES.join(", ")}`);
  if (header.length > 72) problems.push(`header is ${header.length} characters (max 72)`);
  if (p.subject.endsWith(".")) problems.push("subject ends with a period");
  if (/^[A-Z]/.test(p.subject)) problems.push("subject starts with a capital letter");
  if (/^(added|fixed|updated|changed|removed)\b/i.test(p.subject)) problems.push(`subject is not imperative ("${p.subject.split(" ")[0]}": write "add", "fix"...)`);
  if (message.includes("\n") && message.split("\n")[1] !== "") problems.push("no blank line between header and body");
  return problems;
}
const samples = [
  "feat(cart): add saved carts",
  "fix: round totals to cents\n\nTotals were summed as floats, so 0.1 + 0.2 showed as 0.30000000000000004.\n\nFixes #312",
  "feat(api)!: remove the v1 orders endpoint\n\nBREAKING CHANGE: clients must use /v2/orders",
  "Fixed stuff",
  "fix: Updated the thing.",
  "feature(auth): support passkeys",
  "chore(deps): bump undici from 6.19.0 to 6.21.1 to pick up the fix for the decompression memory exhaustion",
  "docs: explain retries\nsee the runbook",
];
console.log("1. Linting commit messages:");
const verdicts = samples.map((s) => { const problems = lint(s); console.log(`   ${problems.length ? "✗" : "✓"} ${JSON.stringify(s.split("\n")[0]).padEnd(60).slice(0, 60)} ${problems.join("; ")}`); return problems.length === 0; });
assert.deepEqual(verdicts, [true, true, true, false, false, false, false, false]);
assert.equal(parse(samples[2])!.breaking, true);
assert.equal(parse(samples[1])!.footers["Fixes"], "312");

// ── 2. The next version, from the commits ──
function nextVersion(current: string, messages: string[]) {
  const [major, minor, patch] = current.split(".").map(Number);
  const parsed = messages.map(parse).filter((p): p is Parsed => p !== null);
  const bump = parsed.some((p) => p.breaking) ? "major" : parsed.some((p) => p.type === "feat") ? "minor" : parsed.some((p) => p.type === "fix" || p.type === "perf") ? "patch" : "none";
  if (bump === "none") return { bump, version: current };
  if (major === 0) { // before 1.0.0 the API is not stable: breaking changes bump the minor version
    if (bump === "major") return { bump: "minor (0.x)", version: `0.${minor + 1}.0` };
    if (bump === "minor") return { bump: "patch (0.x)", version: `0.${minor}.${patch + 1}` };
  }
  if (bump === "major") return { bump, version: `${major + 1}.0.0` };
  if (bump === "minor") return { bump, version: `${major}.${minor + 1}.0` };
  return { bump, version: `${major}.${minor}.${patch + 1}` };
}
const cases: [string, string[], string][] = [
  ["1.4.2", ["docs: fix typo", "chore: update ci"], "1.4.2"],
  ["1.4.2", ["fix: handle empty cart", "docs: readme"], "1.4.3"],
  ["1.4.2", ["fix: handle empty cart", "feat: saved carts"], "1.5.0"],
  ["1.4.2", ["feat: saved carts", "feat(api)!: remove v1 orders"], "2.0.0"],
  ["1.4.2", ["refactor: split service\n\nBREAKING CHANGE: config key renamed"], "2.0.0"],
  ["0.7.3", ["feat!: new config format"], "0.8.0"],
];
console.log("\n2. The next version, from the commit types since the last release:");
for (const [cur, msgs, want] of cases) {
  const r = nextVersion(cur, msgs);
  console.log(`   ${cur} + [${msgs.map((m) => m.split("\n")[0]).join(", ")}]`.padEnd(78) + ` -> ${r.version} (${r.bump})`);
  assert.equal(r.version, want);
}

// ── 3. A changelog from a real repository ──
const dir = mkdtempSync(join(tmpdir(), "changelog-"));
const env = { ...process.env, GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "a@example.com", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "a@example.com" };
const git = (...a: string[]) => execFileSync("git", ["-C", dir, ...a], { env, encoding: "utf8" });
git("init", "-q", "-b", "main");
const history = [
  "feat: initial checkout", "fix(cart): keep items after login", "chore: release 1.4.2",
  "feat(cart): add saved carts\n\nCustomers can save a cart and come back to it later.", "fix(tax): use the shipping country for VAT\n\nFixes #418",
  "docs: document saved carts", "perf(search): cache category counts", "refactor(cart): extract pricing", "test(cart): cover saved carts",
  "feat(api)!: remove the v1 orders endpoint\n\nBREAKING CHANGE: /v1/orders is gone; use /v2/orders, which paginates.",
  "ci: run tests on node 22",
];
for (const [i, msg] of history.entries()) { git("commit", "-q", "--allow-empty", "-m", msg); if (i === 2) git("tag", "v1.4.2"); }
const raw = git("log", "v1.4.2..HEAD", "--format=%h%x1f%B%x1e").split("\x1e").map((s) => s.trim()).filter(Boolean);
const commits = raw.map((r) => { const [sha, msg] = r.split("\x1f"); return { sha, msg: msg.trim(), p: parse(msg.trim())! }; });
const next = nextVersion("1.4.2", commits.map((c) => c.msg));
const sections: [string, (p: Parsed) => boolean][] = [
  ["⚠ Breaking changes", (p) => p.breaking],
  ["Features", (p) => p.type === "feat"],
  ["Bug fixes", (p) => p.type === "fix"],
  ["Performance", (p) => p.type === "perf"],
];
let changelog = `## ${next.version}\n`;
for (const [title, match] of sections) {
  const items = commits.filter((c) => match(c.p));
  if (!items.length) continue;
  changelog += `\n### ${title}\n\n`;
  for (const c of items) {
    const detail = title.startsWith("⚠") ? c.p.footers["BREAKING CHANGE"] ?? c.p.subject : c.p.subject;
    const issue = c.p.footers["Fixes"] ? ` (#${c.p.footers["Fixes"]})` : "";
    changelog += `- ${c.p.scope ? `**${c.p.scope}:** ` : ""}${detail}${issue} (${c.sha})\n`;
  }
}
console.log(`\n3. ${commits.length} commits since v1.4.2 on a real repository. Generated changelog (docs, tests, ci and refactors left out):\n`);
console.log(changelog.split("\n").map((l) => `   ${l}`).join("\n"));
assert.equal(next.version, "2.0.0");
assert.ok(changelog.includes("### Features") && changelog.includes("(#418)") && !changelog.includes("run tests on node 22"));
rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
