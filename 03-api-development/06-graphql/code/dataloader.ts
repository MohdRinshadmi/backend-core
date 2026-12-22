/**
 * N+1 and its fix: a DataLoader written from scratch.
 * Run: npx tsx 03-api-development/06-graphql/code/dataloader.ts
 */
import assert from "node:assert/strict";

class DataLoader<K, V> {
  private cache = new Map<K, Promise<V>>();
  private queue: { key: K; resolve: (v: V) => void; reject: (e: unknown) => void }[] = [];
  constructor(private batch: (keys: K[]) => Promise<(V | Error)[]>) {}

  load(key: K): Promise<V> {
    const hit = this.cache.get(key);
    if (hit) return hit;
    const p = new Promise<V>((resolve, reject) => {
      if (this.queue.length === 0) setImmediate(() => this.flush()); // gather everything asked for in this tick
      this.queue.push({ key, resolve, reject });
    });
    this.cache.set(key, p);
    return p;
  }
  private async flush() {
    const items = this.queue;
    this.queue = [];
    try {
      const out = await this.batch(items.map((i) => i.key));
      if (out.length !== items.length) throw new Error("batch must return one result per key");
      items.forEach((it, i) => { const v = out[i]; v instanceof Error ? it.reject(v) : it.resolve(v); });
    } catch (e) {
      items.forEach((i) => i.reject(e));
    }
  }
}

type Product = { id: number; name: string };
let queries = 0;
const db = {
  async orders() { queries++; return Array.from({ length: 50 }, (_, i) => ({ id: i, productId: i % 10 })); },
  async product(id: number): Promise<Product> { queries++; return { id, name: `p${id}` }; },
  async productsIn(ids: number[]): Promise<Product[]> { queries++; return ids.map((id) => ({ id, name: `p${id}` })).reverse(); }, // SQL promises no order
};

queries = 0;
await Promise.all((await db.orders()).map((o) => db.product(o.productId)));
console.log(`without a loader: ${queries} queries`);
assert.equal(queries, 51);

queries = 0;
const loader = new DataLoader<number, Product>(async (ids) => { // created per request
  const byId = new Map((await db.productsIn(ids)).map((p) => [p.id, p]));
  return ids.map((id) => byId.get(id) ?? new Error(`no product ${id}`)); // restore key order
});
const orders = await db.orders();
const products = await Promise.all(orders.map((o) => loader.load(o.productId)));
console.log(`with a loader:    ${queries} queries`);
assert.equal(queries, 2);
assert.ok(products.every((p, i) => p.id === orders[i].productId));
