/**
 * Four rate limiters under the same traffic, with a clock that we move ourselves.
 * Run: npx tsx 07-performance-scalability/08-rate-limiting/code/limiters.ts
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

let now = 0; // seconds
interface Limiter { take(key: string): boolean }

class FixedWindow implements Limiter {
  private m = new Map<string, { window: number; n: number }>();
  constructor(private limit: number, private size: number) {}
  take(key: string) {
    const window = Math.floor(now / this.size);
    let c = this.m.get(key);
    if (!c || c.window !== window) this.m.set(key, (c = { window, n: 0 }));
    return c.n < this.limit && ++c.n > 0;
  }
}
class SlidingLog implements Limiter {
  private m = new Map<string, number[]>();
  constructor(private limit: number, private size: number) {}
  take(key: string) {
    const log = (this.m.get(key) ?? []).filter((t) => t > now - this.size);
    const ok = log.length < this.limit;
    if (ok) log.push(now);
    this.m.set(key, log);
    return ok;
  }
}
class SlidingCounter implements Limiter {
  private m = new Map<string, { window: number; n: number; previous: number }>();
  constructor(private limit: number, private size: number) {}
  take(key: string) {
    const window = Math.floor(now / this.size);
    let c = this.m.get(key) ?? { window, n: 0, previous: 0 };
    if (c.window !== window) c = { window, n: 0, previous: c.window === window - 1 ? c.n : 0 };
    this.m.set(key, c);
    const stillInView = 1 - (now % this.size) / this.size;
    const ok = c.n + c.previous * stillInView + 1 <= this.limit;
    if (ok) c.n++;
    return ok;
  }
}
class TokenBucket implements Limiter {
  private m = new Map<string, { tokens: number; at: number }>();
  constructor(private capacity: number, private rate: number) {}
  check(key: string, cost = 1) {
    const b = this.m.get(key) ?? { tokens: this.capacity, at: now };
    const tokens = Math.min(this.capacity, b.tokens + (now - b.at) * this.rate); // no timer: calculated from the time passed
    const ok = tokens >= cost;
    const left = ok ? tokens - cost : tokens;
    this.m.set(key, { tokens: left, at: now });
    return { ok, remaining: Math.floor(left), retryAfter: ok ? 0 : Math.ceil((cost - tokens) / this.rate) };
  }
  take(key: string) { return this.check(key).ok; }
  /** A full bucket is the same as no bucket. */
  sweep() { for (const [k, b] of this.m) if (b.tokens + (now - b.at) * this.rate >= this.capacity) this.m.delete(k); return this.m.size; }
}
const burst = (l: Limiter, n: number, at: number) => { now = at; let ok = 0; for (let i = 0; i < n; i++) if (l.take("ada")) ok++; return ok; };

// 1. 100 per minute, with 150 requests just before the border and 150 just after it
console.log("limit 100 per minute, 150 requests at second 59 and 150 at second 61:");
for (const [name, l, expected] of [
  ["fixed window", new FixedWindow(100, 60), [100, 100]],
  ["sliding log", new SlidingLog(100, 60), [100, 0]],
  ["sliding counter", new SlidingCounter(100, 60), [100, 1]],
  ["token bucket", new TokenBucket(100, 100 / 60), [100, 3]],
] as [string, Limiter, number[]][]) {
  now = 0;
  const got = [burst(l, 150, 59), burst(l, 150, 61)];
  console.log(`  ${name.padEnd(16)} ${got.join(" + ")} = ${got[0] + got[1]} in two seconds`);
  assert.deepEqual(got, expected);
}

// 2. The example from the lesson: 80 before, 30 now, 15 seconds in
const c = new SlidingCounter(100, 60);
assert.equal(burst(c, 80, 30), 80);
assert.equal(burst(c, 30, 75), 30);
assert.equal(burst(c, 50, 75), 10); // 30 + 80 × 0.75 = 90, so ten more

// 3. Bursts and the long-term average of a bucket
const b = new TokenBucket(10, 2);
assert.equal(burst(b, 15, 0), 10);
assert.equal(b.check("ada").retryAfter, 1);
assert.equal(burst(b, 1, 0.5), 1);
let allowed = 0;
for (let i = 0; i < 1000; i++) allowed += burst(b, 1, 1 + i * 0.1); // ten per second for 100 seconds
console.log(`\nbucket (10, 2 per second) under constant pressure: ${(allowed / 100).toFixed(2)} per second`);
assert.ok(allowed >= 199 && allowed <= 202);
now = 10_000;
assert.equal(b.sweep(), 0); // no memory for callers who have been quiet

// 4. Two servers, each with its own counter, against one shared counter
const separate = [new FixedWindow(100, 60), new FixedWindow(100, 60)];
now = 0;
let n = 0;
for (let i = 0; i < 400; i++) if (separate[i % 2].take("ada")) n++;
const db = new DatabaseSync(":memory:"); // stands for Redis
db.exec("CREATE TABLE counters (key TEXT, window INT, n INT, PRIMARY KEY (key, window))");
const hit = db.prepare("INSERT INTO counters VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n"); // one atomic step
const sharedTake = (key: string) => hit.get(key, Math.floor(now / 60), 100) !== undefined;
let m = 0;
for (let i = 0; i < 400; i++) if (sharedTake("ada")) m++;
console.log(`two servers, limit 100: counting separately ${n} allowed, counting together ${m}`);
assert.deepEqual([n, m], [200, 100]);

// 5. As middleware
now = 0;
const api = new TokenBucket(3, 0.5);
const server = http.createServer((req, res) => {
  const key = String(req.headers["x-api-key"] ?? req.socket.remoteAddress);
  const r = api.check(key, req.url === "/export" ? 3 : 1); // expensive requests cost more
  res.setHeader("RateLimit-Limit", 3).setHeader("RateLimit-Remaining", r.remaining);
  if (!r.ok) { res.statusCode = 429; return res.setHeader("Retry-After", r.retryAfter).end(); }
  res.end("ok");
});
await new Promise<void>((r) => server.listen(0, r));
const call = async (key: string, path = "/") => {
  const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`, { headers: { "x-api-key": key } });
  await r.text();
  return `${r.status} left ${r.headers.get("ratelimit-remaining")}${r.headers.has("retry-after") ? ` wait ${r.headers.get("retry-after")} s` : ""}`;
};
const seen: string[] = [];
for (let i = 0; i < 4; i++) seen.push(await call("ada"));
console.log("\n" + seen.join(" | "));
assert.deepEqual(seen, ["200 left 2", "200 left 1", "200 left 0", "429 left 0 wait 2 s"]);
assert.equal(await call("bob", "/export"), "200 left 0"); // others are not affected
now = 2;
assert.equal(await call("ada"), "200 left 0"); // whoever waits as told gets through
server.close();
server.closeAllConnections();
