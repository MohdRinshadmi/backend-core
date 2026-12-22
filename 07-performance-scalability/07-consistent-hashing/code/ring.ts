/**
 * How many keys move when the number of servers changes, and how evenly are they spread?
 * Run: npx tsx 07-performance-scalability/07-consistent-hashing/code/ring.ts
 */
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

const hash = (s: string) => createHash("md5").update(s).digest().readUInt32LE(0); // evenly spread, 32 bits. xxHash would be faster.

class Ring {
  private points: { at: number; node: string }[] = [];
  readonly nodes: string[];
  constructor(nodes: string[] | Record<string, number>, virtual = 150) {
    const weights = Array.isArray(nodes) ? Object.fromEntries(nodes.map((n) => [n, 1])) : nodes;
    this.nodes = Object.keys(weights);
    for (const [node, w] of Object.entries(weights)) for (let i = 0; i < virtual * w; i++) this.points.push({ at: hash(`${node}#${i}`), node });
    this.points.sort((a, b) => a.at - b.at);
  }
  private start(key: string) { // binary search: the first point clockwise
    const h = hash(key);
    let lo = 0, hi = this.points.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.points[m].at < h) lo = m + 1; else hi = m; }
    return lo % this.points.length; // past the end, the circle begins again
  }
  get(key: string) { return this.points[this.start(key)].node; }
  replicas(key: string, n: number) {
    const found = new Set<string>();
    for (let i = this.start(key), k = 0; found.size < Math.min(n, this.nodes.length) && k < this.points.length; i = (i + 1) % this.points.length, k++) found.add(this.points[i].node);
    return [...found];
  }
  /** Bounded loads: skips servers that already have too much. */
  getBounded(key: string, load: Map<string, number>, limit: number) {
    return this.replicas(key, this.nodes.length).find((n) => (load.get(n) ?? 0) < limit)!;
  }
}
const modulo = (nodes: string[]) => (key: string) => nodes[hash(key) % nodes.length];
const rendezvous = (nodes: string[]) => (key: string) => nodes.reduce((best, n) => (hash(`${n}|${key}`) > hash(`${best}|${key}`) ? n : best));

const KEYS = Array.from({ length: 40_000 }, (_, i) => `user:${i}`);
const names = (n: number) => Array.from({ length: n }, (_, i) => `cache-${i + 1}`);
const moved = (a: (k: string) => string, b: (k: string) => string) => KEYS.filter((k) => a(k) !== b(k)).length / KEYS.length;
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

// 1. From 4 to 5 servers
const four = new Ring(names(4)), five = new Ring(names(5));
const m = moved(modulo(names(4)), modulo(names(5))), rg = moved((k) => four.get(k), (k) => five.get(k)), rv = moved(rendezvous(names(4)), rendezvous(names(5)));
console.log(`from 4 to 5 servers, this many keys move: modulo ${pct(m)}, ring ${pct(rg)}, rendezvous ${pct(rv)} (best possible 20%)`);
assert.ok(m > 0.78 && m < 0.82);
assert.ok(rg < 0.26 && rv < 0.22);
for (const k of KEYS) if (four.get(k) !== five.get(k)) assert.equal(five.get(k), "cache-5"); // keys move only to the new server

// 2. Even shares need virtual nodes
const shares = (get: (k: string) => string, nodes: string[]) => { const c = new Map(nodes.map((n) => [n, 0])); for (const k of KEYS) { const n = get(k); c.set(n, c.get(n)! + 1); } return [...c.values()].map((x) => x / KEYS.length); };
console.log("\npoints per server   largest / smallest share of 5 servers");
const spread: number[] = [];
for (const v of [1, 10, 50, 200]) {
  const ring = new Ring(names(5), v), s = shares((k) => ring.get(k), names(5));
  spread.push(Math.max(...s) - Math.min(...s));
  console.log(`${String(v).padStart(10)}          ${pct(Math.max(...s)).padStart(6)} / ${pct(Math.min(...s))}`);
}
const rvs = shares(rendezvous(names(5)), names(5));
console.log(`rendezvous          ${pct(Math.max(...rvs)).padStart(6)} / ${pct(Math.min(...rvs))}`);
assert.ok(spread[3] < spread[0] / 3);

// 3. Who takes over when cache-2 fails?
for (const v of [1, 150]) {
  const before = new Ring(names(5), v), after = new Ring(names(5).filter((n) => n !== "cache-2"), v);
  const heirs = new Map<string, number>();
  for (const k of KEYS) {
    if (before.get(k) === "cache-2") heirs.set(after.get(k), (heirs.get(after.get(k)) ?? 0) + 1);
    else assert.equal(after.get(k), before.get(k)); // nobody else's keys move
  }
  console.log(`${v === 1 ? "\n" : ""}cache-2 fails, ${String(v).padStart(3)} point(s) per server: its keys go to ${heirs.size} server(s)`);
  assert.equal(heirs.size, v === 1 ? 1 : 4);
}

// 4. Replicas and weights
const three = five.replicas("user:42", 3);
assert.equal(new Set(three).size, 3);
assert.equal(three[0], five.get("user:42"));
const without = new Ring(names(5).filter((n) => n !== three[0]));
assert.equal(without.get("user:42"), three[1]); // the next copy takes over: the data is already there
console.log(`\nthree copies of user:42: ${three.join(", ")}. If the first fails, ${without.get("user:42")} is responsible, and it already has the data`);
const weighted = new Ring({ small: 1, large: 3 }, 200), [s, l] = shares((k) => weighted.get(k), ["small", "large"]);
console.log(`weights 1 and 3: ${pct(s)} and ${pct(l)}`);
assert.ok(l / s > 2.2 && l / s < 4);

// 5. A hot key: hashing spreads keys, not requests
const requests = Array.from({ length: 10_000 }, (_, i) => (i % 2 ? "user:celebrity" : KEYS[i]));
const count = (get: (k: string, load: Map<string, number>) => string) => { const load = new Map<string, number>(); for (const k of requests) { const n = get(k, load); load.set(n, (load.get(n) ?? 0) + 1); } return Math.max(...load.values()) / requests.length; };
const plain = count((k) => five.get(k)), bounded = count((k, load) => five.getBounded(k, load, 1.25 * (requests.length / 5)));
console.log(`half of all requests want one key: the busiest server gets ${pct(plain)}, with bounded loads ${pct(bounded)}`);
assert.ok(plain > 0.5 && bounded <= 0.25 + 1e-9);
