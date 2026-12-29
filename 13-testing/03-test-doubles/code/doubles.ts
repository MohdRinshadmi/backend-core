/**
 * Test doubles: stubs, spies, mocks and fakes for a signup service; a mock that hides a real SQL bug and the
 * shared suite that exposes it; and fake timers that make a retry test instant.
 * Run: npx tsx 13-testing/03-test-doubles/code/doubles.ts
 */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mock } from "node:test";

// ── The code under test: dependencies come in as parameters ──
type User = { id: string; email: string; createdAt: number };
interface Users { findByEmail(email: string): User | undefined; insert(u: User): void }
interface Mailer { send(to: string, subject: string): void }
type Deps = { users: Users; mailer: Mailer; now: () => number; newId: () => string };
function signup(email: string, d: Deps): { ok: true; user: User } | { ok: false; reason: string } {
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return { ok: false, reason: "invalid email" };
  if (d.users.findByEmail(email)) return { ok: false, reason: "email taken" };
  const user = { id: d.newId(), email, createdAt: d.now() };
  d.users.insert(user);
  d.mailer.send(email, "Welcome!");
  return { ok: true, user };
}

// ── 1. Five kinds of double, five tests ──
const dummy = {} as never; // passed but never used
const stubUsers = (existing?: User): Users => ({ findByEmail: () => existing, insert: () => {} }); // canned answers
const spyMailer = () => { const sent: [string, string][] = []; return { sent, send: (to: string, s: string) => void sent.push([to, s]) }; }; // records calls
const fixed = { now: () => 1_767_225_600_000, newId: () => "u-1" };
const rows: [string, string, boolean][] = [];
{
  const r = signup("not-an-email", { users: dummy, mailer: dummy, ...fixed });
  rows.push(["dummy", "invalid email is rejected before any dependency is used", !r.ok && r.reason === "invalid email"]);
}
{
  const r = signup("ann@shop.io", { users: stubUsers({ id: "u-0", email: "ann@shop.io", createdAt: 0 }), mailer: spyMailer(), ...fixed });
  rows.push(["stub", "an existing email is refused", !r.ok && r.reason === "email taken"]);
}
{
  const mailer = spyMailer();
  signup("ann@shop.io", { users: stubUsers(), mailer, ...fixed });
  rows.push(["spy", "one welcome email, to the new user", mailer.sent.length === 1 && mailer.sent[0][0] === "ann@shop.io"]);
}
{
  const send = mock.fn<(to: string, s: string) => void>(); // node:test mock: records calls, can check them afterwards
  signup("bob@shop.io", { users: stubUsers({ id: "u-0", email: "bob@shop.io", createdAt: 0 }), mailer: { send }, ...fixed });
  rows.push(["mock", "no email when signup is refused", send.mock.callCount() === 0]);
}
class FakeUsers implements Users { // a working, simpler implementation: an in-memory map
  private byEmail = new Map<string, User>();
  findByEmail(email: string) { return this.byEmail.get(email.toLowerCase()); }
  insert(u: User) { this.byEmail.set(u.email.toLowerCase(), u); }
}
{
  const users = new FakeUsers();
  const first = signup("Ann@Shop.io", { users, mailer: spyMailer(), ...fixed });
  const second = signup("ann@shop.io", { users, mailer: spyMailer(), ...fixed });
  rows.push(["fake", "the same email in other case is refused", first.ok && !second.ok]);
}
console.log("1. Five kinds of test double");
for (const [kind, test, ok] of rows) console.log(`   ${kind.padEnd(6)} ${test.padEnd(58)} ${ok ? "pass" : "FAIL"}`);
assert.ok(rows.every(([, , ok]) => ok));

