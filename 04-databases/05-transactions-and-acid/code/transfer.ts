/**
 * Kill a process in the middle of a transfer, with and without a transaction, and count the money.
 * Run: npx tsx 04-databases/05-transactions-and-acid/code/transfer.ts
 */
import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "acid-"));
const file = path.join(dir, "bank.db");
const db = new DatabaseSync(file);
db.exec(`PRAGMA journal_mode = WAL;
         CREATE TABLE accounts (id INTEGER PRIMARY KEY, balance INTEGER NOT NULL CHECK (balance >= 0));
         CREATE TABLE transfers (id TEXT PRIMARY KEY, from_id INT, to_id INT, amount INT);
         INSERT INTO accounts VALUES (1, 100), (2, 100);`);
const balance = (id: number) => (db.prepare("SELECT balance FROM accounts WHERE id = ?").get(id) as { balance: number }).balance;
const total = () => balance(1) + balance(2);
const reset = () => db.exec("UPDATE accounts SET balance = 100; DELETE FROM transfers");

/** A separate process that takes the money, then dies before paying it in. */
function crashHalfway(inTransaction: boolean) {
  const program = `
    const { DatabaseSync } = require("node:sqlite");
    const db = new DatabaseSync(process.argv[1]);
    if (${inTransaction}) db.exec("BEGIN IMMEDIATE");
    db.exec("UPDATE accounts SET balance = balance - 50 WHERE id = 1");
    process.kill(process.pid, "SIGKILL");                       // no cleanup, no ROLLBACK
    while (true);`;
  const child = spawnSync(process.execPath, ["-e", program, file], { timeout: 20_000 });
  assert.ok(child.status !== 0, "the child was supposed to die");
}

crashHalfway(false);
console.log(`without a transaction: total is ${total()}, so 50 has vanished`);
assert.equal(total(), 150);
reset();
crashHalfway(true);
console.log(`with a transaction:    total is ${total()}, nothing happened`);
assert.equal(total(), 200);

function transaction<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE"); // take the write lock at once
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

/** No overdraft, and safe to repeat with the same id. */
function transfer(id: string, from: number, to: number, amount: number): "done" | "already done" {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error("invalid amount");
  return transaction(() => {
    const isNew = db.prepare("INSERT INTO transfers VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").run(id, from, to, amount).changes === 1;
    if (!isNew) return "already done";
    const taken = db.prepare("UPDATE accounts SET balance = balance - ? WHERE id = ? AND balance >= ?").run(amount, from, amount);
    if (taken.changes !== 1) throw new Error("insufficient funds");
    const given = db.prepare("UPDATE accounts SET balance = balance + ? WHERE id = ?").run(amount, to);
    if (given.changes !== 1) throw new Error("no such account");
    return "done";
  });
}

assert.equal(transfer("t1", 1, 2, 30), "done");
// "Did my COMMIT arrive?" The client cannot know, so it sends the same request again
assert.equal(transfer("t1", 1, 2, 30), "already done");
assert.deepEqual([balance(1), balance(2)], [70, 130]);

assert.throws(() => transfer("t2", 1, 2, 1000), /insufficient funds/);
assert.throws(() => transfer("t3", 1, 99, 10), /no such account/); // money was already taken; ROLLBACK returned it
assert.deepEqual([balance(1), balance(2)], [70, 130]);
// The failed attempt left no record, so t2 can be tried again later
assert.equal((db.prepare("SELECT count(*) AS n FROM transfers").get() as { n: number }).n, 1);
console.log("retry applied once; overdraft and unknown account rolled back; total is still", total());

db.close();
fs.rmSync(dir, { recursive: true });
