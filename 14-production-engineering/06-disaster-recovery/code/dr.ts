/**
 * Losing a whole region: how much data asynchronous replication loses, how long each DR strategy takes to recover,
 * how DNS TTLs keep clients on a dead region, and how fencing stops a split brain after an automatic failover.
 * Run: npx tsx 14-production-engineering/06-disaster-recovery/code/dr.ts
 */
import assert from "node:assert/strict";

let seed = 17;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))];

// ── 1. RPO: what asynchronous replication loses ──
// The primary commits 500 writes/s. The replica in another region is usually 0.2 s behind, but during load peaks
// (5% of the time) it falls 5 to 60 s behind. The primary region disappears at a random moment.
function lagAt(): number { return random() < 0.95 ? 0.1 + random() * 0.2 : 5 + random() * 55; }
const lost = Array.from({ length: 10_000 }, () => Math.round(lagAt() * 500));
console.log("1. Primary region lost at a random moment, 500 writes/s, asynchronous replica (10,000 trials):");
console.log(`   committed writes lost: median ${pct(lost, 0.5)}, p95 ${pct(lost, 0.95).toLocaleString("en-US")}, p99 ${pct(lost, 0.99).toLocaleString("en-US")}, worst ${Math.max(...lost).toLocaleString("en-US")}`);
console.log("   synchronous replica: 0 lost, but every commit waits for a cross-region round trip (about 70 ms)");
assert.ok(pct(lost, 0.5) < 200 && pct(lost, 0.99) > 10_000);

// ── 2. RTO: how long each strategy takes ──
// 2 TB database. Restoring from a backup copy in the other region runs at 2 GB/min, then WAL replay.
const steps: Record<string, [string, number][]> = {
  "backup and restore": [["detect", 5], ["decide to fail over", 15], ["provision infrastructure (IaC)", 40], ["restore 2 TB at 2 GB/min", 1024], ["replay logs, verify", 60], ["switch DNS", 5]],
  "pilot light (data replicated, servers off)": [["detect", 5], ["decide", 15], ["promote replica", 5], ["start and scale app servers", 20], ["switch DNS", 5]],
  "warm standby (small copy running)": [["detect", 5], ["decide", 15], ["promote replica", 5], ["scale up", 10], ["switch DNS", 5]],
  "active-active (both regions serve)": [["detect", 2], ["health checks remove the region", 1]],
};
console.log("\n2. Time to recover from losing the primary region:");
const rto: Record<string, number> = {};
for (const [name, s] of Object.entries(steps)) {
  rto[name] = s.reduce((a, [, m]) => a + m, 0);
  const h = Math.floor(rto[name] / 60), m = rto[name] % 60;
  console.log(`   ${name.padEnd(44)} ${h ? `${h} h ` : ""}${m} min   (${s.map(([n]) => n).join(", ")})`);
}
assert.equal(rto["backup and restore"], 1149); assert.equal(rto["active-active (both regions serve)"], 3);

// ── 3. DNS: clients keep using the dead region ──
// 10,000 clients resolved the name at a random moment before the switch and cache it for the TTL.
// 3% of clients ignore the TTL and cache for 6 hours (old JVMs, some resolvers, pooled connections that never reconnect).
function stillOnOldRegion(ttlMin: number) {
  const until = Array.from({ length: 10_000 }, () => (random() < 0.03 ? 360 : ttlMin) * random());
  return (minute: number) => until.filter((u) => u > minute).length / until.length;
}
console.log("\n3. Share of clients still sent to the dead region after the DNS switch:");
const results: Record<number, (m: number) => number> = {};
for (const ttl of [60, 1]) {
  const f = (results[ttl] = stillOnOldRegion(ttl));
  console.log(`   TTL ${String(ttl).padStart(2)} min: after 1 min ${(f(1) * 100).toFixed(0).padStart(2)}%, 10 min ${(f(10) * 100).toFixed(0).padStart(2)}%, 30 min ${(f(30) * 100).toFixed(0).padStart(2)}%, 2 h ${(f(120) * 100).toFixed(1)}%`);
}
assert.ok(results[60](10) > 0.75 && results[1](10) < 0.04 && results[1](120) > 0.01);

// ── 4. Split brain after an automatic failover ──
// A network partition cuts the primary off from the failover monitor, but not from some clients.
// The monitor promotes the replica. For 60 s both "primaries" accept writes to the same 1,000 accounts.
type Store = { balance: Map<number, number>; epoch: number };
function partition(fencing: boolean) {
  const shared: Store = { balance: new Map(Array.from({ length: 1000 }, (_, i) => [i, 100])), epoch: 1 };
  const oldPrimary = { epoch: 1, view: new Map(shared.balance) };
  const newPrimary = { epoch: 2, view: new Map(shared.balance) };
  shared.epoch = 2; // the monitor records the new epoch in the storage layer (or lock service) when promoting
  let accepted = 0, rejected = 0;
  const writes: { acct: number; delta: number; by: typeof oldPrimary }[] = [];
  for (let s = 0; s < 60; s++) for (let i = 0; i < 20; i++) {
    writes.push({ acct: Math.floor(random() * 1000), delta: -Math.ceil(random() * 30), by: random() < 0.3 ? oldPrimary : newPrimary });
  }
  const touched = new Map<number, Set<number>>();
  for (const w of writes) {
    if (fencing && w.by.epoch < shared.epoch) { rejected++; continue; } // a stale epoch is refused
    accepted++;
    w.by.view.set(w.acct, w.by.view.get(w.acct)! + w.delta);
    if (!touched.has(w.acct)) touched.set(w.acct, new Set());
    touched.get(w.acct)!.add(w.by.epoch);
  }
  const conflicts = [...touched.values()].filter((s) => s.size > 1).length;
  return { accepted, rejected, conflicts };
}
const noFence = partition(false), fence = partition(true);
console.log("\n4. Partition: both the old and the new primary take writes for 60 s (1,200 writes, 1,000 accounts):");
console.log(`   no fencing:       ${noFence.conflicts} accounts changed on both sides: two histories to reconcile by hand`);
console.log(`   fencing by epoch: ${fence.conflicts} conflicts, ${fence.rejected} writes from the old primary rejected (its clients get errors and retry elsewhere)`);
assert.ok(noFence.conflicts > 100 && fence.conflicts === 0 && fence.rejected > 300);
