/**
 * A job queue in a database table: atomic claims, unique jobs, leases with heartbeat, and four real threads.
 * SQLite stands in for Postgres. It has one writer at a time, so it needs no SKIP LOCKED.
 * Run: npx tsx 09-background-processing/02-database-job-queue/code/db-queue.ts
 */
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const SCHEMA = `
  CREATE TABLE jobs (
    id INTEGER PRIMARY KEY, type TEXT NOT NULL, payload TEXT NOT NULL DEFAULT '{}',
    state TEXT NOT NULL DEFAULT 'ready' CHECK (state IN ('ready', 'running', 'done', 'dead')),
    run_at INT NOT NULL DEFAULT 0, attempts INT NOT NULL DEFAULT 0, lease_until INT, unique_key TEXT);
  CREATE INDEX jobs_ready ON jobs (run_at, id) WHERE state = 'ready';              -- stays small
  CREATE UNIQUE INDEX jobs_unique ON jobs (unique_key) WHERE state IN ('ready', 'running');
  CREATE TABLE log (job INT, worker TEXT);`;

type Job = { id: number; type: string; attempts: number };
let now = 0; // seconds, simulated

class Queue {
  constructor(readonly db: DatabaseSync, private lease = 30) {}
  /** Returns false if the same job is already waiting or running. */
  add(type: string, uniqueKey: string | null = null, runAt = now) {
    return this.db.prepare("INSERT INTO jobs (type, unique_key, run_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").run(type, uniqueKey, runAt).changes === 1;
  }
  claim(): Job | undefined {
    const row = this.db.prepare(`
      UPDATE jobs SET state = 'running', attempts = attempts + 1, lease_until = ?
      WHERE id = (SELECT id FROM jobs WHERE state = 'ready' AND run_at <= ? ORDER BY run_at, id LIMIT 1)
      RETURNING id, type, attempts`).get(now + this.lease, now);
    return row ? ({ ...row } as Job) : undefined;
  }
  /** `attempts` is the fencing token: only the newest owner may extend or finish the job. */
  heartbeat(j: Job) { return this.owned("lease_until = ?", j, now + this.lease); }
  finish(j: Job) { return this.owned("state = 'done', lease_until = ?", j, null); }
  private owned(set: string, j: Job, value: number | null) {
    return this.db.prepare(`UPDATE jobs SET ${set} WHERE id = ? AND attempts = ? AND state = 'running'`).run(value, j.id, j.attempts).changes === 1;
  }
  /** Run this every few seconds: whoever stopped sending heartbeats loses the job. */
  rescue() { return this.db.prepare("UPDATE jobs SET state = 'ready' WHERE state = 'running' AND lease_until < ?").run(now).changes; }
}
const fresh = (lease?: number) => { const db = new DatabaseSync(":memory:"); db.exec(SCHEMA); return new Queue(db, lease); };

// 1. Look first, then take: two workers get the same job
{
  const q = fresh();
  q.add("a"); q.add("b");
  const look = () => (q.db.prepare("SELECT id FROM jobs WHERE state = 'ready' ORDER BY id LIMIT 1").get() as { id: number }).id;
  const [first, second] = [look(), look()]; // both look before either has marked anything
  const claims = [q.claim()!.id, q.claim()!.id];
  console.log(`select, then update: jobs ${first} and ${second}   one statement: jobs ${claims.join(" and ")}`);
  assert.equal(first, second);
  assert.notEqual(claims[0], claims[1]);
}

// 2. The job belongs to the transaction of the data
{
  const q = fresh();
  q.db.exec("CREATE TABLE orders (id INT); BEGIN; INSERT INTO orders VALUES (1)");
  q.add("mail.confirm");
  q.db.exec("ROLLBACK"); // the payment was refused
  console.log("after a rollback:    no order, and no mail about it");
  assert.equal(q.claim(), undefined);
}

