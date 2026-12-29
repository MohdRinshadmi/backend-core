/**
 * API tests over real HTTP: nine tests that check what a client sees (status codes, headers, bodies, access rules,
 * concurrency), run against a first version of the API and a fixed one. Then how fast such tests are.
 * Run: npx tsx 13-testing/05-api-tests/code/api.ts
 */
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";

type Order = { id: string; owner: string; item: string; qty: number };
const users: Record<string, { id: string; email: string; passwordHash: string }> = {
  "token-ann": { id: "ann", email: "ann@shop.io", passwordHash: "$2b$12$abc" },
  "token-bob": { id: "bob", email: "bob@shop.io", passwordHash: "$2b$12$def" },
};
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function createApi(fixed: boolean) {
  const orders = new Map<string, Order>(), byKey = new Map<string, string | Promise<string>>();
  let next = 1;
  const send = (res: http.ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));
  };
  const readJson = async (req: http.IncomingMessage) => { let raw = ""; for await (const c of req) raw += c; return JSON.parse(raw); };
  return http.createServer(async (req, res) => {
    try {
      const user = users[(req.headers.authorization ?? "").replace("Bearer ", "")];
      if (!user) return send(res, 401, { error: "unauthorized" });
      if (req.method === "GET" && req.url === "/me") return send(res, 200, fixed ? { id: user.id, email: user.email } : user);
      if (req.method === "POST" && req.url === "/orders") {
        let body: { item?: unknown; qty?: unknown };
        try { body = await readJson(req); } catch (e) { if (fixed) return send(res, 400, { error: "invalid JSON" }); throw e; }
        const errors: Record<string, string> = {};
        if (typeof body.item !== "string" || !body.item) errors.item = "required";
        if (!Number.isInteger(body.qty) || (body.qty as number) < 1) errors.qty = "must be a whole number of at least 1";
        if (Object.keys(errors).length) return send(res, 400, { error: "validation", fields: errors });
        const key = req.headers["idempotency-key"] as string | undefined;
        const create = async () => { await pause(20); const id = `o${next++}`; orders.set(id, { id, owner: user.id, item: body.item as string, qty: body.qty as number }); return id; }; // 20 ms: the database insert
        let id: string;
        if (key && fixed) { if (!byKey.has(key)) byKey.set(key, create()); id = await byKey.get(key)!; } // the first request claims the key at once
        else if (key && byKey.has(key)) id = byKey.get(key) as string;
        else { id = await create(); if (key) byKey.set(key, id); } // check, then insert later: two requests both pass the check
        return send(res, 201, orders.get(id), fixed ? { location: `/orders/${id}` } : {});
      }
      const m = /^\/orders\/(\w+)$/.exec(req.url ?? "");
      if (req.method === "GET" && m) {
        const order = orders.get(m[1]);
        if (!order || (fixed && order.owner !== user.id)) return send(res, 404, { error: "not found" });
        return send(res, 200, order);
      }
      if (req.url === "/boom") throw new Error("connect ECONNREFUSED 10.0.3.7:5432 at Pool.connect (/app/node_modules/pg/lib/pool.js:45)");
      send(res, 404, { error: "not found" });
    } catch (err) {
      send(res, 500, fixed ? { error: "internal error" } : { error: String(err), stack: (err as Error).stack });
    }
  });
}

async function main() {
  const results: Record<string, [boolean, boolean]> = {};
  for (const fixed of [false, true]) {
    const server = createApi(fixed);
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r)); // port 0: any free port, so tests can run in parallel
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const call = (path: string, init: RequestInit & { token?: string } = {}) =>
      fetch(base + path, { ...init, headers: { "content-type": "application/json", ...(init.token ? { authorization: `Bearer ${init.token}` } : {}), ...(init.headers as object) } });
    const post = (body: string, token = "token-ann", headers: Record<string, string> = {}) => call("/orders", { method: "POST", body, token, headers });
    const tests: [string, () => Promise<boolean>][] = [
      ["401 without a token", async () => (await call("/orders/o1")).status === 401],
      ["400 with field errors for a bad body", async () => { const r = await post('{"item":"","qty":0}'); const b = await r.json(); return r.status === 400 && b.fields?.item && b.fields?.qty; }],
      ["400, not 500, for malformed JSON", async () => (await post("{item: mug")).status === 400],
      ["201 with a Location header", async () => { const r = await post('{"item":"mug","qty":2}'); return r.status === 201 && r.headers.get("location") === `/orders/${(await r.json()).id}`; }],
      ["JSON content type on every response", async () => (await call("/orders/zzz", { token: "token-ann" })).headers.get("content-type") === "application/json"],
      ["another user's order is 404", async () => { const o = await (await post('{"item":"lamp","qty":1}')).json(); return (await call(`/orders/${o.id}`, { token: "token-bob" })).status === 404; }],
      ["/me matches its schema: no extra fields", async () => Object.keys(await (await call("/me", { token: "token-ann" })).json()).sort().join() === "email,id"],
      ["500 hides internal details", async () => { const r = await call("/boom", { token: "token-ann" }); const text = await r.text(); return r.status === 500 && !/ECONNREFUSED|node_modules/.test(text); }],
      ["same Idempotency-Key twice at once: one order", async () => {
        const [a, b] = await Promise.all([1, 2].map(() => post('{"item":"desk","qty":1}', "token-ann", { "idempotency-key": "k-42" }).then((r) => r.json())));
        return a.id === b.id;
      }],
    ];
    for (const [name, run] of tests) { (results[name] ??= [false, false])[fixed ? 1 : 0] = await run(); }
    if (fixed) { // ── how fast are API tests? ──
      const t = performance.now();
      for (let i = 0; i < 500; i++) await (await call("/me", { token: "token-ann" })).json();
      const ms = performance.now() - t;
      console.log("1. Nine API tests over real HTTP\n   test                                            first version   fixed");
      for (const [name, [a, b]] of Object.entries(results)) console.log(`   ${name.padEnd(48)} ${(a ? "pass" : "FAIL").padStart(13)}   ${b ? "pass" : "FAIL"}`);
      console.log(`\n2. 500 requests through the real HTTP stack: ${ms.toFixed(0)} ms, ${(ms / 500).toFixed(2)} ms each`);
      assert.ok(ms / 500 < 10);
    }
    server.close();
  }
  const failedFirst = Object.values(results).filter(([a]) => !a).length;
  assert.equal(failedFirst, 6); // three tests pass on both versions: not every test finds a bug, and that is fine
  assert.ok(Object.values(results).every(([, b]) => b));
}
await main();
