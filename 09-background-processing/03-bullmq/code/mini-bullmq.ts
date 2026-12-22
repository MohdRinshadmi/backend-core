/**
 * What BullMQ does inside: the lists of a job's life, locks that are renewed, and stalled jobs.
 * The main thread plays Redis. The workers are real threads, so a blocked event loop is really blocked.
 * Run: npx tsx 09-background-processing/03-bullmq/code/mini-bullmq.ts
 */
import { Worker } from "node:worker_threads";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

type State = "waiting" | "active" | "delayed" | "completed" | "failed";
type Options = { attempts?: number; backoff?: number; delay?: number; priority?: number; jobId?: string; removeOnComplete?: boolean };
type Job = { id: string; name: string; opts: Options; attemptsMade: number; stalled: number; runAt: number; lock?: { token: string; until: number }; error?: string };

// ── "Redis": one hash of jobs, and one list or sorted set per state ─────
class Queue {
  jobs = new Map<string, Job>();
  lists: Record<State, string[]> = { waiting: [], active: [], delayed: [], completed: [], failed: [] };
  events: string[] = [];
  private next = 1;
  constructor(private clock: () => number, private lockMs = 30_000, private maxStalledCount = 1) {}

  add(name: string, opts: Options = {}) {
    const id = opts.jobId ?? String(this.next++);
    if (this.jobs.has(id)) return id; // the same jobId: ignored as long as the old job still exists
    this.jobs.set(id, { id, name, opts, attemptsMade: 0, stalled: 0, runAt: this.clock() + (opts.delay ?? 0) });
    this.move(id, opts.delay ? "delayed" : "waiting");
    return id;
  }
  private move(id: string, to: State) {
    for (const list of Object.values(this.lists)) { const i = list.indexOf(id); if (i >= 0) list.splice(i, 1); }
    this.lists[to].push(id);
    this.events.push(`${this.jobs.get(id)!.name}:${to}`);
  }
  take(token: string): Job | undefined {
    for (const id of [...this.lists.delayed]) if (this.jobs.get(id)!.runAt <= this.clock()) this.move(id, "waiting");
    // without a priority comes first, then 1, 2, 3 …
    const id = [...this.lists.waiting].sort((a, b) => (this.jobs.get(a)!.opts.priority ?? 0) - (this.jobs.get(b)!.opts.priority ?? 0))[0];
    if (!id) return;
    const job = this.jobs.get(id)!;
    job.lock = { token, until: this.clock() + this.lockMs };
    this.move(id, "active");
    return job;
  }
  private owned(id: string, token: string) { const j = this.jobs.get(id); return j?.lock?.token === token ? j : undefined; }
  extend(id: string, token: string) { const j = this.owned(id, token); if (j) j.lock!.until = this.clock() + this.lockMs; return Boolean(j); }
  complete(id: string, token: string) {
    const j = this.owned(id, token);
    if (!j) return false; // "Missing lock for job …"
    j.lock = undefined;
    this.move(id, "completed");
    if (j.opts.removeOnComplete) { this.lists.completed.pop(); this.jobs.delete(id); }
    return true;
  }
  fail(id: string, token: string, error: string, unrecoverable = false) {
    const j = this.owned(id, token);
    if (!j) return;
    j.lock = undefined;
    j.error = error;
    if (++j.attemptsMade >= (j.opts.attempts ?? 1) || unrecoverable) return this.move(id, "failed"); // the default is ONE attempt
    j.runAt = this.clock() + (j.opts.backoff ?? 0) * 2 ** (j.attemptsMade - 1);
    this.move(id, "delayed");
  }
  checkStalled() {
    for (const id of [...this.lists.active]) {
      const j = this.jobs.get(id)!;
      if (j.lock!.until >= this.clock()) continue;
      j.lock = undefined;
      if (++j.stalled > this.maxStalledCount) { j.error = "job stalled more than allowable limit"; this.move(id, "failed"); } else this.move(id, "waiting");
    }
  }
}

