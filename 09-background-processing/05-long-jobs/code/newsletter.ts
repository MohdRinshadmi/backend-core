/**
 * A newsletter to many people: checkpoints, a crash at every possible point, OFFSET against keyset, and cancelling.
 * Run: npx tsx 09-background-processing/05-long-jobs/code/newsletter.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

class Crash extends Error {}
const PEOPLE = 20, BATCH = 5;

/** The mail provider. With a key, it recognises repeats, like most payment and some mail APIs. */
class Provider {
  private keys = new Set<string>();
  delivered: number[] = [];
  send(person: number, key?: string) {
    if (key) { if (this.keys.has(key)) return; this.keys.add(key); }
    this.delivered.push(person);
  }
  get duplicates() { return this.delivered.length - new Set(this.delivered).size; }
}
function setup() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE people (id INTEGER PRIMARY KEY, subscribed INT DEFAULT 1);
    CREATE TABLE jobs (id INTEGER PRIMARY KEY, state TEXT, cursor INT DEFAULT 0, done INT DEFAULT 0, total INT, token INT DEFAULT 0, cancel INT DEFAULT 0)`);
  db.exec(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${PEOPLE}) INSERT INTO people (id) SELECT i FROM n`);
  db.exec(`INSERT INTO jobs (id, state, total) VALUES (1, 'ready', ${PEOPLE})`);
  return db;
}
type Row = { state: string; cursor: number; done: number; total: number; token: number; cancel: number };
const job = (db: DatabaseSync) => ({ ...(db.prepare("SELECT * FROM jobs WHERE id = 1").get() as Row) });

type How = { checkpoint: boolean; key: boolean };
/** One run of the worker. `step` is called wherever the process could die. Returns why it stopped. */
function work(db: DatabaseSync, provider: Provider, how: How, step: (where: string) => void = () => {}): string {
  const { token } = db.prepare("UPDATE jobs SET state = 'running', token = token + 1 WHERE id = 1 RETURNING token").get() as { token: number };
  let { cursor, done } = how.checkpoint ? job(db) : { cursor: 0, done: 0 };
  for (;;) {
    if (job(db).cancel) { db.exec("UPDATE jobs SET state = 'cancelled' WHERE id = 1"); return "cancelled"; } // asked between two batches
    const batch = db.prepare("SELECT id FROM people WHERE id > ? AND subscribed = 1 ORDER BY id LIMIT ?").all(cursor, BATCH) as { id: number }[];
    if (!batch.length) break;
    for (const { id } of batch) {
      provider.send(id, how.key ? `newsletter-1:${id}` : undefined);
      step("mail sent");
    }
    cursor = batch.at(-1)!.id;
    done += batch.length;
    // the checkpoint also asks: is this job still mine?
    if (!db.prepare("UPDATE jobs SET cursor = ?, done = ? WHERE id = 1 AND token = ?").run(cursor, done, token).changes) return "lost";
    step("checkpoint saved");
  }
  db.prepare("UPDATE jobs SET state = 'done' WHERE id = 1 AND token = ?").run(token);
  return "done";
}

// 1. The process dies at the n-th point, for every n, and is then started again
console.log(`${PEOPLE} people, batches of ${BATCH}, a crash at every possible point:`);
console.log("                                crashes tried   worst duplicates   anyone missed");
const worst: number[] = [];
for (const [name, how] of [
  ["start again from the top", { checkpoint: false, key: false }],
  ["checkpoint per batch", { checkpoint: true, key: false }],
  ["checkpoint and key per person", { checkpoint: true, key: true }],
] as [string, How][]) {
  let most = 0, missed = 0, tried = 0;
  for (let dieAt = 1; ; dieAt++) {
    const db = setup(), provider = new Provider();
    let n = 0, died = false;
    try { work(db, provider, how, () => { if (++n === dieAt) throw new Crash(); }); } catch (e) { if (!(e instanceof Crash)) throw e; died = true; }
    if (!died) break;
    tried++;
    assert.equal(work(db, provider, how), "done");
    most = Math.max(most, provider.duplicates);
    missed += PEOPLE - new Set(provider.delivered).size;
  }
  console.log(`${name.padEnd(31)} ${String(tried).padStart(13)} ${String(most).padStart(18)} ${String(missed).padStart(15)}`);
  assert.equal(missed, 0);
  worst.push(most);
}
assert.deepEqual(worst, [PEOPLE, BATCH, 0]);

// 2. OFFSET skips somebody when the list changes in between
{
  const seen = (next: (db: DatabaseSync, last: number, count: number) => { id: number }[]) => {
    const db = setup(), got: number[] = [];
    for (let batch = next(db, 0, 0); batch.length; batch = next(db, got.at(-1)!, got.length)) {
      got.push(...batch.map((b) => b.id));
      db.exec("UPDATE people SET subscribed = 0 WHERE id = 2"); // after the first batch, person 2 unsubscribes
    }
    return Array.from({ length: PEOPLE }, (_, i) => i + 1).filter((id) => !got.includes(id));
  };
  const offset = seen((db, _last, count) => db.prepare(`SELECT id FROM people WHERE subscribed = 1 ORDER BY id LIMIT ${BATCH} OFFSET ?`).all(count) as { id: number }[]);
  const keyset = seen((db, last) => db.prepare(`SELECT id FROM people WHERE subscribed = 1 AND id > ? ORDER BY id LIMIT ${BATCH}`).all(last) as { id: number }[]);
  console.log(`\nsomebody unsubscribes meanwhile. Forgotten with OFFSET: person ${offset.join(", ")}   with id > last: ${keyset.join(", ") || "nobody"}`);
  assert.deepEqual([offset, keyset], [[6], []]);
}

// 3. Progress and cancelling
{
  const db = setup(), provider = new Provider();
  const seen = new Set<string>();
  const result = work(db, provider, { checkpoint: true, key: true }, (where) => {
    if (where !== "checkpoint saved") return;
    const j = job(db);
    seen.add(`${(100 * j.done) / j.total}%`);
    if (j.done === 10) db.exec("UPDATE jobs SET cancel = 1 WHERE id = 1"); // the user presses the button
  });
  console.log(`\nprogress ${[...seen].join(", ")}, then the user cancels: ${result}, ${provider.delivered.length} mails are out and stay out`);
  assert.deepEqual([result, provider.delivered.length, job(db).state], ["cancelled", 10, "cancelled"]);
}

// 4. A worker that was believed dead comes back, while a second one is already busy
{
  const db = setup(), provider = new Provider();
  let replaced = false, second = "";
  const first = work(db, provider, { checkpoint: true, key: true }, (where) => {
    if (where === "checkpoint saved" && !replaced) { replaced = true; second = work(db, provider, { checkpoint: true, key: true }); }
  });
  console.log(`two workers on one job: the new one is ${second}, the old one has ${first} it, duplicates ${provider.duplicates}`);
  assert.deepEqual([first, second, provider.duplicates], ["lost", "done", 0]);
}
