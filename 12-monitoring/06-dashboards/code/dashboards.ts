/**
 * What belongs on a dashboard, and how graphs lie: RED per route instead of one total,
 * USE for a connection pool where waiting explodes near 100%, and a spike that disappears when zoomed out.
 * Run: npx tsx 12-monitoring/06-dashboards/code/dashboards.ts
 */
import assert from "node:assert/strict";

let seed = 23;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const exp = (mean: number) => -Math.log(1 - random()) * mean;
const pct = (xs: number[], p: number) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] ?? 0; };

// ── 1. RED: Rate, Errors, Duration — per route. The total hides the route that hurts ──
type Req = { route: string; error: boolean; ms: number };
const mix: [string, number, number, number][] = [["/products", 0.7, 0.003, 40], ["/search", 0.2, 0.003, 90], ["/cart", 0.08, 0.003, 60], ["/checkout", 0.02, 0.09, 300]]; // share, error rate, typical ms
const reqs: Req[] = Array.from({ length: 120_000 }, () => {
  let r = random(), m = mix[0];
  for (const x of mix) { if ((r -= x[1]) < 0) { m = x; break; } }
  return { route: m[0], error: random() < m[2], ms: exp(m[3]) };
});
const red = (rs: Req[]) => ({ rate: rs.length / 600, errors: (rs.filter((r) => r.error).length / rs.length) * 100, p50: pct(rs.map((r) => r.ms), 50), p99: pct(rs.map((r) => r.ms), 99) });
console.log("route        req/s    errors    p50      p99");
const rows = [["all routes", reqs], ...mix.map(([route]) => [route, reqs.filter((r) => r.route === route)])] as [string, Req[]][];
for (const [name, rs] of rows) { const x = red(rs); console.log(`  ${name.padEnd(11)}${x.rate.toFixed(0).padStart(5)}    ${x.errors.toFixed(2).padStart(5)}%   ${x.p50.toFixed(0).padStart(4)} ms  ${x.p99.toFixed(0).padStart(5)} ms`); }
const total = red(reqs).errors, checkout = red(reqs.filter((r) => r.route === "/checkout")).errors;
assert.ok(total < 1 && checkout > 7, "under 1% in total, but one route in ten fails at checkout");

// ── 2. USE: Utilization, Saturation, Errors — for a pool of 10 database connections, 20 ms per query ──
function pool(utilization: number) {
  const SIZE = 10, SERVICE = 20, rate = (utilization * SIZE) / SERVICE; // arrivals per ms
  const freeAt = new Array<number>(SIZE).fill(0), waits: number[] = [];
  let t = 0, timeouts = 0;
  for (let i = 0; i < 200_000; i++) {
    t += exp(1 / rate);
    const c = freeAt.indexOf(Math.min(...freeAt));
    const wait = Math.max(0, freeAt[c] - t);
    if (wait > 1000) { timeouts++; continue; } // gives up after 1 s waiting for a connection: an error
    waits.push(wait);
    freeAt[c] = t + wait + exp(SERVICE);
  }
  return { avg: waits.reduce((s, w) => s + w, 0) / waits.length, p99: pct(waits, 99), timeouts };
}
console.log("\npool of 10 connections    average wait   p99 wait   timeouts");
const results = [0.5, 0.7, 0.85, 0.95, 0.99, 1.05].map((u) => { // 105%: more work arrives than the pool can do
  const r = pool(u);
  console.log(`  utilization ${(u * 100).toFixed(0).padStart(3)}%        ${r.avg.toFixed(1).padStart(7)} ms  ${r.p99.toFixed(0).padStart(6)} ms   ${String(r.timeouts).padStart(7)}`);
  return r;
});
assert.ok(results[0].avg < 1 && results[3].avg > 10 * results[1].avg, "waiting grows slowly, then explodes near 100%");
assert.ok(results[5].timeouts > 1000 && results[4].timeouts === 0, "past 100%, the queue grows until requests give up");

// ── 3. The same hour, drawn with different steps. A 30-second spike to 40% errors ──
const perSecond = Array.from({ length: 3600 }, (_, s) => (s >= 1800 && s < 1830 ? 40 : 0.2)); // error % each second
const peak = (step: number, how: "avg" | "max") => {
  const points: number[] = [];
  for (let i = 0; i < perSecond.length; i += step) {
    const w = perSecond.slice(i, i + step);
    points.push(how === "avg" ? w.reduce((a, b) => a + b, 0) / w.length : Math.max(...w));
  }
  return Math.max(...points);
};
console.log("\nhighest point on the graph of the error %, by graph step:");
const steps: [string, number][] = [["10 s (last hour)", 10], ["1 min (last 6 h)", 60], ["5 min (last day)", 300], ["30 min (last week)", 1800]];
const peaks = steps.map(([name, step]) => { const p = peak(step, "avg"); console.log(`  step ${name.padEnd(20)} ${p.toFixed(1).padStart(5)}%${p < 2 ? "   ← looks like nothing happened" : ""}`); return p; });
console.log(`  same week view, max instead of average per step: ${peak(1800, "max").toFixed(1)}%`);
assert.ok(peaks[0] >= 39 && peaks[3] < 1);
assert.equal(peak(1800, "max"), 40);
