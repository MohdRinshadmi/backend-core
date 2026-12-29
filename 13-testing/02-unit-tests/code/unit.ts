/**
 * Unit tests with Node's own test runner: a table-driven suite run for real, the boundary values that find
 * off-by-one bugs, and a test that depends on the clock until the clock is passed in.
 * Run: npx tsx 13-testing/02-unit-tests/code/unit.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mock, run } from "node:test";

// ── 1. A real node:test suite: table-driven, one test per case ──
const testFile = (withDays: boolean) => `
import { describe, test } from "node:test";
import assert from "node:assert/strict";

function parseDuration(text) {
  const units = { s: 1000, m: 60_000, h: 3_600_000${withDays ? ", d: 86_400_000" : ""} };
  const parts = [...text.matchAll(/(\\d+)([smhd])/g)];
  if (parts.length === 0 || parts.map((p) => p[0]).join("") !== text) throw new Error("bad duration: " + text);
  return parts.reduce((ms, [, n, unit]) => ms + Number(n) * units[unit], 0);
}

describe("parseDuration", () => {
  const valid = [["90s", 90_000], ["5m", 300_000], ["1h30m", 5_400_000], ["2h", 7_200_000], ["1d", 86_400_000]];
  for (const [input, ms] of valid) test(input + " is " + ms + " ms", () => assert.equal(parseDuration(input), ms));
  for (const bad of ["", "10", "5x", "1h 30m", "-5m"]) test('rejects "' + bad + '"', () => assert.throws(() => parseDuration(bad), /bad duration/));
});
`;
async function runSuite(source: string) {
  const dir = mkdtempSync(join(tmpdir(), "unit-"));
  const file = join(dir, "duration.test.mjs");
  writeFileSync(file, source);
  const passed: string[] = [], failed: { name: string; message: string }[] = [];
  let ms = 0;
  for await (const ev of run({ files: [file] })) {
    const data = ev.data as { name: string; nesting: number; details: { type?: string; duration_ms: number; error?: { cause?: Error } } };
    if ((ev.type !== "test:pass" && ev.type !== "test:fail") || data.details.type === "suite" || data.nesting < 1) continue;
    ms += data.details.duration_ms;
    if (ev.type === "test:pass") passed.push(data.name);
    else failed.push({ name: data.name, message: String(data.details.error?.cause?.message ?? data.details.error).replace(/\s+/g, " ").trim() });
  }
  rmSync(dir, { recursive: true, force: true });
  return { passed, failed, ms };
}
const buggy = await runSuite(testFile(false));
console.log(`1. node:test, 10 table-driven tests for parseDuration`);
console.log(`   ${buggy.passed.length} passed, ${buggy.failed.length} failed, ${buggy.ms.toFixed(1)} ms in the tests themselves`);
for (const f of buggy.failed) console.log(`   FAIL "${f.name}": ${f.message}`);
const fixed = await runSuite(testFile(true));
console.log(`   after adding "d" to the units: ${fixed.passed.length} passed, ${fixed.failed.length} failed`);
assert.equal(buggy.passed.length, 9); assert.deepEqual(buggy.failed.map((f) => f.name), ["1d is 86400000 ms"]);
assert.equal(fixed.passed.length, 10); assert.equal(fixed.failed.length, 0);
process.exitCode = 0; // the runner marks the process as failed after the planted bug; that failure was expected

// ── 2. Boundaries find the bugs that typical values miss ──
const pageCountBuggy = (total: number, perPage: number) => Math.floor(total / perPage); // should round up
const pageCount = (total: number, perPage: number) => Math.ceil(total / perPage);
const typical: [number, number, number][] = [[100, 10, 10], [50, 25, 2], [300, 20, 15], [40, 10, 4]];
const boundaries: [number, number, number][] = [[0, 10, 0], [1, 10, 1], [9, 10, 1], [10, 10, 1], [11, 10, 2], [101, 10, 11]];
const failures = (fn: typeof pageCount, cases: [number, number, number][]) => cases.filter(([t, p, want]) => fn(t, p) !== want).map(([t, p]) => `${t}/${p}`);
console.log("\n2. pageCount(total, perPage), with floor instead of ceil");
console.log(`   4 typical cases (100/10, 50/25, ...):  ${failures(pageCountBuggy, typical).length} failures`);
console.log(`   6 boundary cases (0, 1, 9, 10, 11, 101): ${failures(pageCountBuggy, boundaries).length} failures: ${failures(pageCountBuggy, boundaries).join(", ")}`);
assert.equal(failures(pageCountBuggy, typical).length, 0);
assert.deepEqual(failures(pageCountBuggy, boundaries), ["1/10", "9/10", "11/10", "101/10"]);
assert.equal(failures(pageCount, [...typical, ...boundaries]).length, 0);

// ── 3. A hidden clock makes a test pass or fail depending on when it runs ──
// Orders placed before 14:00 ship the same day
const shipsTodayHidden = () => new Date().getHours() < 14; // reads the clock itself
const shipsToday = (orderedAt: Date) => orderedAt.getHours() < 14; // the clock is an input
const testHidden = () => shipsTodayHidden() === true; // written at 10:00, passed then
let redMinutes = 0;
for (let minute = 0; minute < 24 * 60; minute++) {
  mock.timers.enable({ apis: ["Date"], now: new Date(2026, 0, 15, 0, minute).getTime() }); // pretend CI runs at this minute
  if (!testHidden()) redMinutes++;
  mock.timers.reset();
}
const at = (h: number, m = 0) => new Date(2026, 0, 15, h, m);
const explicit = [shipsToday(at(13, 59)) === true, shipsToday(at(14, 0)) === false, shipsToday(at(0, 0)) === true, shipsToday(at(23, 59)) === false];
console.log("\n3. \"Orders before 14:00 ship today\", tested at every minute of the day");
console.log(`   test that reads the real clock: red ${redMinutes} of 1440 minutes (${((redMinutes / 1440) * 100).toFixed(0)}% of the day)`);
console.log(`   clock passed in: 4 tests (13:59, 14:00, 00:00, 23:59), ${explicit.filter(Boolean).length} pass at any time of day`);
assert.equal(redMinutes, 10 * 60);
assert.ok(explicit.every(Boolean));
