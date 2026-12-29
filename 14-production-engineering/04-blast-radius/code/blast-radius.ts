/**
 * Limiting how much one failure can break: deploy waves with bake time for slow-burning bugs, cells, and shuffle
 * sharding against a poison tenant whose requests crash every host they reach.
 * Run: npx tsx 14-production-engineering/04-blast-radius/code/blast-radius.ts
 */
import assert from "node:assert/strict";

let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 1. A slow-burning bug: deploy waves and bake time ──
// A release leaks memory: instances start failing 40 minutes after they get it. Canary analysis over 10 minutes sees nothing.
// 6 regions with equal traffic. It takes 30 minutes from the first failures until the release is rolled back everywhere.
const leakAfter = 40, rollbackTook = 30, regions = 6;
function impact(waves: { regions: number; at: number }[]) {
  // returns region-minutes of failure (one region failing for one minute = 1)
  const firstFailure = Math.min(...waves.map((w) => w.at)) + leakAfter;
  const fixedAt = firstFailure + rollbackTook;
  let impact = 0;
  for (const w of waves) {
    if (w.at >= firstFailure) continue; // the problem was seen before this wave started: it never ships
    impact += w.regions * Math.max(0, fixedAt - (w.at + leakAfter));
  }
  return impact;
}
const plans: [string, { regions: number; at: number }[]][] = [
  ["all 6 regions at once", [{ regions: 6, at: 0 }]],
  ["one region at a time, 15 min apart", Array.from({ length: 6 }, (_, i) => ({ regions: 1, at: i * 15 }))],
  ["1 region, bake 1 h, then 2, bake 1 h, then 3", [{ regions: 1, at: 0 }, { regions: 2, at: 60 }, { regions: 3, at: 120 }]],
];
console.log(`1. A memory leak breaks instances ${leakAfter} min after they get the release; rollback takes ${rollbackTook} min.`);
const results: number[] = [];
for (const [name, plan] of plans) {
  const r = impact(plan);
  results.push(r);
  console.log(`   ${name.padEnd(46)} ${String(r).padStart(3)} region-minutes of failure (${((r / (regions * rollbackTook)) * 100).toFixed(0)}% of the worst case)`);
}
assert.deepEqual(results, [180, 30 + 15, 30]);

// ── 2 and 3. A poison tenant ──
// 20 hosts, 10,000 tenants. One tenant starts sending a request that crashes the host that handles it (a parser bug).
// Its client retries on another host (up to 3 attempts per request), 2 requests per second. A crashed host restarts in 30 s.
// A tenant is "down" in a second when none of its hosts is alive.
type Layout = { name: string; hostsOf: (tenant: number) => number[] };
const HOSTS = 20, TENANTS = 10_000, POISON = 42;
function run(layout: Layout) {
  const deadUntil = new Array<number>(HOSTS).fill(-1);
  const sets = Array.from({ length: TENANTS }, (_, t) => layout.hostsOf(t));
  let tenantSecondsDown = 0;
  const everDown = new Set<number>();
  for (let s = 0; s < 600; s++) {
    for (let req = 0; req < 2; req++) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const alive = sets[POISON].filter((h) => deadUntil[h] <= s);
        if (!alive.length) break;
        deadUntil[alive[Math.floor(random() * alive.length)]] = s + 30;
      }
    }
    for (let t = 0; t < TENANTS; t++) {
      if (t === POISON) continue;
      if (sets[t].every((h) => deadUntil[h] > s)) { tenantSecondsDown++; everDown.add(t); }
    }
  }
  return { share: (tenantSecondsDown / ((TENANTS - 1) * 600)) * 100, everDown: everDown.size };
}
const all = Array.from({ length: HOSTS }, (_, i) => i);
const layouts: Layout[] = [
  { name: "one shared fleet (any host serves any tenant)", hostsOf: () => all },
  { name: "4 cells of 5 hosts, tenant pinned to a cell", hostsOf: (t) => all.slice((t % 4) * 5, (t % 4) * 5 + 5) },
  { name: "shuffle sharding: 2 random hosts of 20 per tenant", hostsOf: () => { const a = Math.floor(random() * HOSTS); let b = Math.floor(random() * (HOSTS - 1)); if (b >= a) b++; return [a, b]; } },
];
console.log("\n2. A poison tenant crashes every host it reaches. 20 hosts, 10,000 tenants, 10 minutes:");
const out: Record<string, { share: number; everDown: number }> = {};
for (const l of layouts) {
  seed = 3;
  out[l.name] = run(l);
  console.log(`   ${l.name.padEnd(52)} other tenants down ${out[l.name].share.toFixed(1).padStart(5)}% of the time, ${out[l.name].everDown.toLocaleString("en-US").padStart(5)} tenants affected`);
}
const [shared, cells, shuffle] = Object.values(out);
assert.ok(shared.share > 90);
assert.ok(cells.share > 20 && cells.share < 26);
assert.ok(shuffle.share < 1.5 && shuffle.everDown < 150);

// The arithmetic behind shuffle sharding: how many distinct host pairs are there?
const pairs = (HOSTS * (HOSTS - 1)) / 2;
console.log(`\n3. With 2 of 20 hosts per tenant there are ${pairs} different pairs. Only tenants with exactly the poison tenant's`);
console.log(`   pair lose everything: about 1 in ${pairs}. With 4 of 100 hosts it would be 1 in ${((100 * 99 * 98 * 97) / 24).toLocaleString("en-US")}.`);
assert.equal(pairs, 190);
