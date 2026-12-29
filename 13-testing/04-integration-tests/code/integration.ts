/**
 * Integration tests against a real database: three bugs that only the real database shows, and five ways to keep
 * 200 tests from stepping on each other, timed.
 * Run: npx tsx 13-testing/04-integration-tests/code/integration.ts
 */
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const dir = mkdtempSync(join(tmpdir(), "integration-"));
let seed = 5;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── The schema, as migrations: 12 tables with indexes, like a small real service ──
const migrations = [
  "CREATE TABLE customers (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL)",
  "CREATE TABLE accounts (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), balance INTEGER NOT NULL CHECK (balance >= 0))",
  "CREATE TABLE products (id INTEGER PRIMARY KEY, name TEXT NOT NULL, price INTEGER NOT NULL)",
  "CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id), total INTEGER NOT NULL)",
  ...Array.from({ length: 8 }, (_, i) => `CREATE TABLE extra_${i} (id INTEGER PRIMARY KEY, ref INTEGER, note TEXT, created_at INTEGER); CREATE INDEX extra_${i}_ref ON extra_${i}(ref)`),
  "CREATE INDEX orders_customer ON orders(customer_id); CREATE INDEX products_name ON products(name)",
];
// SQLite itself, and most drivers, start with foreign keys OFF (node:sqlite turns them on). The careless version keeps SQLite's default
const open = (file: string, foreignKeys = true) => { const db = new DatabaseSync(file); db.exec(`PRAGMA foreign_keys = ${foreignKeys ? "ON" : "OFF"}; PRAGMA synchronous = OFF; PRAGMA journal_mode = MEMORY`); return db; }; // tests need no durability: do not wait for the disk
const migrate = (db: DatabaseSync) => { db.exec("BEGIN"); for (const m of migrations) db.exec(m); db.exec("COMMIT"); }; // one transaction, as migration tools do

