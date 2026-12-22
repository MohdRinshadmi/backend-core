/**
 * Three ways to send a confirmation mail: in the request, "fire and forget", and as a stored job.
 * A real process is killed in the middle, to see which mails survive.
 * Run: npx tsx 09-background-processing/01-background-jobs/code/jobs.ts
 */
import { DatabaseSync } from "node:sqlite";
import { fork } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type Mode = "forget" | "job" | "worker";
const MAIL_MS = 400; // a slow mail provider

function open(file: string) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY, type TEXT, payload TEXT, state TEXT DEFAULT 'ready');
    CREATE TABLE IF NOT EXISTS mails (order_id INT)`);
  return db;
}
const count = (db: DatabaseSync, table: string) => (db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;

// ── The child process: a shop that takes five orders, or a worker that works off the jobs ──
async function child(mode: Mode, file: string) {
  const db = open(file);
  const sendMail = async (orderId: number) => { await sleep(MAIL_MS); db.prepare("INSERT INTO mails VALUES (?)").run(orderId); };
  if (mode === "worker") {
    const jobs = db.prepare("SELECT id, payload FROM jobs WHERE state = 'ready'").all() as { id: number; payload: string }[];
    await Promise.all(jobs.map(async (j) => {
      await sendMail((JSON.parse(j.payload) as { orderId: number }).orderId);
      db.prepare("UPDATE jobs SET state = 'done' WHERE id = ?").run(j.id);
    }));
    db.close();
    process.disconnect();
    return;
  }
  for (let id = 1; id <= 5; id++) {
    db.exec("BEGIN");
    db.prepare("INSERT INTO orders VALUES (?)").run(id);
    if (mode === "job") db.prepare("INSERT INTO jobs (type, payload) VALUES ('mail.confirm', ?)").run(JSON.stringify({ orderId: id })); // same transaction
    db.exec("COMMIT");
    if (mode === "forget") void sendMail(id); // nobody waits, nobody remembers
  }
  process.send!("all five customers have their answer");
  await sleep(60_000); // the parent kills us long before
}

// ── The parent ──────────────────────────────────────────────────────────
async function main() {
  const self = fileURLToPath(import.meta.url);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "jobs-"));

  // 1. Kill the shop right after it has answered, then start it again
  console.log("the process dies just after answering five orders:");
  const survived: Record<string, number> = {};
  for (const mode of ["forget", "job"] as const) {
    const file = path.join(dir, `${mode}.db`);
    const shop = fork(self, [mode, file]);
    await once(shop, "message");
    shop.kill("SIGKILL"); // a deploy, a crash, out of memory
    await once(shop, "exit");
    const restarted = fork(self, ["worker", file]);
    await once(restarted, "exit");
    const db = open(file);
    survived[mode] = count(db, "mails");
    console.log(`  ${mode === "forget" ? "fire and forget" : "stored as a job"}   orders ${count(db, "orders")}   mails ${survived[mode]}`);
    assert.equal(count(db, "orders"), 5);
    db.close();
  }
  assert.deepEqual(survived, { forget: 0, job: 5 });

  // 2. The same over HTTP: how long does the customer wait, and what if the provider is down?
  const db = open(path.join(dir, "http.db"));
  let providerUp = true;
  const callProvider = async () => { await sleep(MAIL_MS); if (!providerUp) throw new Error("provider down"); };
  const server = http.createServer(async (req, res) => {
    const reply = (status: number, body: object, headers = {}) => res.writeHead(status, { "content-type": "application/json", ...headers }).end(JSON.stringify(body));
    const found = /^\/jobs\/(\d+)$/.exec(req.url ?? "");
    if (found) {
      const job = db.prepare("SELECT state FROM jobs WHERE id = ?").get(Number(found[1])) as { state: string } | undefined;
      return job ? reply(200, { state: job.state }) : reply(404, {});
    }
    db.prepare("INSERT INTO orders DEFAULT VALUES").run();
    if (req.url === "/orders-waiting") {
      try { await callProvider(); return reply(201, {}); } catch { return reply(500, { error: "something went wrong" }); }
    }
    const { lastInsertRowid } = db.prepare("INSERT INTO jobs (type, payload) VALUES ('mail.confirm', '{}')").run();
    reply(202, { state: "ready" }, { location: `/jobs/${lastInsertRowid}` });
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const post = async (url: string) => {
    const start = performance.now(), res = await fetch(base + url, { method: "POST" });
    await res.arrayBuffer();
    return { status: res.status, ms: Math.round(performance.now() - start), location: res.headers.get("location") };
  };
  await post("/orders"); // warm up
  const waiting = await post("/orders-waiting"), queued = await post("/orders");
  console.log(`\nmail inside the request:  ${waiting.status} after ${waiting.ms} ms`);
  console.log(`mail as a job:            ${queued.status} after ${queued.ms} ms, status at ${queued.location}`);
  assert.ok(waiting.ms >= MAIL_MS - 20 && queued.ms < MAIL_MS / 2);

  providerUp = false;
  const before = count(db, "orders"), failed = await post("/orders-waiting");
  console.log(`provider down:            ${failed.status}, although the order was saved. The customer orders again`);
  assert.equal(failed.status, 500);
  assert.equal(count(db, "orders"), before + 1);
  assert.equal((await post("/orders")).status, 202); // the shop does not even notice

  // 3. The client asks for the result
  const state = async () => ((await (await fetch(base + queued.location)).json()) as { state: string }).state;
  const seen = [await state()];
  db.prepare("UPDATE jobs SET state = 'done'").run(); // the worker, at some later time
  seen.push(await state());
  console.log(`polling ${queued.location}:          ${seen.join(" → ")}`);
  assert.deepEqual(seen, ["ready", "done"]);

  server.close();
  server.closeAllConnections();
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
}

const [mode, file] = process.argv.slice(2);
await (mode ? child(mode as Mode, file) : main());
