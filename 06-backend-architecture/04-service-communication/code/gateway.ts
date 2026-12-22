/**
 * A backend for frontend: three services, one page. Parallel calls, optional parts, a deadline.
 * Run: npx tsx 06-backend-architecture/04-service-communication/code/gateway.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const servers: http.Server[] = [];
async function listen(handler: http.RequestListener): Promise<string> {
  const s = http.createServer(handler);
  await new Promise<void>((r) => s.listen(0, r));
  servers.push(s);
  return `http://localhost:${(s.address() as AddressInfo).port}`;
}

// ── Three services. We can make them slow or broken. ────────────────────
const log: { service: string; requestId: string }[] = [];
const state: Record<string, { ms: number; broken: boolean; worked: number }> = {};
async function service(name: string, ms: number, body: unknown): Promise<string> {
  state[name] = { ms, broken: false, worked: 0 };
  return listen(async (req, res) => {
    log.push({ service: name, requestId: String(req.headers["x-request-id"]) });
    if (Date.now() >= Number(req.headers["x-deadline"])) return void res.writeHead(504).end(); // nobody is waiting any more
    if (state[name].broken) return void res.writeHead(500).end();
    await sleep(state[name].ms);
    state[name].worked++;
    res.end(JSON.stringify(body));
  });
}
const products = await service("products", 60, { name: "Lamp", price: 1999 });
const stock = await service("stock", 80, { left: 3 });
const reviews = await service("reviews", 100, [{ stars: 5 }]);

// ── The gateway ─────────────────────────────────────────────────────────
type Context = { requestId: string; deadline: number };
async function call(url: string, ctx: Context): Promise<unknown> {
  const left = ctx.deadline - Date.now();
  if (left <= 0) throw new Error("no time left");
  const res = await fetch(url, {
    signal: AbortSignal.timeout(left),
    headers: { "x-request-id": ctx.requestId, "x-deadline": String(ctx.deadline) },
  });
  if (!res.ok) { await res.arrayBuffer(); throw new Error(`${url} answered ${res.status}`); }
  return res.json();
}
const context = (req: http.IncomingMessage, budgetMs: number): Context => {
  const given = String(req.headers["x-request-id"] ?? "");
  return { requestId: /^[\w-]{8,64}$/.test(given) ? given : randomUUID(), deadline: Date.now() + budgetMs };
};

const gateway = await listen(async (req, res) => {
  const ctx = context(req, 400);
  res.setHeader("x-request-id", ctx.requestId);
  if (req.url === "/slow-page") { // one after the other
    const page = { product: await call(products, ctx), stock: await call(stock, ctx), reviews: await call(reviews, ctx) };
    return void res.end(JSON.stringify(page));
  }
  const [p, s, r] = await Promise.allSettled([call(products, ctx), call(stock, ctx), call(reviews, ctx)]);
  if (p.status === "rejected") return void res.writeHead(502).end(JSON.stringify({ error: "product_unavailable" })); // essential
  res.end(JSON.stringify({
    product: p.value,
    stock: s.status === "fulfilled" ? s.value : null, // useful, but the page works without it
    reviews: r.status === "fulfilled" ? r.value : null,
  }));
});
async function get(path: string, headers: Record<string, string> = {}) {
  const t = performance.now();
  const res = await fetch(gateway + path, { headers });
  return { status: res.status, body: (await res.json()) as any, ms: Math.round(performance.now() - t), id: res.headers.get("x-request-id") };
}

await get("/page"); // warm up
const oneByOne = await get("/slow-page"), parallel = await get("/page");
console.log(`one after another: ${oneByOne.ms} ms, in parallel: ${parallel.ms} ms`);
assert.deepEqual(oneByOne.body, parallel.body);
assert.ok(parallel.ms < oneByOne.ms);

// The same ID reaches every service, so one search finds the whole story
log.length = 0;
assert.equal((await get("/page", { "x-request-id": "req-from-app-1" })).id, "req-from-app-1");
assert.deepEqual(log.map((l) => l.requestId), Array(3).fill("req-from-app-1"));

// A useful part is missing: the page still works
state.reviews.broken = true;
const degraded = await get("/page");
console.log("reviews down: ", degraded.status, JSON.stringify(degraded.body));
assert.equal(degraded.status, 200);
assert.equal(degraded.body.reviews, null);
assert.equal(degraded.body.product.name, "Lamp");
state.reviews.broken = false;

// A slow part costs at most the budget
state.stock.ms = 5000;
const bounded = await get("/page");
console.log(`stock hangs:   ${bounded.status} after ${bounded.ms} ms, stock: ${bounded.body.stock}`);
assert.ok(bounded.status === 200 && bounded.body.stock === null && bounded.ms < 2000);
state.stock.ms = 80;

// An essential part is missing: a clear error
state.products.broken = true;
const failed = await get("/page");
console.log("products down:", failed.status, failed.body.error);
assert.equal(failed.status, 502);
state.products.broken = false;

// A request that arrives after its deadline is refused without doing the work
const before = state.products.worked;
const late = await fetch(products, { headers: { "x-deadline": String(Date.now() - 1) } });
await late.arrayBuffer();
assert.equal(late.status, 504);
assert.equal(state.products.worked, before);
for (const s of servers) { s.close(); s.closeAllConnections(); }
process.exit(0); // the hanging stock request would keep the process alive for a few seconds