// ── 2. The double agrees with the test author, not with the database ──
class SqlUsers implements Users {
  constructor(private db: DatabaseSync) {}
  findByEmail(email: string) { return this.db.prepare("SELECT id, email, created_at AS createdAt FROM users WHERE email = ?").get(email) as User | undefined; }
  insert(u: User) { this.db.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)").run(u.id, u.email, u.createdAt); }
}
const sqlite = (schema: string) => { const db = new DatabaseSync(":memory:"); db.exec(schema); return new SqlUsers(db); };
const buggySchema = "CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE, created_at INTEGER)"; // = and UNIQUE are case-sensitive
const fixedSchema = "CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE COLLATE NOCASE, created_at INTEGER)";
// One suite, run against every implementation of Users. This is what keeps a fake honest
const sharedSuite = (make: () => Users) => {
  let n = 0;
  const deps = (users: Users) => ({ users, mailer: spyMailer(), now: fixed.now, newId: () => `u-${++n}` });
  const users = make();
  signup("Ann@Shop.io", deps(users));
  return { "other case refused": !signup("ann@shop.io", deps(users)).ok, "found after insert": users.findByEmail("Ann@Shop.io")?.id === "u-1" };
};
const mockedRepo = (): Users => { const seen: string[] = []; return { findByEmail: (e) => (seen.includes(e.toLowerCase()) ? { id: "u-1", email: e, createdAt: 0 } : undefined), insert: (u) => void seen.push(u.email.toLowerCase()) }; };
console.log("\n2. The same two tests against four implementations of the user store");
const verdicts = { "hand-written mock": sharedSuite(mockedRepo), "fake (Map)": sharedSuite(() => new FakeUsers()), "real SQLite": sharedSuite(() => sqlite(buggySchema)), "SQLite, COLLATE NOCASE": sharedSuite(() => sqlite(fixedSchema)) };
for (const [impl, v] of Object.entries(verdicts)) console.log(`   ${impl.padEnd(24)} ${Object.entries(v).map(([t, ok]) => `${t}: ${ok ? "pass" : "FAIL"}`).join("   ")}`);
console.log("   the mock and the fake said the code was fine; the real database allowed a second account");
assert.equal(verdicts["hand-written mock"]["other case refused"], true);
assert.equal(verdicts["real SQLite"]["other case refused"], false);
assert.equal(verdicts["SQLite, COLLATE NOCASE"]["other case refused"], true);

// ── 3. Fake timers: a retry with backoff, tested in milliseconds ──
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function withRetry<T>(fn: () => Promise<T>, delays: number[]) {
  for (let attempt = 0; ; attempt++) {
    try { return await fn(); } catch (err) { if (attempt >= delays.length) throw err; await sleep(delays[attempt]); }
  }
}
const flaky = () => { let calls = 0; return { fn: async () => { if (++calls < 5) throw new Error("503"); return "ok"; }, calls: () => calls }; };
const delays = [1000, 2000, 4000, 8000]; // production backoff: 15 s in total
mock.timers.enable({ apis: ["setTimeout"] });
let t = performance.now();
const dep = flaky();
const result = withRetry(dep.fn, delays);
let virtual = 0;
for (;;) { await new Promise((r) => setImmediate(r)); if (dep.calls() === 5) break; const next = delays[dep.calls() - 1]; mock.timers.tick(next); virtual += next; } // let promises settle, then jump the clock
const value = await result;
const fakeMs = performance.now() - t;
mock.timers.reset();
t = performance.now();
const real = flaky();
await withRetry(real.fn, delays.map((d) => d / 20)); // real timers, 20x shorter than production, or this would take 15 s
const realMs = performance.now() - t;
console.log("\n3. Retry with backoff 1 s, 2 s, 4 s, 8 s; the dependency fails 4 times");
console.log(`   fake timers: ${value} after ${dep.calls()} calls, ${virtual / 1000} s of virtual time in ${fakeMs.toFixed(1)} ms`);
console.log(`   real timers, delays 20x shorter: ${realMs.toFixed(0)} ms (with production delays: 15 s per test)`);
assert.equal(value, "ok"); assert.equal(virtual, 15_000); assert.ok(fakeMs < 100 && realMs > 700);
