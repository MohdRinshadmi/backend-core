/**
 * A server that maps errors to codes, and a client that acts on those codes.
 * Run: npx tsx 01-http-fundamentals/05-status-codes/code/retry.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public headers: Record<string, string> = {}) {
    super(message);
  }
}

const hits: Record<string, number> = {};
function route(method: string, path: string): { status: number; body?: unknown; headers?: Record<string, string> } {
  const n = (hits[path] = (hits[path] ?? 0) + 1);
  if (path === "/orders" && method === "POST") return { status: 201, body: { id: 7 }, headers: { Location: "/orders/7" } };
  if (path === "/flaky") {
    if (n < 3) throw new HttpError(503, "unavailable", "Try again shortly");
    return { status: 200, body: { attempt: n } };
  }
  if (path === "/limited") {
    if (n < 2) throw new HttpError(429, "rate_limited", "Slow down", { "Retry-After": "1" });
    return { status: 200, body: {} };
  }
  if (path === "/private") throw new HttpError(403, "forbidden", "Admins only");
  if (path === "/bug") throw new TypeError("cannot read property 'x' of undefined at /srv/app/secret.ts");
  throw new HttpError(404, "not_found", "No such route");
}

const server = http.createServer((req, res) => {
  let out: ReturnType<typeof route>;
  try { out = route(req.method!, req.url!); }
  catch (e) {
    const err = e instanceof HttpError ? e : new HttpError(500, "internal", "Something went wrong"); // hide the details
    out = { status: err.status, headers: err.headers, body: { error: { code: err.code, message: err.message } } };
  }
  res.writeHead(out.status, { "Content-Type": "application/json", ...out.headers }).end(JSON.stringify(out.body));
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;

const RETRYABLE = new Set([429, 502, 503, 504]);
async function get(path: string, maxAttempts = 4) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(base + path); // note: fetch does not throw on 4xx or 5xx
    if (!RETRYABLE.has(res.status) || attempt === maxAttempts) return { status: res.status, attempt, body: await res.json() as any };
    await res.arrayBuffer(); // drain, so the connection can be reused
    const asked = Number(res.headers.get("retry-after")) * 1000;
    const wait = asked || Math.random() * 50 * 2 ** attempt; // the server's wish, or backoff with jitter
    console.log(`  ${path}: ${res.status}, waiting ${wait.toFixed(0)} ms`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

const flaky = await get("/flaky");
assert.deepEqual([flaky.status, flaky.attempt], [200, 3]);
const t = performance.now();
assert.equal((await get("/limited")).attempt, 2);
assert.ok(performance.now() - t >= 990); // Retry-After was respected

assert.equal((await get("/private")).attempt, 1); // asking again will not help
assert.equal((await get("/nowhere")).status, 404);
const bug = await get("/bug");
assert.equal(bug.status, 500);
assert.ok(!JSON.stringify(bug.body).includes("secret.ts")); // internals stay private
const created = await fetch(base + "/orders", { method: "POST" });
assert.deepEqual([created.status, created.headers.get("location")], [201, "/orders/7"]);
console.log("503 and 429 were retried; 403, 404 and 500 were not");
server.close();
server.closeAllConnections();
