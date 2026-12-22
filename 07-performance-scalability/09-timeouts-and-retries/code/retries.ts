/**
 * Timeouts, backoff with jitter, amplification through layers, and retry budgets.
 * Run: npx tsx 07-performance-scalability/09-timeouts-and-retries/code/retries.ts
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

let seed = 3;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 2 ** 32; };

// ── The client ──────────────────────────────────────────────────────────
class HttpError extends Error { constructor(readonly status: number, readonly retryAfter = 0) { super(`HTTP ${status}`); } }
const TEMPORARY = new Set([408, 429, 502, 503, 504]);
const isTemporary = (e: unknown) => (e instanceof HttpError ? TEMPORARY.has(e.status) : true); // network errors and timeouts
type Options = { method?: string; key?: string; attempts?: number; base?: number; cap?: number; perTry?: number; total?: number };
const backoff = (i: number, base: number, cap: number) => random() * Math.min(cap, base * 2 ** i); // full jitter

async function call(url: string, o: Options = {}) {
  const { method = "GET", attempts = 3, base = 20, cap = 200, perTry = 150, total = 1000 } = o;
  const repeatable = method !== "POST" || o.key !== undefined;
  const deadline = AbortSignal.timeout(total); // one limit for everything together
  for (let i = 0; ; i++) {
    try {
      const signal = AbortSignal.any([deadline, AbortSignal.timeout(perTry)]);
      const r = await fetch(url, { method, signal, headers: o.key ? { "idempotency-key": o.key } : {} });
      const text = await r.text();
      if (!r.ok) throw new HttpError(r.status, Number(r.headers.get("retry-after") ?? 0));
      return text;
    } catch (e) {
      if (deadline.aborted) throw new Error("deadline exceeded");
      if (i + 1 >= attempts || !repeatable || !isTemporary(e)) throw e;
      const wait = Math.max(backoff(i, base, cap), e instanceof HttpError ? e.retryAfter * 1000 : 0);
      await sleep(wait, undefined, { signal: deadline }).catch(() => { throw new Error("deadline exceeded"); });
    }
  }
}

// ── A server with bad days ──────────────────────────────────────────────
const hits = new Map<string, number>();
let aborted = 0, charges = 0;
const done = new Map<string, string>();
const server = http.createServer((req, res) => {
  const path = req.url!, n = (hits.get(path) ?? 0) + 1;
  hits.set(path, n);
  res.on("close", () => { if (!res.writableEnded) aborted++; });
  if (path === "/flaky") { res.statusCode = n < 3 ? 503 : 200; return res.end("at last"); }
  if (path === "/invalid") { res.statusCode = 422; return res.end(); }
  if (path === "/pay") { // does its work, but the first answer never arrives
    const key = req.headers["idempotency-key"] as string | undefined;
    const before = key ? done.get(key) : undefined;
    const result = before ?? `receipt ${++charges}`;
    if (key) done.set(key, result);
    if (n === 1) return; // hangs
    return res.end(result);
  }
  // everything else hangs for ever
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const timed = async (p: Promise<unknown>) => { const t = performance.now(); const r = await p.then(String, (e: Error) => `error: ${e.message}`); return { r, ms: Math.round(performance.now() - t) }; };

assert.equal(await call(`${base}/flaky`), "at last");
assert.equal(hits.get("/flaky"), 3);
await assert.rejects(call(`${base}/invalid`), /422/);
assert.equal(hits.get("/invalid"), 1); // would never get better
const hanging = await timed(call(`${base}/hangs`, { attempts: 100, total: 500 }));
console.log(`a service that hangs: "${hanging.r}" after ${hanging.ms} ms`);
assert.equal(hanging.r, "error: deadline exceeded");
assert.ok(hanging.ms < 2000);
await sleep(50);
assert.ok(aborted >= 2); // the connection is really closed, not only forgotten

const receipt = await call(`${base}/pay`, { method: "POST", key: "order-42" });
console.log(`payment with a lost answer, repeated with a key: ${receipt}, charged ${charges} time(s)`);
assert.equal(charges, 1);
hits.delete("/pay");
await assert.rejects(call(`${base}/pay`, { method: "POST" })); // without a key we do not dare to repeat
assert.equal(hits.get("/pay"), 1);
server.close();
server.closeAllConnections();

// ── 1,000 clients have failed at the same moment ────────────────────────
function waves(delay: (attempt: number) => number) {
  const perSlot = new Map<number, number>(); // requests per 50 ms
  for (let c = 0; c < 1000; c++) { let t = 0; for (let i = 0; i < 4; i++) { t += delay(i); const s = Math.floor(t / 50); perSlot.set(s, (perSlot.get(s) ?? 0) + 1); } }
  return { max: Math.max(...perSlot.values()), slots: perSlot.size, perSlot };
}
const without = waves((i) => 100 * 2 ** i), withJitter = waves((i) => random() * 100 * 2 ** (i + 1)); // the same mean
const draw = (w: ReturnType<typeof waves>) => Array.from({ length: 34 }, (_, s) => " ▁▂▃▄▅▆▇█"[Math.ceil(((w.perSlot.get(s) ?? 0) / 1000) * 8)]).join("");
console.log(`\n1,000 clients come back (time runs to the right, 50 ms per character):`);
console.log(`  without jitter |${draw(without)}| highest peak ${without.max}`);
console.log(`  with jitter    |${draw(withJitter)}| highest peak ${withJitter.max}`);
assert.equal(without.max, 1000);
assert.ok(withJitter.max < 700);

// ── Layers multiply ─────────────────────────────────────────────────────
function layered(layers: number, attempts: number) {
  let reached = 0;
  const run = (layer: number): boolean => {
    if (layer === 0) { reached++; return false; } // the database is down
    for (let i = 0; i < attempts; i++) if (run(layer - 1)) return true;
    return false;
  };
  run(layers);
  return reached;
}
console.log(`\none click, three layers with three attempts each: ${layered(3, 3)} requests to a database that is struggling`);
assert.equal(layered(3, 3), 27);

// ── A budget: repetitions are paid for by successful first attempts ─────
function withBudget(errorRate: number, budget: boolean) {
  let tokens = 10, sent = 0, ok = 0;
  const N = 20_000;
  for (let r = 0; r < N; r++) {
    tokens = Math.min(100, tokens + 0.1); // each request earns a tenth of a repetition
    for (let i = 0; i < 3; i++) {
      if (i > 0 && budget) { if (tokens < 1) break; tokens--; }
      sent++;
      if (random() >= errorRate) { ok++; break; }
    }
  }
  return { load: sent / N, ok: ok / N };
}
console.log("\nerrors   without a budget        with a budget of 10%");
for (const e of [0.02, 1]) {
  const a = withBudget(e, false), b = withBudget(e, true);
  const f = (x: typeof a) => `load x${x.load.toFixed(2)}, ${(x.ok * 100).toFixed(1).padStart(5)}% ok`;
  console.log(`${String(e * 100).padStart(5)}%   ${f(a)}   ${f(b)}`);
  if (e < 0.1) assert.ok(b.ok > 0.999); // brief faults are still hidden
  else { assert.equal(a.load, 3); assert.ok(b.load < 1.11); } // but no storm in a real failure
}
