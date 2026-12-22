/**
 * Slow and wrong queries, next to better ones, with plans and timings.
 * Run: npx tsx 04-databases/04-query-plans/code/rewrites.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT);
         CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, kind TEXT, created_at TEXT);
         BEGIN`);
const addCustomer = db.prepare("INSERT INTO customers VALUES (?, ?)");
for (let i = 1; i <= 25_000; i++) addCustomer.run(i, `Customer ${i}`);
const addOrder = db.prepare("INSERT INTO orders (customer_id, kind, created_at) VALUES (?, ?, ?)");
for (let i = 0; i < 200_000; i++) {
  const when = new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString();
  addOrder.run((i % 20_000) + 1, i % 100 < 98 ? "web" : "shop", when); // customers above 20,000 never ordered
}
db.exec(`COMMIT;
         CREATE INDEX by_user ON orders (customer_id);
         CREATE INDEX by_kind ON orders (kind);
         CREATE INDEX by_date ON orders (created_at);
         ANALYZE`);

function run(label: string, sql: string) {
  const plan = (db.prepare("EXPLAIN QUERY PLAN " + sql).all() as { detail: string }[]).map((r) => r.detail).join("; ");
  const q = db.prepare(sql);
  const rows = q.all().map((r) => ({ ...r })); // the first run warms the cache
  const t = performance.now();
  for (let i = 0; i < 3; i++) q.all();
  const ms = (performance.now() - t) / 3;
  console.log(`  ${label.padEnd(16)} ${ms.toFixed(2).padStart(8)} ms ${String(rows.length).padStart(6)} rows  ${plan}`);
  return { rows, plan, ms };
}

console.log("1. A function hides the column from the index");
const f1 = run("date(column)", "SELECT id FROM orders WHERE date(created_at) = '2026-01-31'");
const f2 = run("range", "SELECT id FROM orders WHERE created_at >= '2026-01-31' AND created_at < '2026-02-01'");
assert.deepEqual(f1.rows, f2.rows);
assert.match(f1.plan, /SCAN/);
assert.match(f2.plan, /SEARCH .*by_date/);

console.log("2. DISTINCT after a join creates duplicates only to remove them");
const d1 = run("DISTINCT join", "SELECT DISTINCT c.id, c.name FROM customers c JOIN orders o ON o.customer_id = c.id ORDER BY c.id");
const d2 = run("EXISTS", "SELECT c.id, c.name FROM customers c WHERE EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id) ORDER BY c.id");
assert.equal(d2.rows.length, 20_000);
assert.deepEqual(d1.rows, d2.rows);

console.log("3. The wrong index: 98% of rows are 'web'");
const where = "WHERE kind = 'web' AND customer_id = 7";
const w1 = run("forced by_kind", `SELECT id FROM orders INDEXED BY by_kind ${where} ORDER BY id`);
const w2 = run("planner's choice", `SELECT id FROM orders ${where} ORDER BY id`);
assert.match(w2.plan, /by_user/);
assert.deepEqual(w1.rows, w2.rows);
assert.ok(w1.ms > w2.ms);

console.log("4. NOT IN and one NULL: a wrong answer, not a slow one");
const never = (condition: string) => `SELECT id FROM customers c WHERE ${condition}`;
const NOT_IN = never("id NOT IN (SELECT customer_id FROM orders)");
const NOT_EXISTS = never("NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.id)");
assert.equal(run("NOT IN", NOT_IN).rows.length, 5000);
db.exec("INSERT INTO orders (customer_id, kind, created_at) VALUES (NULL, 'shop', '2026-06-01')"); // a guest order
assert.equal(run("NOT IN + NULL", NOT_IN).rows.length, 0);
assert.equal(run("NOT EXISTS", NOT_EXISTS).rows.length, 5000);
