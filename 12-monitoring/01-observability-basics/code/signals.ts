/**
 * One incident seen through four lenses: metrics say THAT something is wrong, traces say WHERE,
 * wide events say for WHOM and WHY. And each signal has a different price.
 * Run: npx tsx 12-monitoring/01-observability-basics/code/signals.ts
 */
import assert from "node:assert/strict";

let seed = 21;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)];
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))] ?? 0;

// ── A service for 10 minutes. From minute 5, version v2 runs on 10% of pods. v2 loads large carts with a slow query ──
type Event = { minute: number; endpoint: string; status: number; ms: number; version: string; tenant: string; region: string; cartSize: string; spans: [string, number][] };
const events: Event[] = [];
for (let i = 0; i < 30_000; i++) {
  const minute = Math.floor(i / 3000);
  const endpoint = pick(["/products", "/products", "/products", "/cart", "/checkout"]);
  const version = minute >= 5 && random() < 0.1 ? "v2" : "v1";
  const cartSize = random() < 0.3 ? "large" : "small";
  const auth = 2 + random() * 3, payment = endpoint === "/checkout" ? 60 + random() * 40 : 0;
  const cart = endpoint === "/products" ? 0 : version === "v2" && cartSize === "large" ? 1800 + random() * 400 : 10 + random() * 20;
  const spans: [string, number][] = [["auth", auth], ["db: load cart", cart], ["payment API", payment]].filter(([, ms]) => (ms as number) > 0) as [string, number][];
  events.push({ minute, endpoint, status: cart > 1000 && random() < 0.2 ? 504 : 200, ms: spans.reduce((s, [, ms]) => s + ms, 0) + 5,
    version, tenant: pick(["acme", "globex", "initech", "umbrella", "hooli"]), region: pick(["eu", "us"]), cartSize, spans });
}

// 1. Metrics: a few numbers per endpoint and minute. Cheap, fast, and they show THAT something is wrong
console.log("metrics: p99 of /checkout per minute (ms)");
const p99s = Array.from({ length: 10 }, (_, m) => Math.round(pct(events.filter((e) => e.minute === m && e.endpoint === "/checkout").map((e) => e.ms), 99)));
console.log("  " + p99s.map((v, m) => `${m}:${v}`).join("  "));
assert.ok(p99s[7] > 5 * p99s[2]);
console.log("  → something is wrong since minute 5. For everyone? Which part? The metric cannot say: it has no tenant, no version");

// 2. A trace of one slow request: WHERE the time went
const slow = events.find((e) => e.ms > 1500)!;
console.log(`\ntrace of one slow ${slow.endpoint} request (${Math.round(slow.ms)} ms):`);
let start = 0;
for (const [name, ms] of slow.spans) {
  const bar = " ".repeat(Math.round(start / 50)) + "█".repeat(Math.max(1, Math.round(ms / 50)));
  console.log(`  ${name.padEnd(15)}${String(Math.round(ms)).padStart(5)} ms  ${bar}`);
  start += ms;
}
assert.equal([...slow.spans].sort((a, b) => b[1] - a[1])[0][0], "db: load cart");

// 3. Wide events: one rich record per request. Ask any question afterwards: which values are over-represented among slow ones?
const slowOnes = events.filter((e) => e.ms > 1000), all = events.filter((e) => e.minute >= 5);
const dims = ["endpoint", "version", "tenant", "region", "cartSize"] as const;
const suspects = dims.flatMap((d) => [...new Set(all.map((e) => e[d]))].map((value) => {
  const inSlow = slowOnes.filter((e) => e[d] === value).length / slowOnes.length, inAll = all.filter((e) => e[d] === value).length / all.length;
  return { field: `${d}=${value}`, inSlow, inAll, lift: inSlow - inAll };
})).sort((a, b) => b.lift - a.lift);
console.log(`\nwide events: ${slowOnes.length} requests over 1 s, compared with all requests since minute 5`);
console.log("  field                    among slow   among all");
for (const s of suspects.slice(0, 4)) console.log(`  ${s.field.padEnd(24)} ${(s.inSlow * 100).toFixed(0).padStart(6)}%    ${(s.inAll * 100).toFixed(0).padStart(6)}%`);
assert.deepEqual(suspects.slice(0, 2).map((s) => s.field).sort(), ["cartSize=large", "version=v2"]);
console.log("  → only v2, only large carts, every tenant and region. Roll back v2, then fix the query");

// 4. The price of each signal for these 10 minutes
const metricBytes = 3 * 10 * 12 * 16; // 3 endpoints × 10 minutes × ~12 series (count, sum, buckets) × 16 bytes per sample
const logBytes = events.reduce((s, e) => s + JSON.stringify({ ...e, spans: undefined }).length + 1, 0);
const traceBytes = events.reduce((s, e) => s + e.spans.length * 250, 0) * 0.1; // ~250 bytes per span, 10% sampled
console.log(`\nstorage for 10 minutes and 30,000 requests: metrics ${(metricBytes / 1024).toFixed(1)} KB, logs ${(logBytes / 1024 / 1024).toFixed(1)} MB, traces (10% sampled) ${(traceBytes / 1024 / 1024).toFixed(1)} MB`);
assert.ok(metricBytes * 100 < logBytes);
