/**
 * An account whose truth is its events: conflicts, time travel, snapshots, old versions, new reports.
 * Run: npx tsx 06-backend-architecture/11-event-sourcing/code/event-store.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

// ── The rules: two pure functions, no database in sight ─────────────────
type Event =
  | { type: "Opened"; owner: string }
  | { type: "Deposited"; amount: number; channel: string }
  | { type: "Withdrawn"; amount: number }
  | { type: "Closed" };
type Command = { do: "open"; owner: string } | { do: "deposit"; amount: number; channel: string } | { do: "withdraw"; amount: number } | { do: "close" };
type State = { status: "none" | "open" | "closed"; balance: number };
const INITIAL: State = { status: "none", balance: 0 };

/** Calculates only. It must accept everything that ever happened, whatever today's rules say. */
function evolve(s: State, e: Event): State {
  switch (e.type) {
    case "Opened": return { status: "open", balance: 0 };
    case "Deposited": return { ...s, balance: s.balance + e.amount };
    case "Withdrawn": return { ...s, balance: s.balance - e.amount };
    case "Closed": return { ...s, status: "closed" };
  }
}
/** Decides. Returns what happens, or refuses. */
function decide(s: State, c: Command): Event[] {
  if (c.do === "open") {
    if (s.status !== "none") throw new Error("account exists already");
    return [{ type: "Opened", owner: c.owner }];
  }
  if (s.status !== "open") throw new Error(`account is ${s.status}`);
  if (c.do === "close") {
    if (s.balance !== 0) throw new Error("balance must be zero");
    return [{ type: "Closed" }];
  }
  if (!Number.isSafeInteger(c.amount) || c.amount <= 0) throw new Error("invalid amount");
  if (c.do === "deposit") return [{ type: "Deposited", amount: c.amount, channel: c.channel }];
  if (c.amount > s.balance) throw new Error("insufficient funds");
  return [{ type: "Withdrawn", amount: c.amount }];
}
// Tests read like examples
const given = (...events: Event[]) => ({ when: (c: Command) => decide(events.reduce(evolve, INITIAL), c) });
const opened: Event = { type: "Opened", owner: "Ada" }, deposit = (amount: number): Event => ({ type: "Deposited", amount, channel: "bank" });
assert.deepEqual(given(opened, deposit(100)).when({ do: "withdraw", amount: 30 }), [{ type: "Withdrawn", amount: 30 }]);
assert.throws(() => given(opened, deposit(100)).when({ do: "withdraw", amount: 101 }), /insufficient/);
assert.throws(() => given(opened, deposit(1)).when({ do: "close" }), /must be zero/);
assert.throws(() => given(opened, { type: "Closed" }).when({ do: "deposit", amount: 1, channel: "bank" }), /closed/);

