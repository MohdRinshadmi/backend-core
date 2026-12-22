/**
 * Someone runs DELETE without WHERE. Restore to the moment before, and rescue the rows.
 * Run: npx tsx 04-databases/11-backups-and-operations/code/restore.ts
 */
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "backup-"));
const file = (name: string) => path.join(dir, name);
const live = new DatabaseSync(file("live.db"));
live.exec("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer TEXT NOT NULL, total INTEGER NOT NULL)");

// The archived log. Postgres archives WAL files; we store statements, which shows the same idea.
type Change = { at: number; sql: string; args: SQLInputValue[] };
const archive: Change[] = [];
let clock = 0; // minutes since the start
function execute(sql: string, ...args: SQLInputValue[]): number {
  const { changes } = live.prepare(sql).run(...args);
  archive.push({ at: ++clock, sql, args });
  return Number(changes);
}
const count = (db: DatabaseSync) => (db.prepare("SELECT count(*) AS n FROM orders").get() as { n: number }).n;
const order = (id: number) => execute("INSERT INTO orders VALUES (?, ?, ?)", id, `Customer ${id}`, id * 100);

// A normal day
for (let id = 1; id <= 1000; id++) order(id);
live.prepare("VACUUM INTO ?").run(file("base.db")); // a consistent copy while the database is in use
const base = { path: file("base.db"), at: clock };
for (let id = 1001; id <= 1200; id++) order(id);
execute("UPDATE orders SET total = 0 WHERE id = 7"); // a legitimate change after the backup

// The accident: the WHERE was forgotten
const deleted = execute("DELETE FROM orders");
const accident = clock;
for (let id = 1201; id <= 1205; id++) order(id); // the shop is still open
console.log(`minute ${accident}: ${deleted} orders deleted; ${count(live)} new orders have arrived since`);

/** Base backup + replay of the log, always into a new file. */
function restore(name: string, until: number): DatabaseSync {
  fs.copyFileSync(base.path, file(name));
  const db = new DatabaseSync(file(name));
  db.exec("BEGIN");
  for (const c of archive) if (c.at > base.at && c.at <= until) db.prepare(c.sql).run(...c.args);
  db.exec("COMMIT");
  const { integrity_check } = db.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
  assert.equal(integrity_check, "ok"); // a restore without a check is only a hope
  return db;
}

// The nightly backup alone would lose everything since it was made
const nightly = restore("nightly.db", base.at);
console.log(`nightly backup only:      ${count(nightly)} orders, 200 missing`);
assert.equal(count(nightly), 1000);

// One change too late, and the mistake is replayed as well
const tooLate = restore("too-late.db", accident);
assert.equal(count(tooLate), 0);

const started = performance.now();
const before = restore("before.db", accident - 1);
console.log(`point in time, minute ${accident - 1}: ${count(before)} orders, restored in ${(performance.now() - started).toFixed(0)} ms`);
assert.equal(count(before), 1200);
for (const db of [nightly, tooLate, before]) db.close();

// Do not replace the live database: that would lose the five new orders. Copy the missing rows back.
live.prepare("ATTACH DATABASE ? AS rescue").run(file("before.db"));
live.exec("BEGIN IMMEDIATE");
const rescued = live.prepare("INSERT INTO orders SELECT * FROM rescue.orders r WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = r.id)").run().changes;
assert.equal(Number(rescued), deleted); // check before committing
live.exec("COMMIT");
live.exec("DETACH DATABASE rescue");

console.log(`rescued ${rescued} orders; the live database now has ${count(live)}`);
assert.equal(count(live), 1205);
assert.deepEqual({ ...live.prepare("SELECT total FROM orders WHERE id = 7").get() }, { total: 0 }); // the later change survived too
live.close();
fs.rmSync(dir, { recursive: true });
