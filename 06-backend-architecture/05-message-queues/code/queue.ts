/**
 * A small message broker on SQLite: acks, visibility timeout, backoff, dead letters. Simulated clock.
 * Run: npx tsx 06-backend-architecture/05-message-queues/code/queue.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

let now = 0; // seconds
type Delivery = { id: number; body: string; attempt: number };

class Queue {
  private db = new DatabaseSync(":memory:");
  constructor(private visibility = 30, private maxAttempts = 3) {
    this.db.exec(`CREATE TABLE messages (id INTEGER PRIMARY KEY, body TEXT, sent_at INT, visible_at INT, attempts INT DEFAULT 0);
                  CREATE TABLE dead (id INTEGER PRIMARY KEY, body TEXT, error TEXT)`);
  }
  send(body: string, delay = 0) {
    this.db.prepare("INSERT INTO messages (body, sent_at, visible_at) VALUES (?, ?, ?)").run(body, now, now + delay);
  }
  /** One statement finds the message and hides it. Two workers can never take the same one. */
  receive(): Delivery | undefined {
    const row = this.db.prepare(`
      UPDATE messages SET visible_at = ?, attempts = attempts + 1
      WHERE id = (SELECT id FROM messages WHERE visible_at <= ? ORDER BY visible_at, id LIMIT 1)
      RETURNING id, body, attempts AS attempt`).get(now + this.visibility, now);
    return row ? ({ ...row } as Delivery) : undefined;
  }
  /** Valid only for the newest delivery. A worker that was too slow gets false. */
  ack(d: Delivery): boolean {
    return this.db.prepare("DELETE FROM messages WHERE id = ? AND attempts = ?").run(d.id, d.attempt).changes === 1;
  }
  fail(d: Delivery, error: string, retry = true) {
    if (!retry || d.attempt >= this.maxAttempts) {
      this.db.exec("BEGIN");
      const moved = this.db.prepare("DELETE FROM messages WHERE id = ? AND attempts = ?").run(d.id, d.attempt).changes;
      if (moved) this.db.prepare("INSERT INTO dead VALUES (?, ?, ?)").run(d.id, d.body, error);
      this.db.exec("COMMIT");
      return;
    }
    const pause = 10 * 2 ** (d.attempt - 1); // add jitter in production
    this.db.prepare("UPDATE messages SET visible_at = ? WHERE id = ? AND attempts = ?").run(now + pause, d.id, d.attempt);
  }
  get dead() { return (this.db.prepare("SELECT body, error FROM dead").all() as { body: string; error: string }[]).map((r) => ({ ...r })); }
  get stats() {
    const r = this.db.prepare("SELECT count(*) AS waiting, coalesce(? - min(sent_at), 0) AS oldest FROM messages").get(now) as { waiting: number; oldest: number };
    return { ...r };
  }
}

// 1. Several workers share the work, and each message goes to one of them
{
  const q = new Queue();
  for (let i = 1; i <= 9; i++) q.send(`job ${i}`);
  const done: Record<string, string[]> = { A: [], B: [], C: [] };
  for (let round = 0; round < 3; round++)
    for (const worker of ["A", "B", "C"]) { const m = q.receive()!; done[worker].push(m.body); assert.ok(q.ack(m)); }
  console.log("shared work:", done);
  assert.equal(new Set(Object.values(done).flat()).size, 9);
  assert.equal(q.receive(), undefined);
}

// 2. A worker dies: the message comes back by itself
{
  const q = new Queue(30);
  q.send("resize photo");
  const first = q.receive()!; // …and the worker is gone
  assert.equal(q.receive(), undefined); // hidden for the others
  now += 31;
  const second = q.receive()!;
  assert.deepEqual([second.body, second.attempt], ["resize photo", 2]);
  // 3. The first worker was not dead, only slow. Both did the work!
  assert.equal(q.ack(first), false); // its delivery is out of date
  assert.equal(q.ack(second), true);
  console.log("after the timeout a second worker got the job; the slow worker's ack was refused");
  console.log("the job ran twice, so it has to be idempotent");
}

// 4. Temporary and permanent errors
{
  const q = new Queue(30, 3);
  q.send("flaky");
  q.send("poison");
  q.send("invalid");
  const attempts: string[] = [];
  const start = now;
  for (; q.stats.waiting > 0; now++) {
    for (let m = q.receive(); m; m = q.receive()) {
      attempts.push(`${m.body}@${now - start}s`);
      if (m.body === "flaky" && m.attempt === 3) q.ack(m); // works the third time
      else if (m.body === "invalid") q.fail(m, "unknown message type", false); // trying again is pointless
      else q.fail(m, "cannot be processed");
    }
  }
  console.log("\nattempts:   ", attempts.join(", "));
  console.log("dead letters:", q.dead);
  assert.deepEqual(attempts.filter((a) => a.startsWith("poison")), ["poison@0s", "poison@10s", "poison@30s"]); // growing pauses
  assert.deepEqual(q.dead.map((d) => d.body).sort(), ["invalid", "poison"]);
}

// 5. What to watch
{
  const q = new Queue();
  q.send("old");
  now += 3600;
  for (let i = 0; i < 500; i++) q.send("new");
  q.send("reminder", 86_400); // visible tomorrow
  const { waiting, oldest } = q.stats;
  console.log(`\n${waiting} waiting looks harmless, but the oldest has waited for ${oldest / 60} minutes`);
  assert.deepEqual([waiting, oldest], [502, 3600]);
}
