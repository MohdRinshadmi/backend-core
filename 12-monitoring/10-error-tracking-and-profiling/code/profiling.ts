/**
 * Errors and performance in production: real errors grouped into issues, a real CPU profile of a slow request,
 * one synchronous handler that blocks every other request, and a memory leak found with the heap sampling profiler.
 * Run: npx tsx 12-monitoring/10-error-tracking-and-profiling/code/profiling.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import { Session } from "node:inspector/promises";
import type { AddressInfo } from "node:net";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";

let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── Four real bugs. Two of them throw exactly the same message ──
class NotFoundError extends Error { constructor(m: string) { super(m); this.name = "NotFoundError"; } }
type Item = { price: number } | undefined;
function loadUser(id: number) { throw new NotFoundError(`User ${id} not found`); }
function priceCart(items: Item[]) { let sum = 0; for (const i of items) sum += (i as { price: number }).price; return sum; }
function applyCoupon(items: Item[]) { return (items[0] as { price: number }).price * 0.9; }
function callPayments(ms: number) { throw new Error(`timeout after ${ms}ms calling payments`); }

function errorGrouping() {
  type Ev = { err: Error; user: string; release: string };
  const events: Ev[] = [];
  const capture = (release: string, user: string, fn: () => unknown) => { try { fn(); } catch (err) { events.push({ err: err as Error, user, release }); } };
  for (const release of ["1.4.0", "1.5.0"]) for (let n = 0; n < 500; n++) {
    const user = `u${Math.floor(random() * 300)}`, r = random();
    if (r < 0.5) capture(release, random() < 0.5 ? "bot-7" : "bot-9", () => loadUser(Math.floor(random() * 1e6))); // a crawler on dead links
    else if (r < 0.75) capture(release, user, () => callPayments(3000 + Math.floor(random() * 80)));
    else if (r < 0.88) { if (release === "1.4.0" || n % 4 === 0) capture(release, user, () => priceCart([{ price: 5 }, undefined])); } // "fixed" in 1.4.1
    else if (release === "1.5.0") capture(release, user, () => applyCoupon([])); // a new bug shipped in 1.5.0
  }
  // The fingerprint: error type + message with variable parts removed + the top in-app frames. Never line numbers
  const normalize = (m: string) => m.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "<uuid>").replace(/\d+/g, "<n>");
  const frames = (e: Error) => (e.stack ?? "").split("\n").slice(1)
    .map((l) => /^\s*at (?:async )?([\w$.]+) \((.*)\)$/.exec(l)).filter((m) => m && !m[2].startsWith("node:") && !m[2].includes("node_modules"))
    .map((m) => m![1]).slice(0, 2);
  const fingerprint = (e: Error) => createHash("sha1").update([e.name, normalize(e.message), ...frames(e)].join("|")).digest("hex").slice(0, 8);
  const count = (key: (e: Error) => string) => new Set(events.map((ev) => key(ev.err))).size;
  const [raw, byMessage, byFingerprint] = [count((e) => e.message), count((e) => e.name + normalize(e.message)), count(fingerprint)];
  console.log(`1. ${events.length} error events from 4 real bugs`);
  console.log(`   grouped by raw message:             ${raw} issues`);
  console.log(`   grouped by message, numbers removed: ${byMessage} issues (two different TypeErrors merged into one)`);
  console.log(`   grouped by fingerprint (+ frames):   ${byFingerprint} issues`);
  assert.ok(raw > 500); assert.equal(byMessage, 3); assert.equal(byFingerprint, 4);

  // Issues across releases: new, regressed, and sorted by users affected rather than by events
  const issues = new Map<string, { title: string; frame: string; events: number; users: Set<string>; first: string; status: string }>();
  const resolvedIn = new Map<string, string>();
  for (const ev of events) {
    const fp = fingerprint(ev.err);
    let is = issues.get(fp);
    if (!is) issues.set(fp, (is = { title: `${ev.err.name}: ${normalize(ev.err.message)}`, frame: frames(ev.err)[0], events: 0, users: new Set(), first: ev.release, status: ev.release === "1.4.0" ? "ongoing" : `new in ${ev.release}` }));
    if (resolvedIn.has(fp) && ev.release > resolvedIn.get(fp)!) { is.status = `regressed in ${ev.release}`; resolvedIn.delete(fp); }
    is.events++; is.users.add(ev.user);
    if (ev.release === "1.4.0" && is.frame === "priceCart") resolvedIn.set(fp, "1.4.1"); // the team marked it resolved in 1.4.1
  }
  const sorted = [...issues.values()].sort((a, b) => b.users.size - a.users.size);
  console.log(`\n   ${"issue".padEnd(66)} ${"thrown in".padEnd(13)} events   users   status`);
  for (const is of sorted) console.log(`   ${is.title.padEnd(66)} ${is.frame.padEnd(13)} ${String(is.events).padStart(6)}   ${String(is.users.size).padStart(5)}   ${is.status}`);
  const notFound = sorted.find((i) => i.frame === "loadUser")!;
  assert.ok(notFound.events > sorted[0].events && notFound.users.size === 2); // most events, fewest users: the crawler
  assert.equal(sorted.find((i) => i.frame === "applyCoupon")!.status, "new in 1.5.0");
  assert.equal(sorted.find((i) => i.frame === "priceCart")!.status, "regressed in 1.5.0");
}

// ── A slow report endpoint ──
function parseFilters(n: number) { let s = 0; for (let i = 0; i < n; i++) s += JSON.parse(`{"page":${i}}`).page; return s; }
function dedupeSlow(ids: number[]) { const out: number[] = []; for (const id of ids) { let seen = false; for (const o of out) if (o === id) { seen = true; break; } if (!seen) out.push(id); } return out; }
function dedupeFast(ids: number[]) { return [...new Set(ids)]; }
function renderRows(ids: number[]) { return ids.map((id) => `<tr><td>${id}</td><td>${(id * 1.07).toFixed(2)}</td></tr>`).join(""); }
function handleReport(dedupe: (ids: number[]) => number[]) {
  const ids = Array.from({ length: 6000 }, () => Math.floor(random() * 4000));
  parseFilters(2000);
  return renderRows(dedupe(ids)).length;
}
const timeIt = (fn: () => unknown, n: number) => { const t = performance.now(); for (let i = 0; i < n; i++) fn(); return (performance.now() - t) / n; };

type ProfileNode = { id: number; callFrame: { functionName: string }; children?: number[] };
async function cpuProfile(session: Session) {
  await session.post("Profiler.enable");
  await session.post("Profiler.setSamplingInterval", { interval: 200 }); // a sample every 200 µs
  await session.post("Profiler.start");
  const slowMs = timeIt(() => handleReport(dedupeSlow), 30);
  const { profile } = await session.post("Profiler.stop");
  // Self time = time the function itself was on top of the stack. Total = self + everything it called
  const nodes = new Map<number, ProfileNode>(profile.nodes.map((n: ProfileNode) => [n.id, n]));
  const self = new Map<number, number>();
  profile.samples!.forEach((id: number, i: number) => self.set(id, (self.get(id) ?? 0) + profile.timeDeltas![i] / 1000));
  const total = (id: number): number => (self.get(id) ?? 0) + (nodes.get(id)!.children ?? []).reduce((s, c) => s + total(c), 0);
  const byName = (name: string, f: (id: number) => number) => [...nodes.values()].filter((n) => n.callFrame.functionName === name).reduce((s, n) => s + f(n.id), 0);
  const req = byName("handleReport", total);
  console.log(`\n2. CPU profile of 30 report requests (${slowMs.toFixed(1)} ms each)`);
  console.log("   function        self ms   total ms   share of the request");
  for (const name of ["handleReport", "dedupeSlow", "renderRows", "parseFilters"]) {
    const [s, t] = [byName(name, (id) => self.get(id) ?? 0), byName(name, total)];
    console.log(`   ${name.padEnd(14)} ${s.toFixed(0).padStart(8)}   ${t.toFixed(0).padStart(8)}   ${((t / req) * 100).toFixed(0).padStart(5)}%`);
  }
  assert.ok(byName("dedupeSlow", total) / req > 0.6, "the profile points at dedupeSlow");
  const fastMs = timeIt(() => handleReport(dedupeFast), 30);
  console.log(`   fix: a Set instead of a nested loop -> ${fastMs.toFixed(1)} ms per request instead of ${slowMs.toFixed(1)} ms`);
  assert.ok(fastMs * 2 < slowMs);
}

async function blockedLoop() {
  const server = http.createServer((req, res) => {
    if (req.url === "/export") { const t = performance.now(); while (performance.now() - t < 200); } // 200 ms of synchronous work
    res.end("ok");
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  const get = (path: string) => new Promise<number>((resolve, reject) => {
    const t = performance.now();
    http.get({ host: "127.0.0.1", port, path, agent: false }, (res) => { res.resume(); res.on("end", () => resolve(performance.now() - t)); }).on("error", reject);
  });
  const delay = monitorEventLoopDelay({ resolution: 5 });
  delay.enable();
  const quiet: number[] = [];
  for (let i = 0; i < 20; i++) quiet.push(await get("/health"));
  const quietP99 = delay.percentile(99) / 1e6;
  delay.reset();
  const elu = performance.eventLoopUtilization();
  const [, ...during] = await Promise.all([get("/export"), get("/health"), get("/health"), get("/health")]); // three health checks arrive with one export
  const busy = performance.eventLoopUtilization(elu).utilization, blockedMax = delay.max / 1e6;
  delay.disable();
  server.close();
  console.log("\n3. One synchronous handler blocks the whole process");
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  console.log(`   /health alone:             median ${median(quiet).toFixed(1).padStart(5)} ms   event loop delay p99 ${quietP99.toFixed(1)} ms`);
  console.log(`   /health next to /export:   median ${median(during).toFixed(0).padStart(5)} ms   event loop delay max ${blockedMax.toFixed(0)} ms, loop busy ${(busy * 100).toFixed(0)}% of the time`);
  assert.ok(Math.min(...during) > 190 && blockedMax > 190 && quietP99 < blockedMax / 2);
}

async function memoryLeak(session: Session) {
  const heapMb = async () => { await session.post("HeapProfiler.collectGarbage"); return process.memoryUsage().heapUsed / 1e6; };
  const leaky = new Map<string, { rows: number[] }>(), bounded = new Map<string, { rows: number[] }>();
  function cacheResponse(cache: Map<string, { rows: number[] }>, key: string, max: number) {
    if (cache.has(key)) return cache.get(key)!;
    const rows = new Array<number>(100);
    for (let i = 0; i < 100; i++) rows[i] = i * 1.5;
    if (cache.size >= max) cache.delete(cache.keys().next().value!); // bounded: evict the oldest
    cache.set(key, { rows });
    return cache.get(key)!;
  }
  const keyFor = (i: number) => `/products?page=2&session=${i}`; // a session id in the key: every request is a miss
  await session.post("HeapProfiler.enable");
  let before = await heapMb();
  await session.post("HeapProfiler.startSampling", { samplingInterval: 4096 });
  for (let i = 0; i < 20_000; i++) cacheResponse(leaky, keyFor(i), Infinity);
  const leakGrowth = (await heapMb()) - before;
  const { profile } = await session.post("HeapProfiler.stopSampling"); // objects still alive, with the function that allocated them
  type HeapNode = { callFrame: { functionName: string }; selfSize: number; children: HeapNode[] };
  const live = new Map<string, number>();
  const walk = (n: HeapNode) => { live.set(n.callFrame.functionName, (live.get(n.callFrame.functionName) ?? 0) + n.selfSize); n.children.forEach(walk); };
  walk(profile.head as HeapNode);
  const top = [...live].filter(([name]) => /^[a-z]/i.test(name)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  before = await heapMb();
  for (let i = 0; i < 20_000; i++) cacheResponse(bounded, keyFor(i), 1000);
  const boundedGrowth = (await heapMb()) - before;
  console.log("\n4. A cache with no limit, 20,000 requests");
  console.log(`   heap growth after GC: unbounded +${leakGrowth.toFixed(1)} MB (${leaky.size.toLocaleString("en")} entries), bounded +${boundedGrowth.toFixed(1)} MB (${bounded.size} entries)`);
  console.log(`   heap sampling, live memory by allocating function: ${top.map(([n, b]) => `${n} ${(b / 1e6).toFixed(1)} MB`).join(", ")}`);
  assert.ok(leakGrowth > 10 && boundedGrowth < 2);
  assert.equal(top[0][0], "cacheResponse");
}

async function main() {
  errorGrouping();
  const session = new Session();
  session.connect();
  await cpuProfile(session);
  await blockedLoop();
  await memoryLeak(session);
  session.disconnect();
}
await main();
