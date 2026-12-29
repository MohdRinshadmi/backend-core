/**
 * Pull requests, mechanically: a CODEOWNERS matcher with GitHub's "last matching pattern wins" rule (and the ordering
 * mistake it invites), a model of how many defects slip through review as pull requests grow, and a Danger-style bot
 * that labels size and checks the description.
 * Run: npx tsx 15-development-workflow/05-pull-requests-and-code-review/code/review.ts
 */
import assert from "node:assert/strict";

// ── 1. CODEOWNERS ──
/** Converts a CODEOWNERS (gitignore-style) pattern to a RegExp over repository paths. */
function toRegex(pattern: string) {
  let p = pattern;
  const anchored = p.startsWith("/") || p.slice(0, -1).includes("/");
  if (p.startsWith("/")) p = p.slice(1);
  const dirOnly = p.endsWith("/");
  if (dirOnly) p = p.slice(0, -1);
  let re = p.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*\//g, "\u0001").replace(/\*\*/g, "\u0002")
    .replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]").replace(/\u0001/g, "(?:.*/)?").replace(/\u0002/g, ".*");
  re = (anchored ? "^" : "^(?:.*/)?") + re + (dirOnly ? "/.*$" : "(?:/.*)?$");
  return new RegExp(re);
}
function owners(codeowners: string, path: string) {
  let result: string[] = [];
  for (const line of codeowners.split("\n")) {
    const l = line.trim();
    if (!l || l.startsWith("#")) continue;
    const [pattern, ...who] = l.split(/\s+/);
    if (toRegex(pattern).test(path)) result = who; // the LAST matching line wins, not the most specific one
  }
  return result;
}
const wrongOrder = `
*                   @org/maintainers
/src/payments/      @org/payments
/db/migrations/     @org/dba
*.sql               @org/dba
# added at the bottom months later, when the backend team was created
/src/               @org/backend`;
const rightOrder = `
*                   @org/maintainers
/src/               @org/backend
*.sql               @org/dba
/db/migrations/     @org/dba
/src/payments/      @org/payments`;
const changed = ["src/payments/refund.ts", "src/cart/cart.ts", "db/migrations/0042_add_index.sql", "docs/README.md", "src/payments/fees.sql"];
console.log("1. Who must review? CODEOWNERS uses the last matching line, not the most specific one");
console.log(`   ${"file".padEnd(34)} ${"/src/ added at the end".padEnd(24)} broad rules first`);
const resultWrong: Record<string, string> = {}, resultRight: Record<string, string> = {};
for (const f of changed) {
  resultWrong[f] = owners(wrongOrder, f).join(" "); resultRight[f] = owners(rightOrder, f).join(" ");
  console.log(`   ${f.padEnd(34)} ${resultWrong[f].padEnd(24)} ${resultRight[f]}`);
}
assert.equal(resultWrong["src/payments/refund.ts"], "@org/backend"); // the payments team was silently dropped
assert.equal(resultWrong["src/payments/fees.sql"], "@org/backend");
assert.equal(resultRight["src/payments/refund.ts"], "@org/payments");
assert.equal(resultRight["db/migrations/0042_add_index.sql"], "@org/dba");
assert.equal(resultRight["src/payments/fees.sql"], "@org/payments");
assert.equal(resultRight["docs/README.md"], "@org/maintainers");
assert.ok(toRegex("apps/**/api/").test("apps/shop/v2/api/routes.ts") && !toRegex("/src/").test("lib/src/x.ts"));

// ── 2. How many defects slip through, by pull request size ──
// A model, with its assumptions in the open, shaped after published review studies (e.g. SmartBear/Cisco):
//  - 1 defect per 100 changed lines;
//  - a reviewer reads the first 400 lines of a pull request carefully (finds 60% of defects there),
//    and skims the rest (finds 15%); a pull request is reviewed in one sitting.
let seed = 29;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function slipped(prSizes: number[], trials = 2000) {
  let total = 0;
  for (let t = 0; t < trials; t++) for (const size of prSizes) {
    for (let line = 0; line < size; line++) {
      if (random() >= 0.01) continue; // no defect on this line
      const found = random() < (line < 400 ? 0.6 : 0.15);
      if (!found) total++;
    }
  }
  return total / trials;
}
const plans: [string, number[]][] = [
  ["one PR of 2,000 lines", [2000]],
  ["five PRs of 400 lines", Array(5).fill(400)],
  ["ten PRs of 200 lines", Array(10).fill(200)],
];
console.log("\n2. The same 2,000 changed lines (about 20 defects), reviewed as:");
const slip: Record<string, number> = {};
for (const [name, sizes] of plans) { slip[name] = slipped(sizes); console.log(`   ${name.padEnd(24)} ${slip[name].toFixed(1).padStart(4)} defects reach main`); }
console.log("   (a model: 1 defect per 100 lines, 60% found in the first 400 lines read, 15% after that)");
assert.ok(slip["one PR of 2,000 lines"] > 1.8 * slip["five PRs of 400 lines"]);

// ── 3. A review bot: size labels and description checks ──
type PR = { title: string; body: string; additions: number; deletions: number; files: string[] };
function bot(pr: PR) {
  const size = pr.additions + pr.deletions;
  const label = size < 50 ? "size/XS" : size < 200 ? "size/S" : size < 400 ? "size/M" : size < 1000 ? "size/L" : "size/XL";
  const comments: string[] = [];
  if (size >= 1000) comments.push("This PR changes over 1,000 lines. Can it be split?");
  if (!/^(feat|fix|perf|refactor|docs|test|build|ci|chore|style|revert)(\(.+\))?!?: .+/.test(pr.title)) comments.push("The title will become the commit message: use type(scope): subject.");
  if (!/(Fixes|Closes|Refs) #\d+/.test(pr.body)) comments.push("Link the issue (Fixes #123).");
  if (!/## (How to test|Testing)/i.test(pr.body)) comments.push("Add a 'How to test' section.");
  if (pr.files.some((f) => f.startsWith("src/")) && !pr.files.some((f) => /\.test\.ts$/.test(f))) comments.push("Source changed but no test file changed.");
  if (pr.files.some((f) => f.startsWith("db/migrations/"))) comments.push("Contains a migration: is it backwards compatible (expand/contract)?");
  return { label, comments };
}
const prs: PR[] = [
  { title: "fix(cart): keep items after login", body: "Items vanished when a guest logged in.\n\nFixes #512\n\n## How to test\nAdd an item as guest, log in.", additions: 38, deletions: 6, files: ["src/cart/merge.ts", "src/cart/merge.test.ts"] },
  { title: "Big refactor + new search", body: "Lots of changes", additions: 2400, deletions: 900, files: ["src/search/index.ts", "src/search/rank.ts", "db/migrations/0050_search.sql"] },
];
console.log("\n3. A review bot on two pull requests:");
const outs = prs.map(bot);
for (const [i, pr] of prs.entries()) {
  console.log(`   "${pr.title}" -> ${outs[i].label}`);
  for (const c of outs[i].comments) console.log(`      - ${c}`);
  if (!outs[i].comments.length) console.log("      (no comments: ready for a human)");
}
assert.equal(outs[0].label, "size/XS"); assert.equal(outs[0].comments.length, 0);
assert.equal(outs[1].label, "size/XL"); assert.equal(outs[1].comments.length, 6);
