/**
 * Which algorithm copes with a slow server, why fast failures attract traffic, and a small real balancer.
 * Run: npx tsx 07-performance-scalability/06-load-balancing/code/balancer.ts
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

let seed = 7;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 2 ** 32; };
const exponential = (mean: number) => -Math.log(random()) * mean;
const percentile = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.ceil((p / 100) * v.length) - 1];

// ── 1. Simulation: four servers, each handles one request at a time. Server 3 is three times slower. ─
type Server = { speed: number; freeAt: number; open: number[]; failing?: boolean; served: number };
type Choose = (s: Server[], i: number) => number;
const fewest = (s: Server[], candidates: number[]) => candidates.reduce((a, b) => (s[b].open.length < s[a].open.length ? b : a));
const algorithms: Record<string, Choose> = {
  "round robin": (s, i) => i % s.length,
  "random": (s) => Math.floor(random() * s.length),
  "power of two choices": (s) => { // two different servers
    const a = Math.floor(random() * s.length), b = (a + 1 + Math.floor(random() * (s.length - 1))) % s.length;
    return fewest(s, [a, b]);
  },
  "least connections": (s) => { // ties are decided by chance, or the first server would always win
    const min = Math.min(...s.map((x) => x.open.length)), best = s.flatMap((x, i) => (x.open.length === min ? [i] : []));
    return best[Math.floor(random() * best.length)];
  },
};
function simulate(choose: Choose, speeds: number[], o: { gap: number; n: number; failing?: number }) {
  const servers: Server[] = speeds.map((speed, i) => ({ speed, freeAt: 0, open: [], served: 0, failing: i === o.failing }));
  const times: number[] = [];
  let now = 0, errors = 0;
  for (let i = 0; i < o.n; i++) {
    now += exponential(o.gap);
    for (const s of servers) while (s.open.length && s.open[0] <= now) s.open.shift(); // these are finished
    const s = servers[choose(servers, i)];
    s.served++;
    const work = s.failing ? 0.1 : exponential(10) / s.speed; // failing is quick
    if (s.failing) errors++;
    s.freeAt = Math.max(now, s.freeAt) + work;
    s.open.push(s.freeAt);
    times.push(s.freeAt - now);
  }
  return { p50: percentile(times, 50), p99: percentile(times, 99), shares: servers.map((s) => Math.round((s.served / o.n) * 100)), errors: errors / o.n };
}
console.log("four servers, the last one three times slower, 60% of the total capacity in use:");
const results: Record<string, ReturnType<typeof simulate>> = {};
for (const [name, choose] of Object.entries(algorithms)) {
  const r = (results[name] = simulate(choose, [1, 1, 1, 1 / 3], { gap: 10 / (3.333 * 0.6), n: 40_000 }));
  console.log(`  ${name.padEnd(21)} p50 ${r.p50.toFixed(0).padStart(5)} ms   p99 ${r.p99.toFixed(0).padStart(7)} ms   shares ${r.shares.join(" / ")}%`);
}
assert.ok(results["round robin"].p99 > 10 * results["least connections"].p99); // its queue grows without end
assert.ok(results["power of two choices"].p99 < 3 * results["least connections"].p99); // nearly as good
assert.ok(results["least connections"].shares[3] < 20);

// The trap: the last server answers everything with an error, at once
const trap = simulate(algorithms["least connections"], [1, 1, 1, 1], { gap: 4, n: 40_000, failing: 3 });
const fair = simulate(algorithms["round robin"], [1, 1, 1, 1], { gap: 4, n: 40_000, failing: 3 });
console.log(`\none server fails immediately: least connections sends it ${trap.shares[3]}% of the traffic, round robin ${fair.shares[3]}%`);
assert.ok(trap.errors > fair.errors + 0.1);

// ── 2. A real balancer with active and passive checks ───────────────────
type Backend = { name: string; port: number; ready: boolean; bad: boolean; open: number; failures: number; excluded: boolean; hits: number; server: http.Server };
async function backend(name: string): Promise<Backend> {
  const b: Backend = { name, port: 0, ready: true, bad: false, open: 0, failures: 0, excluded: false, hits: 0, server: null as unknown as http.Server };
  b.server = http.createServer((req, res) => {
    if (req.url === "/ready") { res.statusCode = b.ready ? 200 : 503; return res.end(); }
    b.hits++;
    res.statusCode = b.bad ? 500 : 200;
    res.end(`${b.name} for ${req.headers["x-forwarded-for"]}`);
  });
  await new Promise<void>((r) => b.server.listen(0, r));
  b.port = (b.server.address() as AddressInfo).port;
  return b;
}
const backends = await Promise.all(["one", "two", "three"].map(backend));
const healthy = new Set(backends);
async function activeCheck() {
  await Promise.all(backends.map(async (b) => {
    const ok = await fetch(`http://127.0.0.1:${b.port}/ready`).then((r) => r.ok, () => false);
    if (ok) healthy.add(b); else healthy.delete(b);
  }));
}
let turn = 0;
function pick(not?: Backend) {
  const usable = backends.filter((b) => healthy.has(b) && !b.excluded && b !== not);
  const list = usable.length ? usable : backends; // panic mode: better all of them than none
  const min = Math.min(...list.map((b) => b.open)), best = list.filter((b) => b.open === min);
  return best[turn++ % best.length];
}
const proxy = http.createServer((req, res) => {
  const attempt = (b: Backend, retry: boolean) => {
    b.open++;
    const done = (ok: boolean) => {
      b.open--;
      b.failures = ok ? 0 : b.failures + 1;
      if (b.failures >= 3) b.excluded = true; // passive check. A real one lets it try again later.
    };
    const again = () => retry && (req.method === "GET" || req.method === "HEAD"); // only what may safely be repeated
    const up = http.request({ port: b.port, path: req.url, method: req.method, headers: { ...req.headers, "x-forwarded-for": req.socket.remoteAddress } }, (r) => {
      const ok = r.statusCode! < 500;
      done(ok);
      if (!ok && again()) { r.resume(); return attempt(pick(b), false); }
      res.writeHead(r.statusCode!, r.headers);
      r.pipe(res);
    });
    up.on("error", () => { done(false); if (again()) return attempt(pick(b), false); if (!res.headersSent) res.writeHead(502); res.end(); });
    req.pipe(up);
  };
  attempt(pick(), true);
});
await new Promise<void>((r) => proxy.listen(0, r));
const url = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}/`;
async function send(n: number, method = "GET") {
  for (const b of backends) b.hits = 0;
  const codes: number[] = [];
  for (let i = 0; i < n; i++) { const r = await fetch(url, { method }); await r.text(); codes.push(r.status); }
  return { ok: codes.filter((c) => c === 200).length, hits: backends.map((b) => b.hits) };
}
console.log("\na real balancer with three servers, 12 requests each time:");
const all = await send(12);
console.log("  all healthy:            ", all);
assert.deepEqual(all, { ok: 12, hits: [4, 4, 4] });

backends[1].ready = false; // wants to be replaced. It is still running and finishes what it has.
await activeCheck();
const two = await send(12);
console.log("  two is not ready:       ", two);
assert.deepEqual(two, { ok: 12, hits: [6, 0, 6] });

backends[1].ready = true;
backends[0].bad = true; // /ready still says yes, but every request fails
await activeCheck();
const bad = await send(12);
console.log("  one returns only errors:", bad, "← taken out after three failures, and no user noticed");
assert.equal(bad.ok, 12);
assert.equal(bad.hits[0], 3);

backends[1].server.close(); backends[1].server.closeAllConnections(); // crashed without warning
const crashed = await send(12);
console.log("  two has crashed:        ", crashed);
assert.equal(crashed.ok, 12);
for (const s of [proxy, ...backends.map((b) => b.server)]) { s.close(); s.closeAllConnections(); }
