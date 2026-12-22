/**
 * An order saga over three services. It is killed at every possible point and must always end clean.
 * Run: npx tsx 06-backend-architecture/09-sagas/code/saga.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

class Crash extends Error {}
class Refused extends Error {} // a definite "no". Anything else means: unknown, try again.
let step = (_where: string) => {}; // a hook: called wherever a process could die

// ── Three services. Every action carries a key, and repeating it has no effect. ─
class Service {
  private done = new Set<string>();
  private cancelled = new Set<string>();
  history: string[] = [];
  refuse = false;
  timeouts = 0; // how often to do the work, but lose the answer
  constructor(private name: string) {}
  act(key: string) {
    if (this.cancelled.has(key)) throw new Refused(`${this.name}: already cancelled`); // a late action after its compensation
    if (!this.done.has(key)) {
      if (this.refuse) throw new Refused(`${this.name} refused`);
      this.done.add(key);
      this.history.push(`${this.name} done`);
    }
    if (this.timeouts > 0) { this.timeouts--; throw new Error("timeout"); } // it did work, but nobody is told
  }
  undo(key: string) {
    if (this.cancelled.has(key)) return;
    this.cancelled.add(key); // remembered even if the action never arrived
    if (this.done.delete(key)) this.history.push(`${this.name} undone`);
  }
  get active() { return this.done.size; }
}

// ── The orchestrator: its state lives in a table ────────────────────────
type Row = { id: string; status: "running" | "compensating" | "done" | "undone"; step: number };
class Orchestrator {
  constructor(private db: DatabaseSync, private services: Service[]) {
    db.exec("CREATE TABLE IF NOT EXISTS sagas (id TEXT PRIMARY KEY, status TEXT NOT NULL, step INT NOT NULL)");
  }
  start(id: string) {
    this.db.prepare("INSERT INTO sagas VALUES (?, 'running', 0) ON CONFLICT DO NOTHING").run(id);
    step("saga created");
    this.resume(id);
  }
  private save(r: Row) {
    this.db.prepare("UPDATE sagas SET status = ?, step = ? WHERE id = ?").run(r.status, r.step, r.id);
    step(`saved ${r.status} ${r.step}`);
  }
  status(id: string) { return (this.db.prepare("SELECT status FROM sagas WHERE id = ?").get(id) as { status: string } | undefined)?.status; }

  /** Continues from whatever the table says. Called after every start of the process. */
  resume(id: string) {
    const r = { ...(this.db.prepare("SELECT * FROM sagas WHERE id = ?").get(id) as Row) };
    while (r.status === "running") {
      if (r.step === this.services.length) { r.status = "done"; this.save(r); break; }
      try {
        this.repeat(() => this.services[r.step].act(`${id}:${r.step}`));
        step(`action ${r.step} done, not saved`);
        r.step++;
      } catch (e) {
        if (e instanceof Crash) throw e;
        r.status = "compensating"; // refused, or still unknown after several attempts
      }
      this.save(r);
    }
    // Backwards, beginning with the current step: after a timeout it may have taken effect
    while (r.status === "compensating") {
      if (r.step < this.services.length) this.services[r.step].undo(`${id}:${r.step}`);
      step(`compensation ${r.step} done, not saved`);
      if (r.step === 0) r.status = "undone"; else r.step--;
      this.save(r);
    }
  }
  resumeAll() {
    for (const { id } of this.db.prepare("SELECT id FROM sagas WHERE status IN ('running', 'compensating')").all() as { id: string }[]) this.resume(id);
  }
  private repeat(fn: () => void, attempts = 3) {
    for (let i = 1; ; i++) {
      try { return fn(); } catch (e) { if (e instanceof Refused || e instanceof Crash || i === attempts) throw e; } // with pauses in production
    }
  }
}

function scenario(prepare: (s: Service[]) => void, dieAt = 0) {
  const db = new DatabaseSync(":memory:");
  const services = ["stock", "payment", "delivery"].map((n) => new Service(n));
  prepare(services);
  let n = 0, crashed = false;
  step = () => { if (++n === dieAt) { crashed = true; throw new Crash(); } };
  try { new Orchestrator(db, services).start("ord_1"); } catch (e) { if (!(e instanceof Crash)) throw e; }
  const restarted = new Orchestrator(db, services); // a new process: all it has is the table
  restarted.resumeAll();
  return { status: restarted.status("ord_1"), active: services.map((s) => s.active), history: services.flatMap((s) => s.history), crashed, points: n };
}

const good = scenario(() => {});
assert.deepEqual([good.status, good.active], ["done", [1, 1, 1]]);
console.log("everything works:  ", good.status);

const order: string[] = [];
const refused = scenario((s) => {
  s[2].refuse = true;
  for (const x of s) { const undo = x.undo.bind(x); x.undo = (k) => { order.push(k); undo(k); }; }
});
console.log("delivery refused:  ", refused.status, "| compensated:", order.join(" → "));
assert.deepEqual([refused.status, refused.active], ["undone", [0, 0, 0]]);
assert.deepEqual(order, ["ord_1:2", "ord_1:1", "ord_1:0"]); // the reverse order

const flaky = scenario((s) => { s[1].timeouts = 1; });
assert.equal(flaky.status, "done");
assert.equal(flaky.history.filter((h) => h === "payment done").length, 1); // repeated, but charged once
console.log("one timeout:       ", flaky.status, "| charged once, although asked twice");

const unknown = scenario((s) => { s[1].timeouts = 99; });
assert.deepEqual([unknown.status, unknown.active], ["undone", [0, 0, 0]]); // the charge we never heard of was refunded
console.log("payment never answers:", unknown.status, "| the unconfirmed charge was undone as well");

// Now kill the process at every point of every story
const stories: [string, (s: Service[]) => void, string][] = [
  ["all services work", () => {}, "done"],
  ["delivery refuses", (s) => { s[2].refuse = true; }, "undone"],
  ["payment times out", (s) => { s[1].timeouts = 99; }, "undone"],
];
console.log();
for (const [name, prepare, expected] of stories) {
  let dieAt = 1;
  for (; ; dieAt++) {
    const r = scenario(prepare, dieAt);
    if (!r.crashed) break;
    assert.equal(r.status, expected, `${name}, crash at point ${dieAt}`);
    const sum = r.active.reduce((a, b) => a + b, 0);
    assert.ok(expected === "done" ? sum === 3 : sum === 0); // never half
    assert.equal(r.history.length, new Set(r.history).size); // no action had its effect twice
  }
  console.log(`${name.padEnd(18)} killed at ${String(dieAt - 1).padStart(2)} different points: always "${expected}"`);
}
