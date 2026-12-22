/**
 * A small, consistent REST API with a long-running job.
 * Run: npx tsx 03-api-development/01-rest/code/orders-api.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";

type OrderRow = { id: string; status: "open" | "shipped" | "cancelled"; total_pence: number; supplier_cost: number; created_at: Date };
type Job = { id: string; status: "processing" | "done"; result?: unknown };
type Reply = { status: number; body?: unknown; headers?: Record<string, string> };
const orders = new Map<string, OrderRow>();
const jobs = new Map<string, Job>();
const newId = (prefix: string) => `${prefix}_${randomBytes(8).toString("hex")}`; // reveals nothing about volume

/** The only way from storage to the outside. supplier_cost is simply not on the list. */
const toOrder = (r: OrderRow) => ({
  id: r.id, status: r.status, total: { amount: r.total_pence, currency: "GBP" }, created_at: r.created_at.toISOString(),
});
const problem = (status: number, code: string, message: string): Reply => ({ status, body: { error: { code, message } } });

type Handler = (params: string[], body: any, query: URLSearchParams) => Reply;
const routes: [RegExp, Record<string, Handler>][] = [
  [/^\/orders$/, {
    GET: (_p, _b, q) => {
      const data = [...orders.values()].filter((o) => !q.has("status") || o.status === q.get("status"));
      return { status: 200, body: { data: data.slice(0, 50).map(toOrder), has_more: data.length > 50 } }; // an object, not a bare array
    },
    POST: (_p, b) => {
      if (!Number.isInteger(b?.total) || b.total <= 0) return problem(422, "invalid_total", "total must be a positive integer (pence)");
      const row: OrderRow = { id: newId("ord"), status: "open", total_pence: b.total, supplier_cost: Math.round(b.total * 0.6), created_at: new Date() };
      orders.set(row.id, row);
      return { status: 201, headers: { Location: `/orders/${row.id}` }, body: toOrder(row) };
    },
  }],
  [/^\/orders\/(\w+)$/, {
    GET: ([id]) => { const o = orders.get(id); return o ? { status: 200, body: toOrder(o) } : problem(404, "not_found", "no such order"); },
  }],
  [/^\/orders\/(\w+)\/cancel$/, {
    POST: ([id]) => {
      const o = orders.get(id);
      if (!o) return problem(404, "not_found", "no such order");
      if (o.status === "shipped") return problem(409, "already_shipped", "a shipped order cannot be cancelled");
      o.status = "cancelled"; // cancelling twice gives the same result
      return { status: 200, body: toOrder(o) };
    },
  }],
  [/^\/reports$/, {
    POST: () => {
      const job: Job = { id: newId("rep"), status: "processing" };
      jobs.set(job.id, job);
      setTimeout(() => Object.assign(job, { status: "done", result: { orders: orders.size } }), 50);
      return { status: 202, headers: { Location: `/reports/${job.id}` }, body: job };
    },
  }],
  [/^\/reports\/(\w+)$/, {
    GET: ([id]) => { const j = jobs.get(id); return j ? { status: 200, body: j } : problem(404, "not_found", "no such report"); },
  }],
];

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url!, "http://x");
  let raw = "";
  for await (const c of req) raw += c;
  const send = (r: Reply) => res.writeHead(r.status, { "Content-Type": "application/json", ...r.headers })
    .end(r.body === undefined ? undefined : JSON.stringify(r.body));
  for (const [pattern, methods] of routes) {
    const m = pattern.exec(url.pathname);
    if (!m) continue;
    const handler = methods[req.method!];
    if (!handler) return void send({ ...problem(405, "method_not_allowed", "not here"), headers: { Allow: Object.keys(methods).join(", ") } });
    try { return void send(handler(m.slice(1), raw ? JSON.parse(raw) : undefined, url.searchParams)); }
    catch { return void send(problem(400, "invalid_json", "cannot parse the body")); }
  }
  send(problem(404, "not_found", "no such route"));
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(base + path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: (await r.json()) as any, headers: r.headers };
};

const created = await call("POST", "/orders", { total: 4999 });
const location = created.headers.get("location")!;
console.log(created.status, location, created.body);
assert.equal(created.status, 201);
assert.deepEqual((await call("GET", location)).body, created.body);
assert.ok(!("supplier_cost" in created.body)); // the internal column stayed inside

assert.equal((await call("POST", "/orders", { total: 49.99 })).status, 422);
assert.equal((await call("DELETE", "/orders")).status, 405);
assert.equal((await call("GET", "/orders/nope")).body.error.code, "not_found");

assert.equal((await call("POST", `${location}/cancel`)).body.status, "cancelled");
const second = (await call("POST", "/orders", { total: 100 })).body.id;
orders.get(second)!.status = "shipped";
const conflict = await call("POST", `/orders/${second}/cancel`);
console.log("cancel a shipped order →", conflict.status, conflict.body.error.code);
assert.equal(conflict.status, 409);
assert.deepEqual((await call("GET", "/orders?status=cancelled")).body.data.length, 1);

const job = await call("POST", "/reports");
assert.equal(job.status, 202);
let polled = job;
for (let polls = 1; polled.body.status !== "done"; polls++) {
  await new Promise((r) => setTimeout(r, 20));
  polled = await call("GET", job.headers.get("location")!);
  console.log(`report, poll ${polls}:`, polled.body.status);
}
assert.deepEqual(polled.body.result, { orders: 2 });
server.close();
server.closeAllConnections();
