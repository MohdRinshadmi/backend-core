/**
 * Lost updates and write skew reproduced, then fixed. Two real connections to one SQLite file.
 * SQLite allows one writer at a time, so we interleave the reads and writes by hand.
 * Run: npx tsx 04-databases/06-isolation-and-locking/code/concurrency.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "iso-"));
const file = path.join(dir, "demo.db");
const a = new DatabaseSync(file);
a.exec("PRAGMA journal_mode = WAL");
const b = new DatabaseSync(file);
a.exec(`CREATE TABLE products (id INTEGER PRIMARY KEY, stock INT, version INT DEFAULT 1);
        CREATE TABLE doctors (name TEXT PRIMARY KEY, on_call INT);`);
const reset = () => a.exec(`DELETE FROM products; INSERT INTO products VALUES (7, 10, 1);
                            DELETE FROM doctors; INSERT INTO doctors VALUES ('alice', 1), ('bob', 1);`);
const stock = (c: DatabaseSync) => c.prepare("SELECT stock, version FROM products WHERE id = 7").get() as { stock: number; version: number };

// 1. Lost update: both read 10, both write 9
reset();
const ra = stock(a), rb = stock(b);
a.prepare("UPDATE products SET stock = ?").run(ra.stock - 1);
b.prepare("UPDATE products SET stock = ?").run(rb.stock - 1);
assert.equal(stock(a).stock, 9); // two sales, one decrement
console.log("read-modify-write: 2 sales, stock went 10 → 9 (a sale was lost)");

// 2. Fix: let the database do the arithmetic
reset();
for (const c of [a, b]) c.exec("UPDATE products SET stock = stock - 1 WHERE id = 7 AND stock >= 1");
assert.equal(stock(a).stock, 8);
console.log("atomic update:     stock 10 → 8");

// 3. Fix: optimistic version check with retry
reset();
function sell(c: DatabaseSync, firstRead = stock(c)): number {
  for (let attempt = 1, row = firstRead; ; attempt++, row = stock(c)) {
    const r = c.prepare("UPDATE products SET stock = ?, version = version + 1 WHERE id = 7 AND version = ?").run(row.stock - 1, row.version);
    if (r.changes === 1) return attempt;
  }
}
const sa = stock(a), sb = stock(b); // both read version 1
assert.equal(sell(a, sa), 1);
assert.equal(sell(b, sb), 2); // b lost the race and retried
assert.equal(stock(a).stock, 8);
console.log("optimistic lock:   second writer retried, stock 10 → 8");

// 4. Write skew: each checks the rule, then changes a different row
reset();
const onCall = (c: DatabaseSync) => (c.prepare("SELECT count(*) n FROM doctors WHERE on_call = 1").get() as { n: number }).n;
const [ca, cb] = [onCall(a), onCall(b)];
if (ca >= 2) a.exec("UPDATE doctors SET on_call = 0 WHERE name = 'alice'");
if (cb >= 2) b.exec("UPDATE doctors SET on_call = 0 WHERE name = 'bob'");
assert.equal(onCall(a), 0);
console.log("write skew:        0 doctors on call, though each transaction checked the rule");

// 5. Fix: take the write lock before reading (the role FOR UPDATE plays in Postgres)
reset();
function leave(c: DatabaseSync, name: string): boolean {
  c.exec("BEGIN IMMEDIATE");
  const ok = onCall(c) >= 2;
  if (ok) c.prepare("UPDATE doctors SET on_call = 0 WHERE name = ?").run(name);
  c.exec("COMMIT");
  return ok;
}
assert.deepEqual([leave(a, "alice"), leave(b, "bob")], [true, false]);
assert.equal(onCall(a), 1);
console.log("lock before read:  bob was refused, 1 doctor still on call");
a.close();
b.close();
fs.rmSync(dir, { recursive: true });
