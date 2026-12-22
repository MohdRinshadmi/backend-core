/**
 * Cache-aside, and the two write orders compared under an unlucky interleaving.
 * Run: npx tsx 05-caching/02-caching-strategies/code/strategies.ts
 */
import assert from "node:assert/strict";

class Cache {
  private m = new Map<string, { v: string; exp: number }>();
  hits = 0;
  misses = 0;
  constructor(public now = () => Date.now()) {}
  get(k: string): string | null {
    const e = this.m.get(k);
    if (e && e.exp > this.now()) { this.hits++; return e.v; }
    this.misses++;
    return null;
  }
  set(k: string, v: string, ttlMs: number) { this.m.set(k, { v, exp: this.now() + ttlMs }); }
  del(k: string) { this.m.delete(k); }
}

let clock = 0;
const cache = new Cache(() => clock);
const db = new Map<string, string | null>();
let dbReads = 0;

function read(id: string): string | null {
  const hit = cache.get(id);
  if (hit !== null) return JSON.parse(hit);
  dbReads++;
  const v = db.get(id) ?? null;
  cache.set(id, JSON.stringify(v), v === null ? 30 : 300); // cache "not found" too, but briefly
  return v;
}

db.set("a", "v1");
for (let i = 0; i < 10; i++) read("a");
for (let i = 0; i < 10; i++) read("missing"); // without negative caching this would be 10 reads
assert.equal(dbReads, 2);
console.log(`20 reads, ${dbReads} reached the database, hit rate ${(100 * cache.hits) / (cache.hits + cache.misses)}%`);

// Wrong order: delete, (a reader arrives), write
cache.del("a");
assert.equal(read("a"), "v1"); // the reader reloads the old value
db.set("a", "v2");
assert.equal(read("a"), "v1");
console.log("delete then write: cache says", read("a"), "while the database says", db.get("a"));
clock += 301;
assert.equal(read("a"), "v2"); // only the TTL saved us

// Right order: write, then delete
db.set("a", "v3");
assert.equal(read("a"), "v2"); // a reader in the gap gets the old value once
cache.del("a");
assert.equal(read("a"), "v3"); // then everyone is correct
console.log("write then delete: cache says", read("a"));
