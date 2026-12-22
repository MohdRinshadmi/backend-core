/**
 * Memcached-style leases, and what happens to the keys when one server of ten is lost.
 * Run: npx tsx 05-caching/08-memcached-vs-redis/code/leases.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ── A cache server that hands out leases ────────────────────────────────
type Answer = { hit: true; value: string } | { hit: false; lease?: number };
class LeaseCache {
  private values = new Map<string, string>();
  private leases = new Map<string, { token: number; expires: number }>();
  private last = 0;
  get(key: string): Answer {
    const value = this.values.get(key);
    if (value !== undefined) return { hit: true, value };
    const held = this.leases.get(key);
    if (held && held.expires > Date.now()) return { hit: false }; // someone else is loading: no token for you
    const token = ++this.last;
    this.leases.set(key, { token, expires: Date.now() + 1000 }); // expires, in case the holder dies
    return { hit: false, lease: token };
  }
  set(key: string, value: string, lease: number): boolean {
    if (this.leases.get(key)?.token !== lease) return false; // cancelled in the meantime
    this.leases.delete(key);
    this.values.set(key, value);
    return true;
  }
  delete(key: string) { this.values.delete(key); this.leases.delete(key); }
}

// 1. The race that cache-aside leaves open: a slow reader and a writer
let db = "old";
{
  const plain = new Map<string, string>();
  const read = db; // reader: miss, reads "old", then pauses
  db = "new"; plain.delete("k"); // writer: updates, deletes
  plain.set("k", read); // the reader wakes up
  assert.equal(plain.get("k"), "old");
  console.log(`plain cache: database "${db}", cache "${plain.get("k")}" (wrong until it expires)`);
}
db = "old";
{
  const cache = new LeaseCache();
  const miss = cache.get("k");
  assert.ok(!miss.hit && miss.lease);
  const read = db;
  db = "new"; cache.delete("k"); // this also cancels the lease
  assert.equal(cache.set("k", read, miss.lease), false);
  const again = cache.get("k"); // the next reader gets a new token, and the truth
  assert.ok(!again.hit && again.lease);
  assert.equal(cache.set("k", db, again.lease), true);
  const now = cache.get("k");
  assert.ok(now.hit && now.value === "new");
  console.log(`with leases: the late write was refused, cache "${now.value}"`);
}

// 2. The same tokens prevent a stampede
{
  const cache = new LeaseCache();
  let loads = 0;
  async function read(): Promise<string> {
    for (;;) {
      const a = cache.get("hot");
      if (a.hit) return a.value;
      if (a.lease) {
        loads++;
        await sleep(50); // an expensive query
        cache.set("hot", "result", a.lease);
        return "result";
      }
      await sleep(10); // no token: try again in a moment, or use an old value
    }
  }
  const results = await Promise.all(Array.from({ length: 100 }, read));
  assert.ok(results.every((r) => r === "result"));
  assert.equal(loads, 1);
  console.log(`100 readers at once: ${loads} query`);
}

// ── Which server holds a key? The client decides. ───────────────────────
const hash = (s: string) => createHash("md5").update(s).digest().readUInt32BE(0);
const modulo = (key: string, servers: string[]) => servers[hash(key) % servers.length];
/** Rendezvous hashing: every server gets a score for this key, and the highest wins. */
const rendezvous = (key: string, servers: string[]) =>
  servers.reduce((best, s) => (hash(`${s}|${key}`) > hash(`${best}|${key}`) ? s : best));

const servers = Array.from({ length: 10 }, (_, i) => `cache-${i}`);
const alive = servers.filter((s) => s !== "cache-3"); // this one has just died
const keys = Array.from({ length: 20_000 }, (_, i) => `user:${i}`);
console.log("\none of ten servers is lost:");
for (const [name, choose] of [["hash % N", modulo], ["rendezvous", rendezvous]] as const) {
  const misses = keys.filter((k) => choose(k, servers) !== choose(k, alive)).length / keys.length;
  console.log(`  ${name.padEnd(11)} ${(misses * 100).toFixed(0)}% of keys are now looked up in the wrong place`);
  if (name === "rendezvous") assert.ok(misses > 0.08 && misses < 0.12); // only the share of the lost server
  else assert.ok(misses > 0.85);
}
// The keys of the lost server spread over all the others, rather than landing on one neighbour
const heirs = new Set(keys.filter((k) => rendezvous(k, servers) === "cache-3").map((k) => rendezvous(k, alive)));
assert.equal(heirs.size, 9);
