/**
 * How much does a cache help? Uneven traffic, different sizes, and two classic bugs.
 * Run: npx tsx 05-caching/01-caching-fundamentals/code/hit-rate.ts
 */
import assert from "node:assert/strict";

const ITEMS = 10_000, REQUESTS = 200_000, CACHE_MS = 1, DB_MS = 50;
let seed = 7;
const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647); // repeatable

/** Zipf: the second item is asked for half as often as the first, the third a third as often, and so on. */
const cumulative: number[] = [];
for (let i = 1, sum = 0; i <= ITEMS; i++) cumulative.push((sum += 1 / i));
function nextItem(): number {
  const x = rand() * cumulative[ITEMS - 1];
  let lo = 0, hi = ITEMS - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cumulative[mid] < x) lo = mid + 1; else hi = mid; }
  return lo;
}

class Lru<V> {
  private m = new Map<string, V>();
  constructor(private max: number) {}
  get(k: string): V | undefined {
    const v = this.m.get(k);
    if (v !== undefined) { this.m.delete(k); this.m.set(k, v); } // now the most recent
    return v;
  }
  set(k: string, v: V) {
    this.m.set(k, v);
    if (this.m.size > this.max) this.m.delete(this.m.keys().next().value!);
  }
}

console.log("cache size   hit rate   average time   database load at 10,000 requests/s");
const rates: number[] = [];
for (const share of [0.01, 0.05, 0.2, 0.5]) {
  const cache = new Lru<true>(ITEMS * share);
  let hits = 0, time = 0;
  for (let i = 0; i < REQUESTS; i++) {
    const key = `item:${nextItem()}`;
    time += CACHE_MS;
    if (cache.get(key)) { hits++; continue; }
    time += DB_MS;
    cache.set(key, true);
  }
  const hit = hits / REQUESTS, average = time / REQUESTS;
  // The formula from the lesson gives the same answer as counting
  assert.ok(Math.abs(average - (hit * CACHE_MS + (1 - hit) * (CACHE_MS + DB_MS))) < 1e-9);
  rates.push(hit);
  console.log(`${`${share * 100}%`.padStart(9)} ${(hit * 100).toFixed(1).padStart(9)}% ${average.toFixed(1).padStart(11)} ms ${Math.round(10_000 * (1 - hit)).toString().padStart(14)}/s`);
}
assert.ok(rates[0] > 0.3); // 1% of the items, yet far more than 1% of the requests
assert.ok(rates[1] - rates[0] > rates[3] - rates[2]); // growing from 1% to 5% helps more than from 20% to 50%

// Why a small fall in the hit rate is an incident
const load = (hit: number) => Math.round(10_000 * (1 - hit));
assert.equal(load(0.9), 10 * load(0.99));
console.log(`\nhit rate 99% → 90%: the database goes from ${load(0.99)} to ${load(0.9)} requests/s`);

// Bug 1: the key leaves out something that changes the answer
const orders: Record<string, string[]> = { acme: ["acme order"], globex: ["globex order"] };
const shared = new Lru<string[]>(100);
function listOrders(tenant: string, key: string): string[] {
  let v = shared.get(key);
  if (!v) shared.set(key, (v = orders[tenant]));
  return v;
}
listOrders("acme", "orders:open");
assert.deepEqual(listOrders("globex", "orders:open"), ["acme order"]); // a data breach
console.log("\nkey without the tenant: globex sees", listOrders("globex", "orders:open"));
listOrders("acme", "acme:orders:open");
assert.deepEqual(listOrders("globex", "globex:orders:open"), ["globex order"]);

// Bug 2: a caller changes the object, and so changes it for everyone
type Settings = { theme: string };
const memory = new Lru<Settings>(10);
memory.set("settings", { theme: "light" });
memory.get("settings")!.theme = "dark"; // one request "just adapts it a little"
assert.equal(memory.get("settings")!.theme, "dark");
memory.set("settings", Object.freeze({ theme: "light" }));
assert.throws(() => { memory.get("settings")!.theme = "dark"; }, TypeError); // the bug is found at once
console.log("a frozen entry cannot be changed by its readers");