// 1. The life of a job, with a simulated clock
{
  let now = 0;
  const q = new Queue(() => now);
  q.add("mail", { attempts: 3, backoff: 1000 });
  const times: number[] = [];
  for (; q.lists.failed.length === 0; now += 100) { const j = q.take("w1"); if (j) { times.push(now); q.fail(j.id, "w1", "timeout"); } }
  console.log("attempts 3, backoff 1 s:", times.map((t) => `${t / 1000} s`).join(", "));
  assert.deepEqual(times, [0, 1000, 3000]);

  q.add("no options");
  const j = q.take("w1")!;
  q.fail(j.id, "w1", "timeout");
  console.log("no options:              one error, and the job has failed for good");
  assert.ok(q.lists.failed.includes(j.id));

  for (const [name, priority] of [["p10", 10], ["p1", 1], ["none", undefined], ["p5", 5]] as const) q.add(name, { priority });
  const order = [1, 2, 3, 4].map(() => q.take("w1")!.name);
  console.log("order by priority:      ", order.join(", "));
  assert.deepEqual(order, ["none", "p1", "p5", "p10"]);
}

// 2. The same jobId, and when it counts as "the same" no longer
{
  for (const removeOnComplete of [false, true]) {
    const q = new Queue(() => 0);
    q.add("invoice", { jobId: "invoice-7", removeOnComplete });
    q.add("invoice", { jobId: "invoice-7", removeOnComplete });
    assert.equal(q.lists.waiting.length, 1);
    q.complete(q.take("w")!.id, "w");
    q.add("invoice", { jobId: "invoice-7", removeOnComplete });
    console.log(`jobId again after completion, removeOnComplete ${String(removeOnComplete).padEnd(5)}: ${q.lists.waiting.length ? "runs a second time" : "ignored"}`);
    assert.equal(q.lists.waiting.length, removeOnComplete ? 1 : 0);
  }
}

// 3. Stalled: a worker thread that cannot renew its lock
const LOCK = 300, WORK = 1000;
const CODE = `
const { parentPort, workerData: { kind, LOCK, WORK } } = require("node:worker_threads");
const { Worker } = require("node:worker_threads");
const block = "const end = Date.now() + " + WORK + "; while (Date.now() < end);";
parentPort.on("message", async (id) => {
  parentPort.postMessage({ type: "started", id });
  const renew = setInterval(() => parentPort.postMessage({ type: "extend", id }), LOCK / 3);
  if (kind === "waits") await new Promise((r) => setTimeout(r, WORK));                              // I/O: the loop is free
  if (kind === "blocks") { const end = Date.now() + WORK; while (Date.now() < end); }              // CPU: the loop stands still
  if (kind === "sandboxed") await new Promise((r) => new Worker(block, { eval: true }).on("exit", r)); // CPU, but in its own thread
  clearInterval(renew);
  parentPort.postMessage({ type: "done", id });
});`;
console.log(`\na job of ${WORK} ms with a lock of ${LOCK} ms, renewed every ${LOCK / 3} ms:`);
for (const [kind, expected] of [["waits", 1], ["sandboxed", 1], ["blocks", 2]] as const) {
  const q = new Queue(() => Date.now(), LOCK);
  const id = q.add("encode");
  let starts = 0, refused = 0;
  const pool = ["A", "B"].map((token) => {
    const thread = new Worker(CODE, { eval: true, workerData: { kind, LOCK, WORK } });
    const w = { token, thread, busy: false };
    thread.on("message", (m: { type: "started" | "extend" | "done"; id: string }) => {
      if (m.type === "started") starts++;
      if (m.type === "extend") q.extend(m.id, token);
      if (m.type === "done") { w.busy = false; if (!q.complete(m.id, token)) refused++; }
    });
    return w;
  });
  await Promise.all(pool.map((w) => new Promise((r) => w.thread.once("online", r))));
  for (let t = 0; t < 1000 && (!q.lists.completed.includes(id) && q.lists.failed.length === 0 || pool.some((w) => w.busy)); t++) {
    q.checkStalled();
    for (const w of pool) if (!w.busy) { const j = q.take(w.token); if (j) { w.busy = true; w.thread.postMessage(j.id); } }
    await sleep(20);
  }
  await Promise.all(pool.map((w) => w.thread.terminate()));
  const end = q.lists.completed.includes(id) ? "completed" : `failed: ${q.jobs.get(id)!.error}`;
  console.log(`  ${kind.padEnd(10)} started ${starts} ×, ${end}${refused ? `. ${refused} finished results refused` : ""}`);
  assert.equal(starts, expected);
  assert.equal(end === "completed", expected === 1);
}
