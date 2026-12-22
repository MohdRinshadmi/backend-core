/**
 * The same API twice: without and with access checks. One table of expectations tests every route as every user.
 * Run: npx tsx 08-security/08-broken-access-control/code/access.ts
 */
import http from "node:http";
import { DatabaseSync } from "node:sqlite";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

interface User { id: number; role: "user" | "admin" }
const sessions: Record<string, User> = { ada: { id: 1, role: "user" }, bob: { id: 2, role: "user" }, root: { id: 9, role: "admin" } };
const newDb = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE orders (id INTEGER PRIMARY KEY, owner INT, note TEXT, total INT);
    INSERT INTO orders VALUES (1, 1, 'gift for bob', 50), (2, 2, 'lamp', 40);
    CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, role TEXT);
    INSERT INTO users VALUES (1, 'ada', 'user'), (2, 'bob', 'user'), (9, 'root', 'admin')`);
  return db;
};
type Reply = { status: number; body?: unknown };
type Handler = (c: { db: DatabaseSync; user: User; id: number; body: Record<string, unknown> }) => Reply;
const found = (row: unknown): Reply => (row ? { status: 200, body: row } : { status: 404 });

// ── Version 1: logged in, so it must be all right
const careless: Record<string, Handler> = {
  "GET /orders/:id": ({ db, id }) => found(db.prepare("SELECT * FROM orders WHERE id = ?").get(id)),
  "PATCH /orders/:id": ({ db, id, body }) => {
    for (const [k, v] of Object.entries(body)) if (/^\w+$/.test(k)) db.prepare(`UPDATE orders SET ${k} = ? WHERE id = ?`).run(v as string, id); // every field the client names
    return found(db.prepare("SELECT * FROM orders WHERE id = ?").get(id));
  },
  "PATCH /users/:id": ({ db, id, body }) => {
    for (const [k, v] of Object.entries(body)) if (/^\w+$/.test(k)) db.prepare(`UPDATE users SET ${k} = ? WHERE id = ?`).run(v as string, id);
    return found(db.prepare("SELECT * FROM users WHERE id = ?").get(id));
  },
  "GET /admin/users": ({ db }) => ({ status: 200, body: db.prepare("SELECT * FROM users").all() }), // "the link is hidden anyway"
  "GET /admin/debug": () => ({ status: 200, body: "internal" }),
};

// ── Version 2: the owner is part of the query, fields are picked by name, and each route states who may use it
const pickText = (body: Record<string, unknown>, field: string) => (typeof body[field] === "string" ? (body[field] as string) : undefined);
const strict: Record<string, { allow?: (u: User) => boolean; handler: Handler }> = {
  "GET /orders/:id": { allow: () => true, handler: ({ db, user, id }) => found(db.prepare("SELECT id, note, total FROM orders WHERE id = ? AND owner = ?").get(id, user.id)) },
  "PATCH /orders/:id": {
    allow: () => true,
    handler: ({ db, user, id, body }) => {
      const note = pickText(body, "note");
      if (note === undefined) return { status: 400 };
      return found(db.prepare("UPDATE orders SET note = ? WHERE id = ? AND owner = ? RETURNING id, note, total").get(note, id, user.id));
    },
  },
  "PATCH /users/:id": {
    allow: () => true,
    handler: ({ db, user, id, body }) => {
      const name = pickText(body, "name");
      if (id !== user.id) return { status: 404 };
      return name === undefined ? { status: 400 } : found(db.prepare("UPDATE users SET name = ? WHERE id = ? RETURNING id, name").get(name, id));
    },
  },
  "GET /admin/users": { allow: (u) => u.role === "admin", handler: careless["GET /admin/users"] },
  "GET /admin/debug": { handler: careless["GET /admin/debug"] }, // someone forgot the rule
};
const routes: Record<string, Handler> = Object.fromEntries(Object.entries(strict).map(([route, r]) =>
  [route, (c) => (r.allow?.(c.user) ? r.handler(c) : { status: 403 })])); // no rule means no

// ── A real server for both
async function start(table: Record<string, Handler>) {
  const db = newDb();
  const server = http.createServer(async (req, res) => {
    const user = sessions[String(req.headers["x-user"])]; // stands for a session (Module 02)
    if (!user) return res.writeHead(401).end();
    const id = Number(/\d+$/.exec(req.url!)?.[0]);
    const handler = table[`${req.method} ${req.url!.replace(/\d+$/, ":id")}`];
    let text = "";
    for await (const chunk of req) text += chunk;
    const reply = handler ? handler({ db, user, id, body: text ? JSON.parse(text) : {} }) : { status: 404 };
    res.writeHead(reply.status, { "Content-Type": "application/json" }).end(JSON.stringify(reply.body ?? null));
  });
  await new Promise<void>((r) => server.listen(0, r));
  const url = `http://localhost:${(server.address() as AddressInfo).port}`;
  return {
    async call(who: string, route: string, body?: unknown) {
      const [method, path] = route.split(" ");
      const r = await fetch(url + path, { method, headers: { "x-user": who }, body: body ? JSON.stringify(body) : undefined });
      return { status: r.status, body: r.headers.get("content-type") ? await r.json() : null };
    },
    stop: () => { server.close(); server.closeAllConnections(); },
  };
}

// ── The table: who, what, expected. One line per case, and it runs in the pipeline
const cases: [who: string, route: string, body: unknown, expected: number, why: string][] = [
  ["ada", "GET /orders/1", undefined, 200, "own order"],
  ["bob", "GET /orders/1", undefined, 404, "order of another (IDOR)"],
  ["bob", "PATCH /orders/1", { note: "hacked" }, 404, "change the order of another"],
  ["bob", "PATCH /orders/2", { total: 1 }, 400, "set one's own price (mass assignment)"],
  ["bob", "PATCH /users/2", { role: "admin" }, 400, "make oneself admin (mass assignment)"],
  ["bob", "PATCH /users/2", { name: "Bob" }, 200, "own name"],
  ["bob", "GET /admin/users", undefined, 403, "admin route as a user"],
  ["root", "GET /admin/users", undefined, 200, "admin route as admin"],
  ["root", "GET /admin/debug", undefined, 403, "route without a rule"],
  ["nobody", "GET /orders/1", undefined, 401, "not logged in"],
];
for (const [name, table, expectedHoles] of [["careless", careless, 6], ["strict", routes, 0]] as const) {
  const api = await start(table);
  console.log(`${name}:`);
  let holes = 0;
  for (const [who, route, body, expected, why] of cases) {
    const { status } = await api.call(who, route, body);
    if (status !== expected) holes++;
    if (status !== expected || name === "strict") console.log(`  ${status === expected ? "ok  " : "HOLE"} ${who.padEnd(7)}${route.padEnd(18)} ${status} ${why}`);
  }
  assert.equal(holes, expectedHoles);
  if (name === "careless") assert.equal((await api.call("bob", "GET /admin/users")).body[1].role, "admin"); // bob really is admin now
  api.stop();
}
