/**
 * The lifecycle from both ends: middleware order in the server, timing per stage in the client.
 * Run: npx tsx 01-http-fundamentals/04-request-lifecycle/code/lifecycle.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

type Ctx = { req: http.IncomingMessage; res: http.ServerResponse; trail: string[] };
type Middleware = (ctx: Ctx, next: () => Promise<void>) => Promise<void>;
const compose = (stack: Middleware[]) => (ctx: Ctx) => {
  const run = (i: number): Promise<void> => (i < stack.length ? stack[i](ctx, () => run(i + 1)) : Promise.resolve());
  return run(0);
};

const requestId: Middleware = async (ctx, next) => {
  ctx.res.setHeader("X-Request-Id", randomUUID());
  ctx.trail.push("id in");
  await next();
  ctx.trail.push("id out"); // the way back out
};
const errors: Middleware = async (ctx, next) => {
  ctx.trail.push("errors in");
  try { await next(); }
  catch { if (!ctx.res.headersSent) ctx.res.writeHead(500).end("internal error"); } // no details for the client
  ctx.trail.push("errors out");
};
const auth: Middleware = async (ctx, next) => {
  ctx.trail.push("auth");
  if (!ctx.req.headers.authorization) return void ctx.res.writeHead(401).end(); // stops here
  await next();
};
const handler: Middleware = async (ctx) => {
  ctx.trail.push("handler");
  if (ctx.req.url === "/crash") throw new Error("database password is hunter2");
  await new Promise((r) => setTimeout(r, 50)); // pretend to query a database
  ctx.res.end("hello");
};

const app = compose([requestId, errors, auth, handler]);
let trail: string[] = [];
const server = http.createServer((req, res) => void app({ req, res, trail: (trail = []) }));
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;
const agent = new http.Agent({ keepAlive: true });

function request(path: string, headers: Record<string, string> = {}) {
  return new Promise<{ status: number; body: string; id: unknown; ms: Record<string, string> }>((resolve, reject) => {
    const t0 = performance.now();
    const ms: Record<string, string> = {};
    const mark = (name: string) => () => { ms[name] = (performance.now() - t0).toFixed(1); };
    const req = http.get({ host: "localhost", port, path, headers, agent }, (res) => {
      mark("firstByte")();
      let body = "";
      res.on("data", (c) => (body += c)).on("end", () => {
        mark("total")();
        resolve({ status: res.statusCode!, body, id: res.headers["x-request-id"], ms });
      });
    });
    req.on("socket", (s) => {
      if (!s.connecting) return void (ms.connection = "reused");
      s.once("lookup", mark("dns"));
      s.once("connect", mark("tcp"));
    }).on("error", reject);
  });
}

const ok = await request("/", { authorization: "x" });
assert.deepEqual(trail, ["id in", "errors in", "auth", "handler", "errors out", "id out"]);
console.log("order:", trail.join(" → "));
console.log("new connection (ms, cumulative):", ok.ms);

await new Promise((r) => setTimeout(r, 10)); // let the socket return to the pool
const again = await request("/", { authorization: "x" });
console.log("second request:                 ", again.ms);
assert.equal(again.ms.connection, "reused");

const denied = await request("/");
assert.equal(denied.status, 401);
assert.ok(denied.id); // even a rejected request can be traced
assert.ok(!trail.includes("handler"));

const crash = await request("/crash", { authorization: "x" });
assert.deepEqual([crash.status, crash.body], [500, "internal error"]); // the secret stayed in the server
console.log("early exit and error handling verified");
agent.destroy();
server.close();
