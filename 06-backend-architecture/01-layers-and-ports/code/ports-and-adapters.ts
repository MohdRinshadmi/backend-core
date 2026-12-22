/**
 * One business rule, served by exchangeable adapters. The same contract test checks every store.
 * Run: npx tsx 06-backend-architecture/01-layers-and-ports/code/ports-and-adapters.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import type { AddressInfo } from "node:net";

// ── Core: rules and ports. Nothing here knows about HTTP or SQL. ────────
type User = { id: string; email: string; createdAt: Date };
interface UserStore {
  /** Reports the conflict itself: "check, then add" would be a race. */
  add(user: User): Promise<"added" | "email_taken">;
  countSince(date: Date): Promise<number>;
}
interface Mailer { queueWelcome(to: string): Promise<void> }
interface Clock { now(): Date }
type Result = { ok: true; id: string } | { ok: false; reason: "invalid_email" | "email_taken" | "daily_limit" };

const makeRegister = (d: { users: UserStore; mailer: Mailer; clock: Clock; newId: () => string; dailyLimit: number }) =>
  async (input: { email: string }): Promise<Result> => {
    const email = input.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) return { ok: false, reason: "invalid_email" };
    const today = new Date(d.clock.now());
    today.setUTCHours(0, 0, 0, 0);
    if ((await d.users.countSince(today)) >= d.dailyLimit) return { ok: false, reason: "daily_limit" };
    const id = d.newId();
    if ((await d.users.add({ id, email, createdAt: d.clock.now() })) === "email_taken") return { ok: false, reason: "email_taken" };
    await d.mailer.queueWelcome(email);
    return { ok: true, id };
  };

// ── Adapters for the store ──────────────────────────────────────────────
class MemoryUsers implements UserStore {
  private byEmail = new Map<string, User>();
  async add(u: User) {
    if (this.byEmail.has(u.email)) return "email_taken" as const;
    this.byEmail.set(u.email, u);
    return "added" as const;
  }
  async countSince(d: Date) { return [...this.byEmail.values()].filter((u) => u.createdAt >= d).length; }
}
class SqliteUsers implements UserStore {
  private db = new DatabaseSync(":memory:");
  constructor() { this.db.exec("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL)"); }
  async add(u: User) {
    const r = this.db.prepare("INSERT INTO users VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING").run(u.id, u.email, u.createdAt.toISOString());
    return r.changes === 1 ? ("added" as const) : ("email_taken" as const);
  }
  async countSince(d: Date) {
    return (this.db.prepare("SELECT count(*) AS n FROM users WHERE created_at >= ?").get(d.toISOString()) as { n: number }).n;
  }
}

/** What every UserStore must do, whatever it is made of. */
async function storeContract(name: string, make: () => UserStore) {
  const s = make();
  const at = (iso: string) => new Date(iso);
  assert.equal(await s.add({ id: "1", email: "ada@x.io", createdAt: at("2026-01-01T10:00:00Z") }), "added");
  assert.equal(await s.add({ id: "2", email: "ada@x.io", createdAt: at("2026-01-02T10:00:00Z") }), "email_taken");
  assert.equal(await s.add({ id: "3", email: "bob@x.io", createdAt: at("2026-01-02T00:00:00Z") }), "added");
  assert.equal(await s.countSince(at("2026-01-02T00:00:00Z")), 1); // the limit itself is included
  console.log(`contract holds for ${name}`);
}
await storeContract("MemoryUsers", () => new MemoryUsers());
await storeContract("SqliteUsers", () => new SqliteUsers());

// ── Testing the rules: fakes, a fixed clock, no waiting ─────────────────
const sent: string[] = [];
let now = new Date("2026-01-01T23:59:00Z");
let n = 0;
const register = makeRegister({
  users: new MemoryUsers(), mailer: { queueWelcome: async (to) => { sent.push(to); } }, clock: { now: () => now }, newId: () => `id-${++n}`, dailyLimit: 2,
});
assert.deepEqual(await register({ email: " Ada@X.io " }), { ok: true, id: "id-1" });
assert.deepEqual(await register({ email: "ada@x.io" }), { ok: false, reason: "email_taken" });
assert.deepEqual(await register({ email: "nope" }), { ok: false, reason: "invalid_email" });
assert.equal((await register({ email: "bob@x.io" })).ok, true);
assert.deepEqual(await register({ email: "cy@x.io" }), { ok: false, reason: "daily_limit" });
now = new Date("2026-01-02T00:01:00Z"); // two minutes later, a new day
assert.equal((await register({ email: "cy@x.io" })).ok, true);
assert.deepEqual(sent, ["ada@x.io", "bob@x.io", "cy@x.io"]);
console.log("rules checked, including midnight, without a database");

// ── The composition root, and an HTTP adapter that only translates ──────
const live = makeRegister({
  users: new SqliteUsers(), mailer: { queueWelcome: async () => {} }, clock: { now: () => new Date() }, newId: randomUUID, dailyLimit: 1000,
});
const STATUS = { invalid_email: 422, email_taken: 409, daily_limit: 429 } as const; // HTTP's view of the core's answers
const server = http.createServer(async (req, res) => {
  let raw = "";
  for await (const c of req) raw += c;
  const r = await live({ email: String(JSON.parse(raw).email) });
  res.writeHead(r.ok ? 201 : STATUS[r.reason], { "Content-Type": "application/json" }).end(JSON.stringify(r));
});
await new Promise<void>((r) => server.listen(0, r));
const post = async (email: string) =>
  (await fetch(`http://localhost:${(server.address() as AddressInfo).port}/`, { method: "POST", body: JSON.stringify({ email }) })).status;
const statuses = [await post("ada@x.io"), await post("ADA@x.io"), await post("x")];
console.log("the same rules over HTTP and SQLite:", statuses);
assert.deepEqual(statuses, [201, 409, 422]);
server.close();
server.closeAllConnections();