// ── The store: append only ──────────────────────────────────────────────
class Conflict extends Error {}
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE events (position INTEGER PRIMARY KEY, stream TEXT NOT NULL, version INT NOT NULL, type TEXT NOT NULL, data TEXT NOT NULL, at TEXT NOT NULL,
                              UNIQUE (stream, version));
         CREATE TABLE snapshots (stream TEXT PRIMARY KEY, version INT, state TEXT);
         CREATE TRIGGER no_update BEFORE UPDATE ON events BEGIN SELECT raise(ABORT, 'events are never changed'); END;
         CREATE TRIGGER no_delete BEFORE DELETE ON events BEGIN SELECT raise(ABORT, 'events are never deleted'); END;`);
let clock = Date.UTC(2026, 0, 1);

/** The first deposits had no channel. Translate when reading; the stored event stays as it was. */
const upcast = (e: any): Event => (e.type === "Deposited" && e.channel === undefined ? { ...e, channel: "unknown" } : e);
function append(stream: string, expected: number, events: object[]) {
  db.exec("BEGIN IMMEDIATE");
  try {
    events.forEach((e, i) => {
      const { type, ...data } = e as { type: string };
      db.prepare("INSERT INTO events (stream, version, type, data, at) VALUES (?, ?, ?, ?, ?)")
        .run(stream, expected + i + 1, type, JSON.stringify(data), new Date((clock += 3_600_000)).toISOString());
    });
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw /UNIQUE/.test(String(e)) ? new Conflict(`${stream} already has version ${expected + 1}`) : e;
  }
}
let eventsRead = 0;
function load(stream: string, o: { until?: string; snapshot?: boolean } = {}) {
  const snap = o.snapshot ? (db.prepare("SELECT version, state FROM snapshots WHERE stream = ?").get(stream) as { version: number; state: string } | undefined) : undefined;
  const rows = db.prepare("SELECT version, type, data FROM events WHERE stream = ? AND version > ? AND at <= ? ORDER BY version")
    .all(stream, snap?.version ?? 0, o.until ?? "9999") as { version: number; type: string; data: string }[];
  eventsRead += rows.length;
  const state = rows.map((r) => upcast({ type: r.type, ...JSON.parse(r.data) })).reduce(evolve, snap ? (JSON.parse(snap.state) as State) : INITIAL);
  return { state, version: rows.at(-1)?.version ?? snap?.version ?? 0 };
}
function handle(stream: string, c: Command, attempts = 3): void {
  const { state, version } = load(stream);
  const events = decide(state, c);
  try { append(stream, version, events); } catch (e) { if (!(e instanceof Conflict) || attempts === 1) throw e; handle(stream, c, attempts - 1); }
}

// 1. Everyday use, and an old event without a channel
handle("acc-1", { do: "open", owner: "Ada" });
append("acc-1", 1, [{ type: "Deposited", amount: 100 }]); // written by version 1 of the program
handle("acc-1", { do: "withdraw", amount: 30 });
assert.deepEqual(load("acc-1").state, { status: "open", balance: 70 });
assert.throws(() => db.exec("UPDATE events SET data = '{}'"), /never changed/);

// 2. Two people at the same time
const a = load("acc-1"), b = load("acc-1");
append("acc-1", a.version, decide(a.state, { do: "withdraw", amount: 50 }));
assert.throws(() => append("acc-1", b.version, decide(b.state, { do: "withdraw", amount: 50 })), Conflict);
assert.throws(() => handle("acc-1", { do: "withdraw", amount: 50 }), /insufficient funds/); // decided again, on the new state
assert.equal(load("acc-1").state.balance, 20);
console.log("two withdrawals of 50 from 70: the second was refused, balance", load("acc-1").state.balance);

// 3. Time travel
const log = db.prepare("SELECT version, type, at FROM events WHERE stream = 'acc-1' ORDER BY version").all() as { version: number; type: string; at: string }[];
for (const e of log) console.log(`  ${e.at.slice(11, 16)}  v${e.version} ${e.type.padEnd(10)} balance ${load("acc-1", { until: e.at }).state.balance}`);
assert.equal(load("acc-1", { until: log[1].at }).state.balance, 100);

// 4. A long stream, with and without a snapshot
handle("acc-2", { do: "open", owner: "Bob" });
append("acc-2", 1, Array.from({ length: 5000 }, (_, i) => ({ type: "Deposited", amount: 1 + (i % 3), channel: i % 2 ? "app" : "bank" })));
eventsRead = 0;
const full = load("acc-2"), readFull = eventsRead;
db.prepare("INSERT INTO snapshots VALUES (?, ?, ?)").run("acc-2", full.version, JSON.stringify(full.state));
handle("acc-2", { do: "withdraw", amount: 10 });
eventsRead = 0;
const quick = load("acc-2", { snapshot: true });
console.log(`loading acc-2: ${readFull} events, with a snapshot ${eventsRead}`);
assert.equal(eventsRead, 1);
assert.deepEqual(quick, load("acc-2")); // a snapshot must never change the result

// 5. A question nobody had thought of: how does the money come in?
const perChannel = new Map<string, number>();
for (const r of db.prepare("SELECT type, data FROM events WHERE type = 'Deposited' ORDER BY position").all() as { type: string; data: string }[]) {
  const e = upcast({ type: r.type, ...JSON.parse(r.data) }) as Extract<Event, { type: "Deposited" }>;
  perChannel.set(e.channel, (perChannel.get(e.channel) ?? 0) + e.amount);
}
console.log("a new report over old events:", Object.fromEntries(perChannel));
assert.equal(perChannel.get("unknown"), 100);
assert.equal([...perChannel.values()].reduce((x, y) => x + y), 100 + full.state.balance);
