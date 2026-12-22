/**
 * LRU vs LFU on a skewed workload, before and after a scan.
 * Run: npx tsx 05-caching/06-eviction-policies/code/lru.ts
 */
import assert from "node:assert/strict";

interface Cache { get(k: number): boolean; set(k: number): void }

class LRU implements Cache {
  private m = new Map<number, true>(); // Map iterates oldest first
  constructor(private max: number) {}
  get(k: number) {
    if (!this.m.delete(k)) return false;
    this.m.set(k, true); // move to the newest position
    return true;
  }
  set(k: number) {
    this.m.delete(k);
    this.m.set(k, true);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
  }
}

class LFU implements Cache {
  private m = new Map<number, number>();
  constructor(private max: number) {}
  get(k: number) {
    const n = this.m.get(k);
    if (n === undefined) return false;
    this.m.set(k, n + 1);
    return true;
  }
  set(k: number) {
    if (this.m.size >= this.max) { // sample a few, as Redis does, rather than keeping a perfect order
      const keys = [...this.m.keys()];
      let victim = keys[0];
      for (let i = 0; i < 10; i++) {
        const c = keys[Math.floor(rand() * keys.length)];
        if (this.m.get(c)! < this.m.get(victim)!) victim = c;
      }
      this.m.delete(victim);
    }
    this.m.set(k, 1);
  }
}

let seed = 1;
const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647); // repeatable
const popular = () => Math.floor(10_000 * rand() ** 4); // low ids are far more popular

function run(c: Cache, requests: number, next: () => number) {
  let hits = 0;
  for (let i = 0; i < requests; i++) { const k = next(); if (c.get(k)) hits++; else c.set(k); }
  return (100 * hits) / requests;
}
const result: Record<string, number[]> = {};
for (const [name, c] of [["LRU", new LRU(500)], ["LFU", new LFU(500)]] as const) {
  seed = 1;
  run(c, 30_000, popular); // warm up
  const steady = run(c, 5_000, popular);
  let id = 1_000_000;
  run(c, 600, () => id++); // a batch job reads 600 cold rows once
  const after = run(c, 300, popular);
  result[name] = [steady, after];
  console.log(`${name}: steady hit rate ${steady.toFixed(1)}%, just after a scan ${after.toFixed(1)}%`);
}
assert.ok(result.LFU[1] > result.LRU[1]); // LFU kept its favourites

const lru = new LRU(2);
lru.set(1); lru.set(2); lru.get(1); lru.set(3);
assert.deepEqual([lru.get(1), lru.get(2), lru.get(3)], [true, false, true]); // 2 was least recently used
