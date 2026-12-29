/**
 * What goes wrong when a service starts: connection pools that add up past the database's limit during a rollout,
 * traffic that arrives before initialisation is done, cold caches, and restarts that stampede a recovering dependency.
 * Run: npx tsx 14-production-engineering/03-startup-and-warm-up/code/startup.ts
 */
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

let seed = 5;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 1. Connection pools add up, and rollouts add more ──
const maxConnections = 200; // PostgreSQL max_connections, minus a few reserved for admins
const pods = 20;
console.log(`1. ${pods} pods, database max_connections = ${maxConnections}`);
const scenarios: [string, number, number][] = [
  ["steady state, pool 10", pods, 10],
  ["rolling update, maxSurge 25%, pool 10", pods + Math.ceil(pods * 0.25), 10],
  ["autoscaler at its max of 40 pods, pool 10", 40, 10],
  ["pool sized for the max: 200 / (40 + 25%)", 40 + 10, Math.floor(maxConnections / (40 + 10))],
];
const refused: number[] = [];
for (const [name, n, pool] of scenarios) {
  const wanted = n * pool;
  refused.push(Math.max(0, wanted - maxConnections));
  console.log(`   ${name.padEnd(44)} ${String(n).padStart(2)} pods x ${String(pool).padStart(2)} = ${String(wanted).padStart(3)} connections, ${String(Math.max(0, wanted - maxConnections)).padStart(3)} refused`);
}
assert.deepEqual(refused, [0, 50, 200, 0]);

// ── 2. Traffic before initialisation ──
// The process must connect to the database and load reference data (400 ms) before it can serve.
// A load balancer polls readiness every 100 ms and sends traffic only to instances it believes are ready.
async function startInstance(gateReadiness: boolean) {
  let initialised = false;
  const server = createServer((req, res) => {
    if (req.url === "/ready") { res.statusCode = gateReadiness && !initialised ? 503 : 200; return res.end(); }
    if (!initialised) { res.statusCode = 500; return res.end("db not connected"); }
    res.end("ok");
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r)); // listening early so probes can be answered
  sleep(400).then(() => (initialised = true));
  return { server, port: (server.address() as AddressInfo).port };
}
async function loadBalancer(gateReadiness: boolean) {
  const { server, port } = await startInstance(gateReadiness);
  let routed = false, failed = 0, sent = 0, inFlight: Promise<void> = Promise.resolve();
  const poll = setInterval(() => {
    inFlight = fetch(`http://127.0.0.1:${port}/ready`).then((r) => { routed = r.ok; }, () => { routed = false; });
  }, 100);
  const until = Date.now() + 900;
  while (Date.now() < until) {
    await sleep(10);
    if (!routed) continue;
    sent++;
    if (!(await fetch(`http://127.0.0.1:${port}/`)).ok) failed++;
  }
  clearInterval(poll); await inFlight; server.close(); // let the last probe finish before closing
  return { sent, failed };
}
const noGate = await loadBalancer(false), gate = await loadBalancer(true);
console.log("\n2. A new instance needs 400 ms to connect and load data. Traffic in its first 900 ms:");
console.log(`   readiness says 200 as soon as it listens:  ${noGate.failed} of ${noGate.sent} requests failed`);
console.log(`   readiness says 503 until initialised:      ${gate.failed} of ${gate.sent} requests failed`);
assert.ok(noGate.failed > 5 && gate.failed === 0 && gate.sent > 0);

// ── 3. A cold cache ──
// 500 products, popularity follows a power law. A cache miss costs a 20 ms database query.
const zipf = (() => { const w = Array.from({ length: 500 }, (_, i) => 1 / (i + 1) ** 1.1); const s = w.reduce((a, b) => a + b); let c = 0; return w.map((x) => (c += x / s)); })();
const pick = () => { const r = random(); return zipf.findIndex((c) => c >= r); };
async function serveWithCache(warm: boolean) {
  const cache = new Map<number, string>();
  const dbQuery = async (id: number) => { await sleep(20); return `product ${id}`; };
  if (warm) for (let id = 0; id < 100; id++) cache.set(id, await dbQuery(id)); // preload the hot set before reporting ready
  let misses = 0;
  const server: Server = createServer(async (req, res) => {
    const id = Number(req.url!.slice(1));
    let v = cache.get(id);
    if (v === undefined) { misses++; v = await dbQuery(id); cache.set(id, v); }
    res.end(v);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  const latencies: number[] = [];
  for (let batch = 0; batch < 10; batch++) {
    await Promise.all(Array.from({ length: 20 }, async () => {
      const t = performance.now(); await (await fetch(`http://127.0.0.1:${port}/${pick()}`)).text(); latencies.push(performance.now() - t);
    }));
  }
  server.close();
  latencies.sort((a, b) => a - b);
  return { misses, p50: latencies[Math.floor(latencies.length * 0.5)], p99: latencies[Math.floor(latencies.length * 0.99)] };
}
seed = 5; const cold = await serveWithCache(false);
seed = 5; const warm = await serveWithCache(true);
console.log("\n3. The first 200 requests after start, 500 products, a miss costs a 20 ms query:");
console.log(`   cold cache:                     ${cold.misses} misses, p50 ${cold.p50.toFixed(0)} ms, p99 ${cold.p99.toFixed(0)} ms`);
console.log(`   top 100 preloaded before ready: ${warm.misses} misses, p50 ${warm.p50.toFixed(0)} ms, p99 ${warm.p99.toFixed(0)} ms`);
assert.ok(warm.misses < cold.misses * 0.6);

// ── 4. Everyone restarts at once ──
// The database was down. It comes back at t = 0, but connection setup (TLS, auth) is expensive: it can handle 15 new
// connection attempts per second. With more, it spends the second thrashing and every attempt in it fails.
function reconnect(strategy: "fixed 1 s" | "exponential + full jitter") {
  const n = 50;
  const next = Array.from({ length: n }, () => 0); // all crashed and retry together
  const attempt = Array.from({ length: n }, () => 0);
  const connected = new Set<number>();
  for (let t = 0; t < 120; t++) {
    const now = [...Array(n).keys()].filter((i) => !connected.has(i) && next[i] <= t);
    const ok = now.length <= 15;
    for (const i of now) {
      if (ok) { connected.add(i); continue; }
      attempt[i]++;
      next[i] = t + (strategy === "fixed 1 s" ? 1 : Math.ceil(random() * Math.min(30, 2 ** attempt[i])));
    }
    if (connected.size === n) return t + 1;
  }
  return Infinity;
}
const fixed = reconnect("fixed 1 s"), jitter = reconnect("exponential + full jitter");
console.log("\n4. 50 pods reconnect to a database that accepts at most 15 new connections per second:");
console.log(`   retry every 1 s, all together:   ${fixed === Infinity ? "still down after 120 s" : `all connected after ${fixed} s`}`);
console.log(`   exponential backoff, full jitter: all connected after ${jitter} s`);
assert.equal(fixed, Infinity); assert.ok(jitter < 30);
