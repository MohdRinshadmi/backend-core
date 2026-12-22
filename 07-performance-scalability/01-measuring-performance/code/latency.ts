/**
 * What averages hide, what load does to waiting, and what load tests leave out. All simulated, with a seed.
 * Run: npx tsx 07-performance-scalability/01-measuring-performance/code/latency.ts
 */
import assert from "node:assert/strict";
import { createHistogram } from "node:perf_hooks";

let seed = 42;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 2 ** 32; };
const exponential = (mean: number) => -Math.log(random()) * mean;
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const percentile = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.max(0, Math.ceil((p / 100) * v.length) - 1)];
const r = (n: number) => Math.round(n * 10) / 10;

// 1. The example from the lesson
const ten = [10, 10, 11, 12, 12, 13, 14, 15, 16, 900];
assert.deepEqual([r(mean(ten)), percentile(ten, 50), percentile(ten, 90), percentile(ten, 99)], [101.3, 12, 16, 900]);
console.log("mean 101 ms, although nine of ten requests took at most 16 ms");

// 2. Percentiles of several servers cannot be averaged. Histograms can be merged.
const quiet = Array.from({ length: 10_000 }, () => 5 + exponential(5)), ill = Array.from({ length: 200 }, () => 200 + exponential(300));
const truth = percentile([...quiet, ...ill], 99);
const averaged = (percentile(quiet, 99) + percentile(ill, 99)) / 2;
const h1 = createHistogram(), h2 = createHistogram();
for (const v of quiet) h1.record(Math.ceil(v * 1000));
for (const v of ill) h2.record(Math.ceil(v * 1000));
h1.add(h2); // merged
console.log(`p99 of both servers: ${r(truth)} ms | average of the two p99: ${r(averaged)} ms | merged histograms: ${r(h1.percentile(99) / 1000)} ms`);
assert.ok(Math.abs(h1.percentile(99) / 1000 - truth) / truth < 0.02);
assert.ok(Math.abs(averaged - truth) / truth > 0.15);

// 3. One page, many calls
console.log("\ncalls per page   pages with at least one slow call (1% each)");
for (const calls of [1, 10, 30, 100]) {
  const pages = 20_000;
  let slow = 0;
  for (let i = 0; i < pages; i++) { let hit = false; for (let c = 0; c < calls; c++) if (random() < 0.01) hit = true; if (hit) slow++; }
  const theory = 1 - 0.99 ** calls;
  console.log(`${String(calls).padStart(8)}         ${r((slow / pages) * 100)}%  (calculated ${r(theory * 100)}%)`);
  assert.ok(Math.abs(slow / pages - theory) < 0.015);
}

// 4. Utilisation: one worker, 10 ms per request, requests arrive at random
console.log("\nutilisation   mean response   1/(1-u)   in the system   Little: rate x time");
for (const u of [0.5, 0.8, 0.9]) {
  const service = 10, gap = service / u, n = 400_000;
  let now = 0, free = 0, total = 0;
  for (let i = 0; i < n; i++) {
    now += exponential(gap);
    free = Math.max(now, free) + exponential(service);
    total += free - now;
  }
  const w = total / n;
  const inSystem = total / Math.max(now, free); // the average over time of how many are there
  console.log(`${(u * 100).toFixed(0).padStart(6)}%        ${r(w).toFixed(1).padStart(6)} ms       ${r(service / (1 - u)).toFixed(0).padStart(4)} ms   ${inSystem.toFixed(2).padStart(8)}        ${((n / now) * w).toFixed(2)}`);
  assert.ok(Math.abs(w - service / (1 - u)) / w < 0.12);
  assert.ok(Math.abs(inSystem - (n / now) * w) / inSystem < 0.01);
}

// 5. Coordinated omission: a server answers in 1 ms, but hangs for 10 seconds once in 100 seconds
const HANG = { from: 50_000, to: 60_000 }, END = 100_000;
const answerAt = (arrival: number) => (arrival >= HANG.from && arrival < HANG.to ? HANG.to + 1 : arrival + 1);
const closed: number[] = []; // sends, waits for the answer, then sends the next after 10 ms
for (let t = 0; t < END; ) { const end = answerAt(t); closed.push(end - t); t = Math.max(t + 10, end); }
const open: number[] = []; // sends every 10 ms, whatever happens
for (let t = 0; t < END; t += 10) open.push(answerAt(t) - t);
console.log(`\nthe same server, hanging for 10% of the time:`);
console.log(`  tool that waits for answers: ${closed.length} requests, p99 ${percentile(closed, 99)} ms`);
console.log(`  tool with a fixed rate:      ${open.length} requests, p99 ${percentile(open, 99)} ms`);
assert.equal(percentile(closed, 99), 1); // "everything is fine"
assert.ok(percentile(open, 99) > 8_000);

// 6. Sizing a pool, and where to begin
assert.equal(500 * 0.02, 10); // 500 requests/s holding a connection for 20 ms
const speedUp = (part: number, faster: number) => 1 / (1 - part + part / faster);
console.log(`\nten times faster JavaScript (10% of the time): ${speedUp(0.1, 10).toFixed(2)}x | queries twice as fast (70%): ${speedUp(0.7, 2).toFixed(2)}x`);
assert.ok(speedUp(0.7, 2) > speedUp(0.1, Infinity));
