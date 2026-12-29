/**
 * Why short-lived branches win: first the real git rule for conflicts (edits on the same or adjacent lines conflict,
 * edits apart merge cleanly), then a team of 10 working with branches that live 1 to 14 days, and finally two pull
 * requests that pass alone and break main together, with and without a merge queue.
 * Needs git on the PATH.  Run: npx tsx 15-development-workflow/02-branching-strategies/code/branching.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let seed = 23;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 1. Git's rule, on a real repository ──
const dir = mkdtempSync(join(tmpdir(), "branching-"));
const env = { ...process.env, GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "a@example.com", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "a@example.com" };
const git = (...a: string[]) => execFileSync("git", ["-C", dir, "-c", "core.autocrlf=false", ...a], { env, encoding: "utf8", stdio: "pipe" });
const lines = Array.from({ length: 20 }, (_, i) => `line ${i + 1}`);
const write = (ls: string[]) => writeFileSync(join(dir, "app.ts"), ls.join("\n") + "\n");
git("init", "-q", "-b", "main"); write(lines); git("add", "."); git("commit", "-qm", "base");
function tryMerge(mainLine: number, branchLine: number) {
  git("checkout", "-q", "-B", "main"); git("reset", "-q", "--hard", "HEAD@{0}");
  const base = git("rev-parse", "HEAD").trim();
  git("checkout", "-q", "-b", "feature");
  const b = [...lines]; b[branchLine] = "changed on the branch"; write(b); git("commit", "-qam", "branch edit");
  git("checkout", "-q", "main");
  const m = [...lines]; m[mainLine] = "changed on main"; write(m); git("commit", "-qam", "main edit");
  let clean = true;
  try { git("merge", "-q", "--no-edit", "feature"); } catch { clean = false; git("merge", "--abort"); }
  git("reset", "-q", "--hard", base); git("branch", "-q", "-D", "feature");
  return clean;
}
const cases: [number, number][] = [[4, 4], [4, 5], [4, 6], [4, 15]];
console.log("1. Real git merges: main and a branch each change one line of a 20-line file");
const cleanResults = cases.map(([a, b]) => { const c = tryMerge(a, b); console.log(`   main edits line ${a + 1}, branch edits line ${b + 1}: ${c ? "merges cleanly" : "CONFLICT"}`); return c; });
assert.deepEqual(cleanResults, [false, false, true, true]);
rmSync(dir, { recursive: true, force: true, maxRetries: 5 });

// ── 2. A team of 10 and branch lifetimes ──
// 300 files of 400 lines; some files are much hotter than others (routes, shared types). Each developer changes
// 4 small ranges a day. A branch merges after L days; it conflicts in a file where main changed the same or an adjacent
// line since the branch started (the rule from part 1).
const FILES = 300, LINES = 400, DEVS = 10, DAYS = 60;
const hot = (() => { const w = Array.from({ length: FILES }, (_, i) => 1 / (i + 1) ** 0.6); const s = w.reduce((a, b) => a + b); let c = 0; return w.map((x) => (c += x / s)); })();
const edit = () => { const file = hot.findIndex((c) => c >= random()); const start = Math.floor(random() * (LINES - 5)); return { file, start, end: start + 1 + Math.floor(random() * 4) }; };
type Edit = ReturnType<typeof edit>;
const overlaps = (a: Edit, b: Edit) => a.file === b.file && a.start <= b.end && b.start <= a.end; // adjacent counts
function team(lifetime: number) {
  seed = 23;
  const mainLog: { day: number; e: Edit }[] = [];
  const branches = Array.from({ length: DEVS }, (_, d) => ({ start: -(d % lifetime), edits: [] as Edit[] })); // staggered
  let merges = 0, conflictedMerges = 0, conflictHunks = 0, waitDays = 0, waited = 0;
  for (let day = 0; day < DAYS; day++) {
    for (const b of branches) {
      for (let k = 0; k < 4; k++) b.edits.push(edit());
      if (day - b.start + 1 >= lifetime) {
        const since = mainLog.filter((m) => m.day >= b.start).map((m) => m.e);
        const hunks = b.edits.filter((e) => since.some((m) => overlaps(e, m))).length;
        merges++; if (hunks) conflictedMerges++; conflictHunks += hunks;
        waitDays += ((lifetime - 1) / 2 + 0.5) * b.edits.length; waited += b.edits.length; // average age of a change when it reaches main
        for (const e of b.edits) mainLog.push({ day, e });
        b.start = day + 1; b.edits = [];
      }
    }
  }
  return { merges, conflictedMerges, perMerge: conflictHunks / merges, ageDays: waitDays / waited };
}
console.log(`\n2. ${DEVS} developers, ${DAYS} working days, 4 small edits each per day, hot files shared:`);
const rows: Record<number, ReturnType<typeof team>> = {};
for (const lifetime of [1, 3, 7, 14]) {
  const r = (rows[lifetime] = team(lifetime));
  console.log(`   branches live ${String(lifetime).padStart(2)} day${lifetime > 1 ? "s" : " "}: ${String(r.merges).padStart(3)} merges, ${String(Math.round((r.conflictedMerges / r.merges) * 100)).padStart(3)}% with conflicts, ${r.perMerge.toFixed(1).padStart(4)} conflicting hunks per merge, a change waits ${r.ageDays.toFixed(1)} days to reach main`);
}
assert.ok(rows[1].perMerge < rows[3].perMerge && rows[3].perMerge < rows[7].perMerge && rows[7].perMerge < rows[14].perMerge);
assert.ok(rows[14].perMerge > 5 * rows[1].perMerge);

// ── 3. Green alone, red together: a merge queue ──
// 40 pull requests a day. Each is tested against main as it was when CI ran. In 1% of pairs that land close together,
// the two changes break each other (a renamed function used by the other PR, a changed contract).
function day(queue: boolean) {
  let broken = 0, ciRuns = 0;
  const landed: number[] = [];
  for (let pr = 0; pr < 40; pr++) {
    ciRuns++;
    const recentConflicts = landed.slice(-3).some(() => random() < 0.01); // 1% chance against each of the 3 PRs that landed while it waited
    if (!recentConflicts) { landed.push(pr); continue; }
    if (queue) { ciRuns++; continue; } // the queue tests "main + this PR" before merging and rejects it; the author fixes it
    broken++; landed.push(pr); // merged on a stale green build: main is red until someone notices
  }
  return { broken, ciRuns };
}
let brokenNoQueue = 0, brokenQueue = 0, runsNoQueue = 0, runsQueue = 0;
for (let d = 0; d < 20; d++) { seed = 100 + d; const a = day(false); seed = 100 + d; const b = day(true); brokenNoQueue += a.broken; brokenQueue += b.broken; runsNoQueue += a.ciRuns; runsQueue += b.ciRuns; }
console.log("\n3. 20 days, 40 pull requests a day, each green against the main it was tested on:");
console.log(`   merge when green:        main broken ${brokenNoQueue} times, ${runsNoQueue} CI runs`);
console.log(`   merge queue (test main + PR before merging): main broken ${brokenQueue} times, ${runsQueue} CI runs (${(((runsQueue - runsNoQueue) / runsNoQueue) * 100).toFixed(0)}% more)`);
assert.ok(brokenNoQueue > 10 && brokenQueue === 0);