// ── 1. Three bugs that a fake would never show ──
const repo = (db: DatabaseSync, careful: boolean) => ({
  search: (text: string) => careful
    ? db.prepare("SELECT name FROM products WHERE name LIKE ? ESCAPE '\\' ORDER BY name").all(`%${text.replace(/[\\%_]/g, (c) => "\\" + c)}%`)
    : db.prepare("SELECT name FROM products WHERE name LIKE ? ORDER BY name").all(`%${text}%`),
  addOrder: (customerId: number, total: number) => db.prepare("INSERT INTO orders (customer_id, total) VALUES (?, ?)").run(customerId, total),
  transfer: (from: number, to: number, amount: number) => {
    const move = () => {
      db.prepare("UPDATE accounts SET balance = balance + ? WHERE id = ?").run(amount, to);
      db.prepare("UPDATE accounts SET balance = balance - ? WHERE id = ?").run(amount, from); // fails the CHECK if it would go negative
    };
    if (!careful) return move();
    db.exec("BEGIN");
    try { move(); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
  },
});
const tests = (careful: boolean) => {
  const db = open(":memory:", careful); // the careless version also forgot PRAGMA foreign_keys = ON
  migrate(db);
  db.exec("INSERT INTO customers VALUES (1, 'ann@shop.io', 'Ann'); INSERT INTO accounts VALUES (1, 1, 100), (2, 1, 0)");
  db.exec("INSERT INTO products (name, price) VALUES ('Mug', 900), ('100% cotton tee', 1500), ('100 pens', 700), ('T_shirt', 1900), ('Tshirt XL', 2100)");
  const r = repo(db, careful);
  const results: Record<string, boolean> = {};
  results['search "100%" finds only the cotton tee'] = r.search("100%").length === 1;
  results['search "T_" finds only "T_shirt"'] = r.search("T_").length === 1;
  try { r.addOrder(999, 500); results["order for a missing customer is refused"] = false; } catch { results["order for a missing customer is refused"] = true; }
  try { r.transfer(2, 1, 50); } catch { /* not enough money: expected */ }
  const balances = db.prepare("SELECT balance FROM accounts ORDER BY id").all().map((row) => (row as { balance: number }).balance);
  results["a failed transfer changes nothing"] = balances.join() === "100,0";
  return results;
};
console.log("1. Four integration tests against a real SQLite database");
const [careless, careful] = [tests(false), tests(true)];
for (const name of Object.keys(careless)) console.log(`   ${name.padEnd(44)} first version: ${careless[name] ? "pass" : "FAIL"}   fixed: ${careful[name] ? "pass" : "FAIL"}`);
assert.ok(Object.values(careless).every((ok) => !ok) && Object.values(careful).every(Boolean));

// ── 2. 200 tests, five ways to isolate them ──
// Each test creates a customer with a fixed email, places orders and checks how many orders exist
const oneTest = (db: DatabaseSync, i: number) => {
  db.prepare("INSERT INTO customers (email, name) VALUES ('test@shop.io', 'Test')").run(); // every test uses the same email
  const id = Number(db.prepare("SELECT id FROM customers WHERE email = 'test@shop.io'").get()!.id);
  const n = 1 + (i % 5);
  for (let k = 0; k < n; k++) db.prepare("INSERT INTO orders (customer_id, total) VALUES (?, ?)").run(id, 100 * k);
  return (db.prepare("SELECT COUNT(*) AS c FROM orders").get() as { c: number }).c === n;
};
const order = Array.from({ length: 200 }, (_, i) => i).sort(() => random() - 0.5); // tests run in random order, as they should
const template = join(dir, "template.db");
{ const t = open(template); migrate(t); t.close(); }
type Strategy = [string, () => { run: (i: number) => boolean; done: () => void }];
const strategies: Strategy[] = [
  ["shared database, no cleanup", () => { const db = open(join(dir, "shared.db")); migrate(db); return { run: (i) => oneTest(db, i), done: () => db.close() }; }],
  ["delete all rows after each test", () => {
    const db = open(join(dir, "delete.db")); migrate(db);
    return { run: (i) => { try { return oneTest(db, i); } finally { db.exec("DELETE FROM orders; DELETE FROM accounts; DELETE FROM customers"); } }, done: () => db.close() };
  }],
  ["transaction rolled back after each test", () => {
    const db = open(join(dir, "rollback.db")); migrate(db);
    return { run: (i) => { db.exec("BEGIN"); try { return oneTest(db, i); } finally { db.exec("ROLLBACK"); } }, done: () => db.close() };
  }],
  ["new database + migrations per test", () => ({ run: (i) => { const f = join(dir, `new-${i}.db`); const db = open(f); migrate(db); try { return oneTest(db, i); } finally { db.close(); } }, done: () => {} })],
  ["copy of a migrated template per test", () => ({ run: (i) => { const f = join(dir, `copy-${i}.db`); copyFileSync(template, f); const db = open(f); try { return oneTest(db, i); } finally { db.close(); } }, done: () => {} })],
];
console.log("\n2. The same 200 tests in random order, five ways to isolate them");
console.log("   strategy                                   failed   time");
const timing: Record<string, { failed: number; ms: number }> = {};
for (const [name, make] of strategies) {
  const t = performance.now();
  const s = make();
  let failed = 0;
  for (const i of order) { try { if (!s.run(i)) failed++; } catch { failed++; } }
  s.done();
  timing[name] = { failed, ms: performance.now() - t };
  console.log(`   ${name.padEnd(42)} ${String(failed).padStart(6)}   ${timing[name].ms.toFixed(0).padStart(5)} ms`);
}
assert.ok(timing["shared database, no cleanup"].failed > 190);
for (const name of Object.keys(timing).slice(1)) assert.equal(timing[name].failed, 0);
assert.ok(timing["transaction rolled back after each test"].ms * 3 < timing["new database + migrations per test"].ms);
rmSync(dir, { recursive: true, force: true });
