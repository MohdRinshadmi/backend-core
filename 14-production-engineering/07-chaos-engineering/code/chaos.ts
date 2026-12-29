/**
 * A chaos experiment with real HTTP servers: a checkout service calls an optional recommendations service. We state a
 * steady-state hypothesis, inject latency and errors into the dependency for a share of requests, stop automatically
 * when an abort condition is hit, and compare the naive checkout with one that has a timeout and a fallback.
 * Run: npx tsx 14-production-engineering/07-chaos-engineering/code/chaos.ts
 */
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";

const listen = async (s: Server) => { await new Promise<void>((r) => s.listen(0, "127.0.0.1", r)); return `http://127.0.0.1:${(s.address() as AddressInfo).port}`; };
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] ?? 0;

// ── The fault injector sits in the recommendations service (like a sidecar or a chaos proxy would) ──
type Fault = { kind: "none" | "latency" | "error"; ms?: number };
let fault: Fault = { kind: "none" };
const recs = createServer(async (req, res) => {
  const targeted = req.headers["x-chaos"] === "1"; // only requests chosen by the experiment get the fault
  if (targeted && fault.kind === "latency") await sleep(fault.ms!);
  if (targeted && fault.kind === "error") { res.statusCode = 503; return res.end(); }
  await sleep(5);
  res.setHeader("content-type", "application/json").end(JSON.stringify(["mug", "lamp", "poster"]));
});
const recsUrl = await listen(recs);

// ── Two versions of the checkout page ──
async function naiveCheckout(chaos: boolean) {
  const r = await fetch(`${recsUrl}/recs`, { headers: { "x-chaos": chaos ? "1" : "0" } }); // no timeout, no fallback
  if (!r.ok) throw new Error(`recommendations returned ${r.status}`);
  return { items: 2, recommendations: (await r.json()) as string[] };
}
async function resilientCheckout(chaos: boolean) {
  let recommendations: string[] = [];
  try {
    const r = await fetch(`${recsUrl}/recs`, { headers: { "x-chaos": chaos ? "1" : "0" }, signal: AbortSignal.timeout(150) });
    if (r.ok) recommendations = (await r.json()) as string[];
  } catch { /* optional dependency: degrade, count it in metrics, keep going */ }
  return { items: 2, recommendations };
}
const servers: Record<string, string> = {};
for (const [name, handler] of [["naive", naiveCheckout], ["resilient", resilientCheckout]] as const) {
  const s = createServer(async (req, res) => {
    await sleep(10); // the checkout's own work
    try { res.end(JSON.stringify(await handler(req.headers["x-chaos"] === "1"))); } catch { res.statusCode = 500; res.end(); }
  });
  servers[name] = await listen(s);
  (globalThis as any)[`server_${name}`] = s;
}

// ── The experiment runner ──
// Hypothesis: "checkout p99 stays under 400 ms and errors under 1%, even when recommendations misbehave."
// Abort: stop at once if more than 5% of requests fail (after at least 40), to limit the damage to real users.
async function experiment(target: string, f: Fault, share: number) {
  fault = f;
  const latencies: number[] = [];
  let errors = 0, sent = 0, aborted = false, i = 0;
  const total = 200;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (i < total && !aborted) {
      const n = i++;
      const chaos = n % Math.round(1 / share) === 0; // a fixed share of requests is targeted
      const t = performance.now();
      const r = await fetch(`${servers[target]}/checkout`, { headers: { "x-chaos": chaos ? "1" : "0" } });
      await r.arrayBuffer();
      latencies.push(performance.now() - t); sent++;
      if (!r.ok) errors++;
      if (sent >= 40 && errors / sent > 0.05) aborted = true;
    }
  }));
  fault = { kind: "none" };
  const p99 = pct(latencies, 0.99), errRate = errors / sent;
  return { sent, errors, p99, aborted, holds: !aborted && p99 < 400 && errRate < 0.01 };
}

const runs: [string, Fault, number][] = [
  ["steady state (no fault)", { kind: "none" }, 1],
  ["+800 ms latency on 10% of calls", { kind: "latency", ms: 800 }, 0.1],
  ["503 errors on 10% of calls", { kind: "error" }, 0.1],
];
console.log("Hypothesis: checkout p99 < 400 ms and errors < 1% while recommendations misbehave. Abort above 5% errors.\n");
const results: Record<string, Awaited<ReturnType<typeof experiment>>> = {};
for (const target of ["naive", "resilient"]) await experiment(target, { kind: "none" }, 1); // warm up connections and the JIT
for (const target of ["naive", "resilient"]) {
  console.log(`${target === "naive" ? "1. Naive checkout: no timeout, an error from recommendations fails the page" : "2. Resilient checkout: 150 ms timeout, empty recommendations on failure"}`);
  for (const [name, f, share] of runs) {
    const r = (results[`${target}:${name}`] = await experiment(target, f, share));
    const verdict = r.aborted ? "ABORTED" : r.holds ? "holds" : "FAILS";
    console.log(`   ${name.padEnd(34)} ${String(r.sent).padStart(3)} requests, ${String(r.errors).padStart(2)} errors, p99 ${r.p99.toFixed(0).padStart(4)} ms -> ${verdict}`);
  }
  console.log();
}
for (const s of ["naive", "resilient"]) (globalThis as any)[`server_${s}`].close();
recs.close();

assert.ok(results["naive:steady state (no fault)"].holds && results["resilient:steady state (no fault)"].holds);
assert.ok(!results["naive:+800 ms latency on 10% of calls"].holds && results["naive:+800 ms latency on 10% of calls"].p99 > 700);
assert.ok(results["naive:503 errors on 10% of calls"].aborted && results["naive:503 errors on 10% of calls"].sent < 200);
assert.ok(results["resilient:+800 ms latency on 10% of calls"].holds);
assert.ok(results["resilient:503 errors on 10% of calls"].holds && results["resilient:503 errors on 10% of calls"].errors === 0);
console.log("The experiment found two weaknesses (no timeout, no fallback) in a dependency everyone called optional,");
console.log("stopped itself when users started to see errors, and confirmed the fix.");
