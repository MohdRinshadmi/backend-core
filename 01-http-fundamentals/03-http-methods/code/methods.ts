/**
 * The HTTP methods on one resource, with checks of what each one really does.
 * Run: npx tsx 01-http-fundamentals/03-http-methods/code/methods.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type User = { name?: string; email?: string };
const users = new Map<string, User>();
const ALLOW = "GET, HEAD, PUT, PATCH, DELETE, OPTIONS";
/** Copy only the fields a client may set, so {"role":"admin"} is ignored. */
const pick = (b: any): User => ({
  ...(typeof b?.name === "string" && { name: b.name }),
  ...(typeof b?.email === "string" && { email: b.email }),
});

const server = http.createServer(async (req, res) => {
  const id = /^\/users\/(\w+)$/.exec(req.url ?? "")?.[1];
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body: unknown;
  try { body = raw ? JSON.parse(raw) : undefined; } catch { return void res.writeHead(400).end(); }

  if (req.url === "/users") {
    if (req.method !== "POST") return void res.writeHead(405, { Allow: "POST" }).end();
    const newId = String(users.size + 1); // the server chooses the URL
    users.set(newId, pick(body));
    return void res.writeHead(201, { Location: `/users/${newId}` }).end();
  }
  if (!id) return void res.writeHead(404).end();
  const user = users.get(id);
  switch (req.method) {
    case "GET":
    case "HEAD":
      if (!user) return void res.writeHead(404).end();
      res.writeHead(200, { "Content-Type": "application/json" });
      return void res.end(req.method === "GET" ? JSON.stringify(user) : undefined);
    case "PUT":
      users.set(id, pick(body)); // full replacement
      return void res.writeHead(user ? 204 : 201).end();
    case "PATCH":
      if (!user) return void res.writeHead(404).end();
      users.set(id, { ...user, ...pick(body) }); // merge
      return void res.writeHead(204).end();
    case "DELETE":
      users.delete(id);
      return void res.writeHead(204).end();
    case "OPTIONS":
      return void res.writeHead(204, { Allow: ALLOW }).end();
    default:
      res.writeHead(405, { Allow: ALLOW }).end();
  }
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(base + path, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, text: await r.text(), headers: r.headers };
};

// POST is not idempotent: two calls, two users
assert.equal((await call("POST", "/users", { name: "Ada", email: "ada@x.io" })).headers.get("location"), "/users/1");
await call("POST", "/users", { name: "Ada", email: "ada@x.io" });
assert.equal(users.size, 2);

// PATCH keeps the email, PUT loses it
await call("PATCH", "/users/1", { name: "Ada L.", role: "admin" });
assert.deepEqual(users.get("1"), { name: "Ada L.", email: "ada@x.io" });
await call("PUT", "/users/1", { name: "Ada L." });
assert.deepEqual(users.get("1"), { name: "Ada L." });
console.log("PATCH merged; PUT replaced, so the email is gone");

// PUT and DELETE are idempotent: the state after two calls equals the state after one
await call("PUT", "/users/1", { name: "Ada L." });
assert.deepEqual(users.get("1"), { name: "Ada L." });
await call("DELETE", "/users/2");
await call("DELETE", "/users/2");
assert.equal(users.size, 1);

assert.equal((await call("HEAD", "/users/1")).text, "");
const wrong = await call("POST", "/users/1", {});
console.log("POST /users/1 →", wrong.status, "Allow:", wrong.headers.get("allow"));
assert.equal(wrong.status, 405);
assert.equal((await call("GET", "/nothing")).status, 404);
server.close();
server.closeAllConnections();
