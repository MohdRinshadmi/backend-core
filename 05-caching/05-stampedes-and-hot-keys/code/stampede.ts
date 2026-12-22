/**
 * A stampede, then single flight, then stale-while-revalidate. Plus a Bloom filter.
 * Run: npx tsx 05-caching/05-stampedes-and-hot-keys/code/stampede.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let loads = 0;
const slowLoad = async () => { const n = ++loads; await sleep(50); return `value ${n}`; };

type Entry = { v: string; softExp: number; hardExp: number };
const store = new Map<string, Entry>();
const flights = new Map<string, Promise<string>>();

async function naive(key: string): Promise<string> {
  const e = store.get(key);
  if (e && Date.now() < e.hardExp) return e.v;
  const v = await slowLoad();
  store.set(key, { v, softExp: Infinity, hardExp: Date.now() + 1000 });
  return v;
}

function loadOnce(key: string, soft: number, hard: number): Promise<string> {
  let p = flights.get(key);
  if (!p) {
    p = slowLoad()
      .then((v) => {
        const jitter = 0.9 + Math.random() * 0.2; // ±10%
        store.set(key, { v, softExp: Date.now() + soft * jitter, hardExp: Date.now() + hard * jitter });
        return v;
      })
      .finally(() => flights.delete(key)); // also after failure
    flights.set(key, p);
  }
  return p;
}
async function protectedGet(key: string, soft = 100, hard = 10_000): Promise<string> {
  const e = store.get(key), now = Date.now();
  if (e && now < e.softExp) return e.v;
  if (e && now < e.hardExp) { loadOnce(key, soft, hard).catch(() => {}); return e.v; } // stale now, fresh soon
  return loadOnce(key, soft, hard);
}
const burst = async (f: (k: string) => Promise<string>, key: string) => {
  loads = 0;
  const t = performance.now();
  await Promise.all(Array.from({ length: 100 }, () => f(key)));
  return { loads, ms: Math.round(performance.now() - t) };
};

const n = await burst(naive, "a");
console.log("naive, cold:          ", n);
assert.equal(n.loads, 100);
const s = await burst(protectedGet, "b");
console.log("single flight, cold:  ", s);
assert.equal(s.loads, 1);
await sleep(150); // past the soft expiry
const w = await burst(protectedGet, "b");
console.log("stale-while-refresh:  ", w, "← nobody waited");
assert.equal(w.loads, 1);
assert.ok(w.ms < 40);
await sleep(80);

class Bloom {
  private bits: Uint8Array;
  constructor(private size: number, private k: number) { this.bits = new Uint8Array(Math.ceil(size / 8)); }
  private positions(s: string) { // derive k hashes from two
    const h = createHash("sha256").update(s).digest();
    const a = h.readUInt32BE(0), b = h.readUInt32BE(4);
    return Array.from({ length: this.k }, (_, i) => (a + i * b) % this.size);
  }
  add(s: string) { for (const p of this.positions(s)) this.bits[p >> 3] |= 1 << (p & 7); }
  mightHave(s: string) { return this.positions(s).every((p) => this.bits[p >> 3] & (1 << (p & 7))); }
}
const bloom = new Bloom(100_000, 7); // 10 bits per item
for (let i = 0; i < 10_000; i++) bloom.add(`user:${i}`);
for (let i = 0; i < 10_000; i++) assert.ok(bloom.mightHave(`user:${i}`)); // never a false negative
let fp = 0;
for (let i = 0; i < 10_000; i++) if (bloom.mightHave(`ghost:${i}`)) fp++;
console.log(`bloom filter: 12.5 KB for 10,000 ids, false positives ${(fp / 100).toFixed(2)}%`);
assert.ok(fp < 200);
