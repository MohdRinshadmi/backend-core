/**
 * A connection pool: queueing, limits, timeouts, and the self-deadlock it can cause.
 * Run: npx tsx 04-databases/08-orms-and-connection-pools/code/pool.ts
 */
import assert from "node:assert/strict";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Conn = { id: number };

class Pool {
  private idle: Conn[] = [];
  private waiting: { resolve: (c: Conn) => void; timer: NodeJS.Timeout }[] = [];
  created = 0;
  constructor(private max: number, private acquireTimeout = 200) {}

  private async acquire(): Promise<Conn> {
    const free = this.idle.pop();
    if (free) return free;
    if (this.created < this.max) return { id: ++this.created }; // opening one is the expensive part
    return new Promise((resolve, reject) => {
      const entry = { resolve, timer: setTimeout(() => {
        this.waiting.splice(this.waiting.indexOf(entry), 1);
        reject(new Error("timed out acquiring a connection"));
      }, this.acquireTimeout) };
      this.waiting.push(entry);
    });
  }
  private release(c: Conn) {
    const next = this.waiting.shift();
    if (!next) return void this.idle.push(c);
    clearTimeout(next.timer);
    next.resolve(c); // hand it straight over: first come, first served
  }
  /** The only public way in, so a connection can never leak. */
  async use<T>(fn: (c: Conn) => Promise<T>): Promise<T> {
    const c = await this.acquire();
    try { return await fn(c); } finally { this.release(c); }
  }
}

// Throughput is limited by pool size ÷ query time
const pool = new Pool(5, 5000);
const t0 = performance.now();
await Promise.all(Array.from({ length: 50 }, () => pool.use(() => sleep(20))));
console.log(`50 queries of 20 ms over 5 connections: ${(performance.now() - t0).toFixed(0)} ms (ideal 200)`);
assert.equal(pool.created, 5);

// Errors must not leak connections
const small = new Pool(1);
await assert.rejects(small.use(async () => { throw new Error("query failed"); }), /query failed/);
assert.equal(await small.use(async () => "still usable"), "still usable");

// Self-deadlock: each task holds one connection and asks for another
const tight = new Pool(2, 100);
const results = await Promise.allSettled([1, 2].map(() =>
  tight.use(async () => { await sleep(10); return tight.use(async () => "never"); })));
assert.ok(results.some((r) => r.status === "rejected"));
console.log("nested acquire:", results.map((r) => (r.status === "rejected" ? r.reason.message : r.value)).join(" | "));
console.log("fix: pass the same connection down instead of asking the pool again");
