/**
 * Stopping a real worker process in three ways, payloads during a deploy, and how many workers you need.
 * On Windows, SIGTERM kills at once, so the parent asks by message. In a container, SIGTERM does the same.
 * Run: npx tsx 09-background-processing/09-operating-workers/code/worker.ts
 */
import { DatabaseSync } from "node:sqlite";
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const open = (file: string) => { const db = new DatabaseSync(file); db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000"); return db; };

// ── The worker: one job at a time, and an orderly end ───────────────────
async function worker(file: string, graceMs: number) {
  const db = open(file), stopping = new AbortController();
  let current: { id: number } | undefined;
  const stop = () => {
    if (stopping.signal.aborted) return;
    stopping.abort(); // 1. take nothing new
    setTimeout(() => { // 3. out of time: hand the job back, so that nobody has to wait for the lease
      if (current) db.prepare("UPDATE jobs SET state = 'ready' WHERE id = ? AND state = 'running'").run(current.id);
      process.exit(0);
    }, graceMs).unref();
  };
  process.on("SIGTERM", stop);
  process.on("message", stop);
  while (!stopping.signal.aborted) {
    current = db.prepare("UPDATE jobs SET state = 'running' WHERE id = (SELECT id FROM jobs WHERE state = 'ready' ORDER BY id LIMIT 1) RETURNING id, ms").get() as { id: number; ms: number } | undefined;
    if (!current) { await sleep(20); continue; }
    process.send!("started");
    await sleep((current as { id: number; ms: number }).ms); // 2. the current job may finish
    db.prepare("UPDATE jobs SET state = 'done' WHERE id = ?").run(current.id);
    current = undefined;
  }
  db.close();
  process.disconnect(); // nothing left to do, so the process ends by itself
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "worker-"));
  // 1. Stop in the middle of the first of three jobs
  console.log("a worker is stopped during job 1 of 3       job 1     others");
  const ends: string[] = [];
  for (const [name, jobMs, graceMs, how] of [
    ["killed at once", 600, 0, "kill"],
    ["asked, job of 0.6 s, grace 5 s", 600, 5000, "ask"],
    ["asked, job of 60 s, grace 0.5 s", 60_000, 500, "ask"],
  ] as const) {
    const file = path.join(dir, `${ends.length}.db`), db = open(file);
    db.exec(`CREATE TABLE jobs (id INTEGER PRIMARY KEY, ms INT, state TEXT DEFAULT 'ready'); INSERT INTO jobs (ms) VALUES (${jobMs}), (${jobMs}), (${jobMs})`);
    const process_ = fork(fileURLToPath(import.meta.url), [file, String(graceMs)]);
    const exit = once(process_, "exit");
    await once(process_, "message"); // job 1 has started
    if (how === "kill") process_.kill("SIGKILL"); else process_.send("stop");
    await exit;
    const states = (db.prepare("SELECT state FROM jobs ORDER BY id").all() as { state: string }[]).map((r) => r.state);
    console.log(`  ${name.padEnd(40)}  ${states[0].padEnd(8)}  ${states.slice(1).join(", ")}${states[0] === "running" ? "   ← stuck until the lease ends" : ""}`);
    ends.push(states[0]);
    assert.deepEqual(states.slice(1), ["ready", "ready"]);
    db.close();
  }
  assert.deepEqual(ends, ["running", "done", "ready"]);
  fs.rmSync(dir, { recursive: true, force: true });

  // 2. During a deploy, old and new code run side by side
  type V1 = { v: 1; name: string }; type V2 = { v: 2; first: string; last: string };
  const upgrade = (p: V1 | V2): V2 => (p.v === 1 ? { v: 2, first: p.name.split(" ")[0], last: p.name.split(" ").slice(1).join(" ") } : p);
  const newWorker = (p: { v: number }) => (p.v > 2 ? "put back" : `hello ${upgrade(p as V1 | V2).first}`);
  const oldWorker = (p: { v: number }) => (p.v > 1 ? "put back" : `hello ${(p as V1).name.split(" ")[0]}`); // unknown version: not mine, and no error
  const [v1, v2] = [{ v: 1, name: "Ada Lovelace" }, { v: 2, first: "Ada", last: "Lovelace" }];
  console.log("\n             job v1       job v2");
  console.log(`old worker   ${oldWorker(v1).padEnd(12)} ${oldWorker(v2)}`);
  console.log(`new worker   ${newWorker(v1).padEnd(12)} ${newWorker(v2)}`);
  assert.deepEqual([oldWorker(v1), oldWorker(v2), newWorker(v1), newWorker(v2)], ["hello Ada", "put back", "hello Ada", "hello Ada"]);

  // 3. How many workers? 50 jobs per second, 0.8 s each
  const rate = 50, seconds = 0.8, needed = rate * seconds;
  console.log(`\n${rate} jobs/s of ${seconds} s keep ${needed} workers busy all the time`);
  console.log("workers   busy    backlog after 1 h   time to clear 10,000 waiting jobs");
  const rows = [38, 40, 50, 60].map((workers) => {
    const capacity = workers / seconds;
    const backlog = Math.round(Math.max(0, rate - capacity) * 3600), clear = capacity > rate ? 10_000 / (capacity - rate) / 60 : Infinity;
    console.log(`${String(workers).padStart(7)}  ${String(Math.min(100, Math.round((100 * needed) / workers))).padStart(4)} %  ${String(backlog).padStart(18)}   ${clear === Infinity ? "never" : `${Math.round(clear)} min`}`);
    return { backlog, clear };
  });
  assert.equal(needed, 40);
  assert.equal(rows[0].backlog, 9000);
  assert.equal(rows[1].clear, Infinity); // exactly enough is not enough
  assert.ok(rows[3].clear < rows[2].clear);
}

const [file, grace] = process.argv.slice(2);
await (file ? worker(file, Number(grace)) : main());
