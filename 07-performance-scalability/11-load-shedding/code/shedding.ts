/**
 * Overload with and without an end to the queue. What counts are answers that arrive in time.
 * Run: npx tsx 07-performance-scalability/11-load-shedding/code/shedding.ts
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

let seed = 11;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 2 ** 32; };

// ── 1. Simulation: 1,000 requests/s can be handled, and clients wait for one second ─
const CAPACITY = 1000, PATIENCE = 1;
type Request = { at: number; priority: number };
type Policy = { max: number; newestFirst?: boolean; skipExpired?: boolean; byPriority?: boolean };
function simulate(load: (second: number) => number, seconds: number, p: Policy) {
  const queue: Request[] = [];
  const good = Array(seconds).fill(0) as number[];
  const byPriority = [0, 0, 0, 0].map(() => ({ came: 0, good: 0 }));
  let worked = 0, longest = 0, next = 0;
  for (let i = 0; i < seconds * CAPACITY; i++) { // one step: the time for one request
    const t = i / CAPACITY;
    for (next += load(t) / CAPACITY; next >= 1; next--) {
      const r = { at: t, priority: Math.floor(random() * 4) }; // 0 is the most important
      byPriority[r.priority].came++;
      const room = p.byPriority ? p.max * [1, 0.75, 0.5, 0.25][r.priority] : p.max;
      if (queue.length < room) queue.push(r); // otherwise: 503, costs nothing
    }
    longest = Math.max(longest, queue.length);
    let r = p.newestFirst ? queue.pop() : queue.shift();
    while (r && p.skipExpired && t - r.at > PATIENCE) r = p.newestFirst ? queue.pop() : queue.shift(); // nobody is waiting any more
    if (!r) continue;
    worked++;
    if (t - r.at <= PATIENCE) { good[Math.floor(t)]++; byPriority[r.priority].good++; }
  }
  return { good, longest, worked, byPriority };
}
const peak = (t: number) => (t >= 5 && t < 25 ? 1300 : 700); // 30% too much for 20 seconds
const bar = (good: number[]) => good.map((g) => " ▁▂▃▄▅▆▇█"[Math.round((g / CAPACITY) * 8)]).join("");
console.log("useful answers per second. The load is 70%, from second 5 to 25 it is 130%, then 70% again:");
const runs: Record<string, ReturnType<typeof simulate>> = {};
for (const [name, p] of [["unlimited queue", { max: Infinity }], ["at most 200", { max: 200 }], ["unlimited, newest first", { max: Infinity, newestFirst: true }]] as [string, Policy][]) {
  const r = (runs[name] = simulate(peak, 50, p));
  console.log(`  ${name.padEnd(24)} |${bar(r.good)}| second 24: ${String(r.good[24]).padStart(4)}   longest queue ${r.longest}`);
}
const u = runs["unlimited queue"], s = runs["at most 200"];
assert.equal(u.good[24], 0); // works at full power, and all of it is useless
assert.ok(s.good[24] >= 990);
assert.ok(u.good[30] === 0 && s.good[30] >= 690); // the peak has been over for five seconds
assert.ok(runs["unlimited, newest first"].good[24] >= 990);
const down = u.good.filter((g) => g === 0).length;
console.log(`  without a limit, the service was useless for ${down} seconds because of a peak of 20`);
assert.ok(down > 20);

// ── 2. Goodput against load ─────────────────────────────────────────────
console.log("\nload      unlimited   short queue");
for (const load of [50, 90, 110, 200, 300]) {
  const at = (p: Policy) => { const g = simulate(() => load * 10, 30, p).good.slice(15); return g.reduce((a, b) => a + b, 0) / g.length; };
  const a = at({ max: Infinity }), b = at({ max: 200 });
  console.log(`${String(load).padStart(4)}%   ${a.toFixed(0).padStart(8)}/s   ${b.toFixed(0).padStart(8)}/s`);
  assert.ok(b > Math.min(load * 10, CAPACITY) * 0.98); // rises, then stays flat
  if (load >= 110) assert.ok(a < 100); // collapses
}

// ── 3. Priorities: who still gets an answer at 200%? ────────────────────
const prio = simulate(() => 2000, 20, { max: 200, byPriority: true }), noPrio = simulate(() => 2000, 20, { max: 200 });
const rate = (r: typeof prio) => r.byPriority.map((x, i) => `${["payment", "pages", "extras", "crawler"][i]} ${((x.good / x.came) * 100).toFixed(0)}%`).join("   ");
console.log(`\n200% load, answered in time:\n  without priorities  ${rate(noPrio)}\n  with priorities     ${rate(prio)}`);
assert.ok(prio.byPriority[0].good / prio.byPriority[0].came > 0.98);
assert.ok(prio.byPriority[3].good / prio.byPriority[3].came < 0.05);
assert.ok(noPrio.byPriority[0].good / noPrio.byPriority[0].came < 0.6);

// ── 4. A real server with a limit on requests in progress ───────────────
const MAX = 10;
let active = 0, most = 0;
const server = http.createServer(async (req, res) => {
  if (req.url === "/live") return res.end("ok"); // never refuse health checks
  const optional = req.url === "/recommendations";
  if (active >= MAX || (optional && active >= MAX * 0.5)) return res.writeHead(503, { "Retry-After": 1 + Math.floor(random() * 5) }).end(); // before any work
  most = Math.max(most, ++active);
  res.once("close", () => active--); // also if the client has gone
  await sleep(150);
  res.end("done");
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const get = async (path: string) => { const r = await fetch(base + path); await r.text(); return r; };
const crowd = await Promise.all(Array.from({ length: 40 }, () => get("/checkout")));
const codes = crowd.map((r) => r.status), refused = crowd.filter((r) => r.status === 503);
console.log(`\na real server, 40 requests at once, limit ${MAX}: ${codes.filter((c) => c === 200).length} done, ${refused.length} refused, at most ${most} in progress`);
assert.ok(most <= MAX);
assert.ok(refused.length > 0 && refused.every((r) => Number(r.headers.get("retry-after")) >= 1));
const busy = Array.from({ length: 6 }, () => get("/checkout"));
while (active < 6) await sleep(5);
assert.equal((await get("/recommendations")).status, 503); // extras go first
assert.equal((await get("/live")).status, 200);
assert.equal((await get("/checkout")).status, 200); // there is still room for this
await Promise.all(busy);
server.close();
server.closeAllConnections();
