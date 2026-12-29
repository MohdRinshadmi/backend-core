/**
 * Latency is a distribution, not a number: averages that hide the tail, percentiles that cannot be averaged,
 * histograms that can be merged, what bucket boundaries cost, fan-out, and a load test that lies.
 * Run: npx tsx 12-monitoring/05-histograms-and-percentiles/code/percentiles.ts
 */
import assert from "node:assert/strict";

let seed = 17;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
const ms = (s: number) => `${Math.round(s * 1000)} ms`;

// ── A histogram as Prometheus keeps it: cumulative bucket counts, mergeable by adding ──
const histogram = (xs: number[], bounds: number[]) => ({ bounds, counts: bounds.map((b) => xs.filter((x) => x <= b).length), total: xs.length });
type H = ReturnType<typeof histogram>;
const merge = (hs: H[]): H => ({ bounds: hs[0].bounds, counts: hs[0].bounds.map((_, i) => hs.reduce((s, h) => s + h.counts[i], 0)), total: hs.reduce((s, h) => s + h.total, 0) });
// histogram_quantile: find the bucket the rank falls into, and assume values are spread evenly inside it
function quantile(q: number, h: H) {
  const rank = q * h.total;
  const i = h.counts.findIndex((c) => c >= rank);
  if (i === -1) return h.bounds.at(-1)!; // above the highest bucket: Prometheus returns the highest bound
  const [lo, below] = i === 0 ? [0, 0] : [h.bounds[i - 1], h.counts[i - 1]];
  return lo + (h.bounds[i] - lo) * ((rank - below) / (h.counts[i] - below));
}

// 1. 97% fast, 3% slow. The average describes no request at all
const latencies = Array.from({ length: 10_000 }, () => (random() < 0.97 ? 0.04 + random() * 0.04 : 1.5 + random() * 1.5));
console.log(`average ${ms(avg(latencies))}   p50 ${ms(pct(latencies, 50))}   p90 ${ms(pct(latencies, 90))}   p99 ${ms(pct(latencies, 99))}   max ${ms(Math.max(...latencies))}`);
assert.ok(avg(latencies) > 2 * pct(latencies, 50) && pct(latencies, 99) > 20 * pct(latencies, 50));

// 2. Four pods. Pod D has long GC pauses: 8% of its requests take a second
const pods = ["A", "B", "C", "D"].map((name) => Array.from({ length: 5000 }, () => (name === "D" && random() < 0.08 ? 0.9 + random() * 0.3 : 0.03 + random() * 0.05)));
const bounds = [0.025, 0.05, 0.1, 0.25, 0.5, 1, 1.5, 2.5];
const avgOfP99 = avg(pods.map((p) => pct(p, 99))), trueP99 = pct(pods.flat(), 99), fromMerged = quantile(0.99, merge(pods.map((p) => histogram(p, bounds))));
console.log(`\np99 per pod: ${pods.map((p, i) => `${"ABCD"[i]} ${ms(pct(p, 99))}`).join(", ")}`);
console.log(`  average of the four p99s: ${ms(avgOfP99)}   true p99 of all requests: ${ms(trueP99)}   from merged histograms: ${ms(fromMerged)}`);
assert.ok(avgOfP99 < trueP99 / 2);
assert.ok(Math.abs(fromMerged - trueP99) < 0.2);

// 3. Bucket boundaries decide the error. And a boundary at the SLO makes "how many were fast enough" exact
{
  const xs = Array.from({ length: 20_000 }, () => 0.05 + random() ** 3 * 0.3); // most between 50 and 100 ms, a tail to 350 ms
  const coarse = histogram(xs, [0.1, 0.5, 1, 2.5]), fine = histogram(xs, [0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 1]);
  const exact = pct(xs, 95);
  console.log(`\np95: exact ${ms(exact)}   coarse buckets ${ms(quantile(0.95, coarse))}   buckets around the range ${ms(quantile(0.95, fine))}`);
  const under300 = xs.filter((x) => x <= 0.3).length / xs.length;
  console.log(`  share under 300 ms (the SLO): exact ${(under300 * 100).toFixed(2)}%. With a bucket at 0.3: ${((fine.counts[4] / fine.total) * 100).toFixed(2)}%, exact as well`);
  assert.ok(Math.abs(quantile(0.95, fine) - exact) < Math.abs(quantile(0.95, coarse) - exact));
  assert.equal(fine.counts[4] / fine.total, under300);
}

// 4. A page calls 20 backends in parallel and waits for all. The page is as slow as the slowest call
{
  const backend = () => (random() < 0.99 ? 0.02 + random() * 0.03 : 0.5 + random() * 0.5); // p99 ≈ 50 ms, then a tail
  const backendP99 = pct(Array.from({ length: 50_000 }, backend), 99);
  const pages = Array.from({ length: 10_000 }, () => Math.max(...Array.from({ length: 20 }, backend)));
  const slowPages = pages.filter((p) => p > backendP99).length / pages.length;
  console.log(`\n20 parallel calls per page: ${(slowPages * 100).toFixed(1)}% of pages are slower than the backends' p99 (1 − 0.99²⁰ = ${((1 - 0.99 ** 20) * 100).toFixed(1)}%)`);
  assert.ok(Math.abs(slowPages - (1 - 0.99 ** 20)) < 0.02);
}

// 5. Coordinated omission: a load test that waits for each answer hardly measures a 2-second stall
{
  const service = (t: number) => (t >= 5 && t < 7 ? 7 - t + 0.01 : 0.01); // 10 ms, but frozen from second 5 to 7
  const closedLoop: number[] = [];
  for (let t = 0; t < 10;) { const d = service(t); closedLoop.push(d); t += d; } // send, wait, send the next one
  const intended: number[] = [];
  for (let k = 0; k < 1000; k++) { const planned = k * 0.01; intended.push(service(planned)); } // one every 10 ms, as users would send them: latency counted from the planned time
  console.log(`\nthe service freezes for 2 s in a 10 s test:  closed-loop tester p99 ${ms(pct(closedLoop, 99))} (${closedLoop.length} requests)   measured from the planned send time p99 ${ms(pct(intended, 99))}`);
  assert.ok(pct(closedLoop, 99) < 0.02 && pct(intended, 99) > 1);
}
