/**
 * Server-side sessions with fixation defence, idle + absolute expiry, hashed ids.
 * Run: npx tsx 01-http-fundamentals/11-sessions/code/session-server.ts   (checks itself and exits)
 */
import http from "node:http";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import type { AddressInfo } from "node:net";

type Session = { userId: number | null; idleUntil: number; absoluteUntil: number };
const IDLE = 30 * 60_000;
const ABSOLUTE = 12 * 3_600_000;
const store = new Map<string, Session>(); // stand-in for Redis
const hash = (id: string) => createHash("sha256").update(id).digest("hex");

function create(userId: number | null): string {
  const id = randomBytes(32).toString("base64url");
  store.set(hash(id), { userId, idleUntil: Date.now() + IDLE, absoluteUntil: Date.now() + ABSOLUTE });
  return id;
}
function load(id: string | undefined, now = Date.now()): Session | null {
  if (!id) return null;
  const s = store.get(hash(id));
  if (!s) return null;
  if (now > s.idleUntil || now > s.absoluteUntil) {
    store.delete(hash(id));
    return null;
  }
  s.idleUntil = now + IDLE;
  return s;
}
const sidOf = (req: http.IncomingMessage) => /(?:^|;\s*)sid=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
// Add "Secure" in production. It is left out here because the demo runs on plain HTTP.
const cookie = (id: string, age = 43_200) => `sid=${id}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}`;

const server = http.createServer((req, res) => {
  const sid = sidOf(req);
  const session = load(sid);
  const route = `${req.method} ${req.url}`;
  if (route === "GET /") {
    if (!session) res.setHeader("Set-Cookie", cookie(create(null))); // anonymous session
    return void res.end("home");
  }
  if (route === "POST /login") {
    // A real app verifies a password here (Module 02).
    if (sid) store.delete(hash(sid)); // regenerate: the pre-login id dies
    return void res.writeHead(204, { "Set-Cookie": cookie(create(42)) }).end();
  }
  if (route === "POST /logout") {
    if (sid) store.delete(hash(sid));
    return void res.writeHead(204, { "Set-Cookie": cookie("", 0) }).end();
  }
  if (route === "GET /me") {
    if (session?.userId == null) return void res.writeHead(401).end();
    return void res.end(JSON.stringify({ userId: session.userId }));
  }
  res.writeHead(404).end();
});

await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;
const call = async (method: string, path: string, sid?: string) => {
  const r = await fetch(base + path, { method, headers: sid ? { cookie: `sid=${sid}` } : {} });
  await r.arrayBuffer();
  return { status: r.status, sid: /sid=([^;]*)/.exec(r.headers.get("set-cookie") ?? "")?.[1] };
};

const anon = (await call("GET", "/")).sid!;
assert.equal((await call("GET", "/me", anon)).status, 401);
const loggedIn = (await call("POST", "/login", anon)).sid!;
assert.notEqual(loggedIn, anon);
assert.equal((await call("GET", "/me", loggedIn)).status, 200);
assert.equal((await call("GET", "/me", anon)).status, 401); // fixation attempt fails
assert.equal(store.has(loggedIn), false); // the raw id is never stored
await call("POST", "/logout", loggedIn);
assert.equal((await call("GET", "/me", loggedIn)).status, 401); // a copied cookie is dead too

const old = create(7);
assert.equal(load(old, Date.now() + IDLE + 1), null); // idle expiry
console.log("sessions: login, fixation defence, logout and expiry all verified");
server.close();
server.closeAllConnections();
