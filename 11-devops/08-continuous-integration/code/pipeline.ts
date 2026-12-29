/**
 * What makes CI fast and trustworthy: a pipeline as a graph, caches keyed by the lock file,
 * tests split by duration, flaky tests in numbers, and running only what a change affects.
 * Run: npx tsx 11-devops/08-continuous-integration/code/pipeline.ts
 */
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

let seed = 42;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 8);

// ── 1. A pipeline is a graph. Its duration is the longest path, not the sum ──
const jobs: Record<string, { seconds: number; needs: string[] }> = {
  install: { seconds: 60, needs: [] },
  lint: { seconds: 30, needs: ["install"] },
  typecheck: { seconds: 40, needs: ["install"] },
  "unit tests": { seconds: 120, needs: ["install"] },
  build: { seconds: 90, needs: ["install"] },
  "integration tests": { seconds: 200, needs: ["build"] },
  image: { seconds: 60, needs: ["build"] },
  "image scan": { seconds: 30, needs: ["image"] },
};
const finish = new Map<string, number>(), via = new Map<string, string>();
const end = (name: string): number => {
  if (finish.has(name)) return finish.get(name)!;
  const before = jobs[name].needs.map((n) => [n, end(n)] as const).sort((a, b) => b[1] - a[1])[0];
  if (before) via.set(name, before[0]);
  finish.set(name, (before?.[1] ?? 0) + jobs[name].seconds);
  return finish.get(name)!;
};
const serial = Object.values(jobs).reduce((s, j) => s + j.seconds, 0);
const last = Object.keys(jobs).sort((a, b) => end(b) - end(a))[0];
const path: string[] = [last];
while (via.has(path[0])) path.unshift(via.get(path[0])!);
console.log(`one job after another: ${serial} s.  as a graph: ${end(last)} s.  critical path: ${path.join(" → ")}`);
assert.equal(serial, 630);
assert.equal(end(last), 350);

// ── 2. The dependency cache: the key is the hash of what decides the result ──
{
  const cache = new Map<string, string>();
  let minutes = 0, hits = 0, partial = 0;
  let lock = "lock v1";
  for (let commit = 1; commit <= 30; commit++) {
    if (commit % 10 === 0) lock = `lock v${commit}`; // three commits change dependencies
    const key = `npm-linux-node22-${sha(lock)}`;
    if (cache.has(key)) { hits++; minutes += 8; } // restore, done
    else if ([...cache.keys()].some((k) => k.startsWith("npm-linux-node22-"))) { partial++; minutes += 20; cache.set(key, lock); } // restore-keys: an older cache, download only what changed
    else { minutes += 60; cache.set(key, lock); }
  }
  console.log(`\n30 commits, install step: ${hits} exact hits, ${partial} partial, ${30 - hits - partial} cold: ${minutes} s instead of ${30 * 60} s`);
  assert.equal(hits, 26);
  assert.equal(partial, 3);
}

// ── 3. Split tests over 4 runners: by count, or by how long each file took last time ──
{
  const files = Array.from({ length: 200 }, (_, i) => ({ name: `test-${String(i).padStart(3, "0")}`, seconds: Math.round(2 + 60 * random() ** 6) }));
  files[17].seconds = 240; files[18].seconds = 180; // two slow integration suites, next to each other by name
  const byCount = Array.from({ length: 4 }, (_, k) => files.slice(k * 50, k * 50 + 50).reduce((s, f) => s + f.seconds, 0));
  const shards = [0, 0, 0, 0];
  for (const f of [...files].sort((a, b) => b.seconds - a.seconds)) shards[shards.indexOf(Math.min(...shards))] += f.seconds; // longest first, to the emptiest runner
  const total = files.reduce((s, f) => s + f.seconds, 0);
  console.log(`\n200 test files, ${total} s in total, 4 runners:  by count ${Math.max(...byCount)} s (${byCount.join(", ")})   by duration ${Math.max(...shards)} s (${shards.join(", ")})`);
  assert.ok(Math.max(...shards) <= Math.ceil(total / 4) + 5);
  assert.ok(Math.max(...byCount) > 1.3 * Math.max(...shards));
}

// ── 4. Flaky tests: each one is rare, together they are not ──
{
  const runs = 10_000, flaky = 10, chance = 0.02; // 10 of 400 tests fail 2% of the time, with no bug
  let red = 0, redWithRetry = 0;
  for (let r = 0; r < runs; r++) {
    let fails = false, failsTwice = false;
    for (let t = 0; t < flaky; t++) { if (random() < chance) { fails = true; if (random() < chance) failsTwice = true; } }
    if (fails) red++;
    if (failsTwice) redWithRetry++;
  }
  console.log(`\n10 flaky tests at 2%:  ${((red / runs) * 100).toFixed(1)}% of builds red without any bug (1 − 0.98¹⁰ = ${((1 - 0.98 ** 10) * 100).toFixed(1)}%)`);
  console.log(`  one automatic retry: ${((redWithRetry / runs) * 100).toFixed(2)}% red. Green again, and the flakiness is now invisible unless retries are counted`);
  assert.ok(Math.abs(red / runs - (1 - 0.98 ** 10)) < 0.015);
  assert.ok(redWithRetry / runs < 0.01);
}

// ── 5. A monorepo: run only what depends on the change ──
{
  const deps: Record<string, string[]> = {
    "packages/utils": [], "packages/db": ["packages/utils"], "packages/auth": ["packages/utils"],
    "apps/api": ["packages/db", "packages/auth"], "apps/worker": ["packages/db"], "apps/admin": ["packages/auth"], "apps/docs": [],
  };
  const affected = (changed: string) => {
    const result = new Set([changed]);
    for (let grew = true; grew;) { grew = false; for (const [p, ds] of Object.entries(deps)) if (!result.has(p) && ds.some((d) => result.has(d))) { result.add(p); grew = true; } }
    return [...result].sort();
  };
  console.log("\nchanged              packages to test");
  for (const c of ["apps/docs", "packages/db", "packages/utils"]) console.log(`  ${c.padEnd(19)}${affected(c).length} of 7: ${affected(c).join(", ")}`);
  assert.deepEqual(affected("packages/db"), ["apps/api", "apps/worker", "packages/db"]);
  assert.equal(affected("packages/utils").length, 6);
}