// 3. Unique jobs: an impatient user clicks five times
{
  const q = fresh();
  const added = Array.from({ length: 5 }, () => q.add("report.build", "report:ada:2027-01"));
  console.log(`five clicks:         ${added.filter(Boolean).length} job`);
  assert.deepEqual(added, [true, false, false, false, false]);
  q.finish(q.claim()!);
  assert.equal(q.add("report.build", "report:ada:2027-01"), true); // finished, so it may be ordered again
}

// 4. Lease and heartbeat
{
  const q = fresh(30);
  q.add("video.encode");
  const a = q.claim()!;
  for (let i = 0; i < 4; i++) { now += 20; assert.equal(q.heartbeat(a), true); assert.equal(q.rescue(), 0); }
  console.log(`\na job of ${now} s with a lease of 30 s: kept, thanks to the heartbeat`);
  now += 31; // worker A hangs, and no heartbeat comes
  assert.equal(q.rescue(), 1);
  const b = q.claim()!;
  assert.deepEqual([b.id, b.attempts], [a.id, 2]);
  assert.equal(q.heartbeat(a), false); // A wakes up and learns that the job is no longer its own
  assert.equal(q.finish(a), false);
  assert.equal(q.finish(b), true);
  console.log("no heartbeat for 31 s: worker B gets the job, and A's late result is refused");
}

// 5. Four threads, one file, 400 jobs
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "queue-"));
const file = path.join(dir, "queue.db");
{
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL;" + SCHEMA);
  db.exec("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 400) INSERT INTO jobs (type) SELECT 'count' FROM n");
  const CODE = `
const { DatabaseSync } = require("node:sqlite");
const { workerData: { file, name, gate } } = require("node:worker_threads");
const db = new DatabaseSync(file);
db.exec("PRAGMA busy_timeout = 20000; PRAGMA synchronous = OFF");
const claim = db.prepare("UPDATE jobs SET state = 'running', attempts = attempts + 1 WHERE id = (SELECT id FROM jobs WHERE state = 'ready' ORDER BY run_at, id LIMIT 1) RETURNING id");
const log = db.prepare("INSERT INTO log VALUES (?, ?)"), done = db.prepare("UPDATE jobs SET state = 'done' WHERE id = ?");
const g = new Int32Array(gate);
Atomics.add(g, 0, 1);
while (Atomics.load(g, 0) < 4) Atomics.wait(g, 1, 0, 1); // all start together
for (let job; (job = claim.get()); ) { log.run(job.id, name); done.run(job.id); Atomics.wait(g, 1, 0, 1); }
db.close();`;
  const gate = new SharedArrayBuffer(8);
  const exits = await Promise.all(["A", "B", "C", "D"].map((name) => once(new Worker(CODE, { eval: true, workerData: { file, name, gate } }), "exit")));
  assert.deepEqual(exits.flat(), [0, 0, 0, 0]);
  const [{ runs, jobs }] = db.prepare("SELECT count(*) AS runs, count(DISTINCT job) AS jobs FROM log").all() as { runs: number; jobs: number }[];
  const share = (db.prepare("SELECT worker, count(*) AS n FROM log GROUP BY worker ORDER BY worker").all() as { worker: string; n: number }[]).map((r) => `${r.worker} ${r.n}`);
  console.log(`\nfour threads: ${jobs} jobs in ${runs} runs (${share.join(", ")})`);
  assert.deepEqual([runs, jobs], [400, 400]);
  assert.ok(share.length > 1);

  // 6. The query plan: the partial index holds only what is still to be done
  const plan = (db.prepare("EXPLAIN QUERY PLAN SELECT id FROM jobs WHERE state = 'ready' AND run_at <= 5 ORDER BY run_at, id LIMIT 1").get() as { detail: string }).detail;
  console.log(`plan: ${plan}`);
  assert.match(plan, /jobs_ready/);
  db.close();
}
fs.rmSync(dir, { recursive: true, force: true });
