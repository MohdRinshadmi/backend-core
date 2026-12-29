/**
 * Capacity planning from measurements: what one instance can really do (a real server under rising concurrency), why
 * latency explodes near 100% utilisation, headroom for losing a zone, and forecasting when to order more.
 * Run: npx tsx 14-production-engineering/05-capacity-planning/code/capacity.ts
 */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

let seed = 9;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))];

// ── 1. Measure one instance: a real server doing 2 ms of CPU work per request ──
const server = createServer((_req, res) => {
  const end = performance.now() + 2;
  let x = 0; while (performance.now() < end) x++; // CPU-bound work on the event loop
  res.end(String(x));
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
async function loadTest(concurrency: number, ms: number) {
  const latencies: number[] = [];
  const until = performance.now() + ms;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (performance.now() < until) { const t = performance.now(); await (await fetch(url)).text(); latencies.push(performance.now() - t); }
  }));
  return { rps: latencies.length / (ms / 1000), p99: pct(latencies, 0.99) };
}
await loadTest(4, 300); // warm up
console.log("1. Load test of one instance (2 ms of CPU per request), concurrency raised step by step:");
const steps: { c: number; rps: number; p99: number }[] = [];
for (const c of [1, 2, 4, 8, 16, 32]) {
  const r = await loadTest(c, 700);
  steps.push({ c, ...r });
  console.log(`   ${String(c).padStart(2)} concurrent: ${r.rps.toFixed(0).padStart(4)} req/s, p99 ${r.p99.toFixed(1).padStart(5)} ms`);
}
server.close();
const peak = Math.max(...steps.map((s) => s.rps));
console.log(`   throughput stops growing near ${peak.toFixed(0)} req/s while p99 keeps rising: past the knee, more load only adds queueing.`);
assert.ok(steps.at(-1)!.p99 > 4 * steps[0].p99, "latency must rise with concurrency");
assert.ok(steps.at(-1)!.rps < steps[0].rps * 3, "throughput of one event loop cannot grow without limit");

// ── 2. Utilisation and waiting: a queue with one server ──
// Requests arrive at random (Poisson), each takes 10 ms on average (exponential). Simulated, 500,000 requests per row.
const exp = (mean: number) => -Math.log(1 - random()) * mean;
function queue(utilisation: number) {
  const service = 10, gap = service / utilisation;
  let t = 0, freeAt = 0;
  const lat: number[] = [];
  for (let i = 0; i < 500_000; i++) {
    t += exp(gap);
    const start = Math.max(t, freeAt);
    freeAt = start + exp(service);
    lat.push(freeAt - t);
  }
  return { mean: lat.reduce((a, b) => a + b) / lat.length, p99: pct(lat, 0.99) };
}
console.log("\n2. One server, 10 ms per request on average, random arrivals:");
const q: Record<number, { mean: number; p99: number }> = {};
for (const u of [0.5, 0.7, 0.8, 0.9, 0.95]) {
  q[u] = queue(u);
  console.log(`   utilisation ${String(u * 100).padStart(2)}%: mean ${q[u].mean.toFixed(0).padStart(3)} ms, p99 ${q[u].p99.toFixed(0).padStart(4)} ms   (theory, mean = 10 / (1 - u): ${(10 / (1 - u)).toFixed(0)} ms)`);
}
assert.ok(q[0.95].p99 > 6 * q[0.5].p99);
assert.ok(Math.abs(q[0.9].mean - 100) < 15);

// ── 3. Headroom for losing a zone ──
// Peak 6,000 req/s. Load tests show one instance meets the latency target up to 100 req/s. Three zones.
const peakRps = 6000, perInstance = 100, zones = 3;
const needed = peakRps / perInstance;
const plans = { "just enough for peak": needed, "survive losing 1 of 3 zones": Math.ceil(needed * zones / (zones - 1) / zones) * zones };
console.log(`\n3. Peak ${peakRps.toLocaleString("en-US")} req/s, ${perInstance} req/s per instance, ${zones} zones. One zone fails at peak:`);
const lost: Record<string, number> = {};
for (const [name, n] of Object.entries(plans)) {
  const left = (n / zones) * (zones - 1);
  lost[name] = Math.max(0, peakRps - left * perInstance);
  console.log(`   ${name.padEnd(30)} ${String(n).padStart(3)} instances -> ${left} left, ${lost[name].toLocaleString("en-US")} req/s over capacity`);
}
assert.equal(lost["just enough for peak"], 2000); assert.equal(lost["survive losing 1 of 3 zones"], 0);

// ── 4. Forecast: when do we run out? ──
// 18 months of monthly peak traffic, growing about 6% per month with noise. The database tops out at 9,000 req/s,
// and a bigger one takes 3 months to plan, test and migrate.
const history = Array.from({ length: 18 }, (_, m) => 2000 * 1.06 ** m * (0.93 + random() * 0.14));
const logs = history.map(Math.log);
const n = logs.length, xm = (n - 1) / 2, ym = logs.reduce((a, b) => a + b) / n;
const slope = logs.reduce((s, y, x) => s + (x - xm) * (y - ym), 0) / logs.reduce((s, _, x) => s + (x - xm) ** 2, 0);
const intercept = ym - slope * xm;
const forecast = (month: number) => Math.exp(intercept + slope * month);
const limit = 9000, leadTime = 3;
let runOut = n; while (forecast(runOut) < limit) runOut++;
const linearSlope = (history[n - 1] - history[0]) / (n - 1);
let runOutLinear = n; while (history[n - 1] + linearSlope * (runOutLinear - (n - 1)) < limit) runOutLinear++;
console.log(`\n4. 18 months of peaks (latest ${history[n - 1].toFixed(0)} req/s), fitted growth ${((Math.exp(slope) - 1) * 100).toFixed(1)}% per month:`);
console.log(`   exponential fit reaches ${limit.toLocaleString("en-US")} req/s in month ${runOut}: start the ${leadTime}-month upgrade by month ${runOut - leadTime}, ${runOut - leadTime - n} months from now`);
console.log(`   a straight line would say month ${runOutLinear}: ${runOutLinear - runOut} months too late`);
assert.ok(Math.abs(Math.exp(slope) - 1.06) < 0.02);
assert.ok(runOutLinear > runOut);
