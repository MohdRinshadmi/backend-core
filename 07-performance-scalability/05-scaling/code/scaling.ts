/**
 * Why twice the machines are not twice as fast, what "stateless" means, and how an autoscaler behaves.
 * Run: npx tsx 07-performance-scalability/05-scaling/code/scaling.ts
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";

// 1. Two laws about limits
const amdahl = (n: number, serial: number) => 1 / (serial + (1 - serial) / n);
const usl = (n: number, a: number, b: number) => n / (1 + a * (n - 1) + b * n * (n - 1));
console.log("servers   ideal   5% not divisible   with coordination");
for (const n of [1, 2, 4, 8, 16, 32, 64, 128]) console.log(`${String(n).padStart(5)}   ${String(n).padStart(6)}   ${amdahl(n, 0.05).toFixed(1).padStart(10)}   ${usl(n, 0.05, 0.001).toFixed(1).padStart(16)}`);
assert.ok(amdahl(1_000_000, 0.05) < 20);
const best = Array.from({ length: 200 }, (_, i) => i + 1).reduce((x, n) => (usl(n, 0.05, 0.001) > usl(x, 0.05, 0.001) ? n : x));
assert.equal(best, Math.round(Math.sqrt((1 - 0.05) / 0.001))); // the formula agrees
console.log(`with coordination, ${best} servers are best. More make it slower.`);

// 2. Two real servers with a distributor in front of them
interface Sessions { get(id: string): Promise<{ user: string } | undefined>; set(id: string, s: { user: string }): Promise<void> }
class InProcess implements Sessions {
  private m = new Map<string, { user: string }>();
  async get(id: string) { return this.m.get(id); }
  async set(id: string, s: { user: string }) { this.m.set(id, s); }
}
const app = (sessions: Sessions) => http.createServer(async (req, res) => {
  if (req.url === "/login") {
    const id = randomUUID();
    await sessions.set(id, { user: "ada" });
    return res.setHeader("set-cookie", `sid=${id}; HttpOnly`).end("welcome");
  }
  const s = await sessions.get(/sid=([^;]+)/.exec(req.headers.cookie ?? "")?.[1] ?? "");
  res.statusCode = s ? 200 : 401;
  res.end(s ? `hello ${s.user}` : "who are you?");
});
async function visit(stores: Sessions[]) {
  const servers = stores.map(app);
  const ports = await Promise.all(servers.map((s) => new Promise<number>((r) => s.listen(0, () => r((s.address() as AddressInfo).port)))));
  let turn = 0;
  const call = (path: string, cookie = "") => fetch(`http://127.0.0.1:${ports[turn++ % ports.length]}${path}`, { headers: { cookie } }); // round robin
  const cookie = (await call("/login")).headers.get("set-cookie")!.split(";")[0];
  const codes: number[] = [];
  for (let i = 0; i < 6; i++) codes.push((await call("/me", cookie)).status);
  for (const s of servers) { s.close(); s.closeAllConnections(); }
  return codes;
}
const lost = await visit([new InProcess(), new InProcess()]);
const shared = new InProcess(); // stands for Redis: one store for all
const kept = await visit([shared, shared]);
console.log(`\nlogged in on server 1, then six requests to both servers in turn:`);
console.log(`  sessions in each process: ${lost.join(" ")}`);
console.log(`  sessions in one store:    ${kept.join(" ")}`);
assert.deepEqual(lost, [401, 200, 401, 200, 401, 200]);
assert.deepEqual(kept, [200, 200, 200, 200, 200, 200]);

// 3. The autoscaler: one step is 15 seconds, a new server needs 8 steps (2 minutes) until it helps
const wanted = (current: number, measured: number, target: number) => Math.ceil((current * measured) / target - 1e-9);
assert.equal(wanted(4, 90, 60), 6);
assert.equal(wanted(6, 80, 60), 8);

const PER_SERVER = 100; // requests/s at 100%
function simulate(traffic: (step: number) => number, o: { min: number; max?: number; target: number; patience: number; steps: number }) {
  const ready: number[] = Array(o.min).fill(0); // the step from which each server helps
  let refused = 0, total = 0, serverSteps = 0, changes = 0, direction = 0;
  const history: number[] = [];
  for (let t = 0; t < o.steps; t++) {
    const load = traffic(t), active = ready.filter((r) => r <= t).length;
    total += load; refused += Math.max(0, load - active * PER_SERVER); serverSteps += ready.length;
    // like Kubernetes: 10% tolerance, and servers that are still starting are taken into account
    const measured = (load / (ready.length * PER_SERVER)) * 100;
    let want = Math.abs(measured / o.target - 1) < 0.1 ? ready.length : wanted(ready.length, measured, o.target);
    want = Math.min(o.max ?? 50, Math.max(o.min, want));
    history.push(want);
    if (want < ready.length) want = Math.min(ready.length, Math.max(...history.slice(-o.patience))); // down only if nobody wanted more lately
    const d = Math.sign(want - ready.length);
    if (d && direction && d !== direction) changes++;
    if (d) direction = d;
    while (ready.length < want) ready.push(t + 8);
    while (ready.length > want) ready.pop(); // the newest go first
  }
  return { refused: (refused / total) * 100, average: serverSteps / o.steps, changes };
}
const line = (name: string, r: ReturnType<typeof simulate>) => console.log(`  ${name.padEnd(34)} ${r.refused.toFixed(1).padStart(5)}% refused   ${r.average.toFixed(1).padStart(5)} servers on average   ${r.changes} changes of direction`);

console.log("\ntraffic that goes up and down every two minutes:");
const wave = (t: number) => (Math.floor(t / 8) % 2 ? 900 : 400);
const nervous = simulate(wave, { min: 3, target: 60, patience: 1, steps: 400 });
const patient = simulate(wave, { min: 3, target: 60, patience: 20, steps: 400 });
line("down immediately", nervous);
line("down after five quiet minutes", patient);
assert.ok(patient.changes < nervous.changes && patient.refused < nervous.refused);

console.log("\nten times the traffic from one moment to the next:");
const peak = (t: number) => (t >= 40 && t < 120 ? 2000 : 200);
const reactive = simulate(peak, { min: 4, target: 60, patience: 20, steps: 200 });
const capped = simulate(peak, { min: 4, max: 10, target: 60, patience: 20, steps: 200 });
const prepared = simulate(peak, { min: 34, target: 60, patience: 20, steps: 200 });
line("autoscaler alone", reactive);
line("the same with at most 10 servers", capped);
line("scaled up beforehand", prepared);
assert.ok(reactive.refused > 5); // two minutes are a long time
assert.ok(capped.refused > reactive.refused);
assert.equal(prepared.refused, 0);
