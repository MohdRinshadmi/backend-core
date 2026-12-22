/**
 * Watch the query planner change its mind as indexes are added.
 * Run: npx tsx 04-databases/03-indexing/code/indexes.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, status TEXT, created_at INT, total INT)");
db.exec("BEGIN");
const ins = db.prepare("INSERT INTO orders (customer_id, status, created_at, total) VALUES (?, ?, ?, ?)");
for (let i = 0; i < 200_000; i++) ins.run(i % 5000, ["open", "paid", "cancelled"][i % 3], i, (i * 37) % 10_000);
db.exec("COMMIT");

function show(label: string, sql: string): string {
  const plan = (db.prepare("EXPLAIN QUERY PLAN " + sql).all() as { detail: string }[]).map((r) => r.detail).join("; ");
  const q = db.prepare(sql);
  q.all();
  const t = performance.now();
  for (let i = 0; i < 20; i++) q.all();
  console.log(`${label.padEnd(34)} ${((performance.now() - t) / 20).toFixed(3).padStart(8)} ms  ${plan}`);
  return plan;
}

const q = "SELECT * FROM orders WHERE customer_id = 42 AND status = 'open' ORDER BY created_at DESC LIMIT 10";
assert.match(show("no index", q), /SCAN/);

db.exec("CREATE INDEX by_customer ON orders (customer_id)");
assert.match(show("(customer_id)", q), /TEMP B-TREE/); // finds the rows, but must sort them

db.exec("CREATE INDEX by_all ON orders (customer_id, status, created_at)");
assert.doesNotMatch(show("(customer_id, status, created_at)", q), /TEMP B-TREE/); // already in order

assert.match(show("leading column missing", "SELECT * FROM orders WHERE status = 'open' AND created_at = 9"), /SCAN/);
assert.match(show("function on the column", "SELECT * FROM orders WHERE customer_id + 0 = 42"), /SCAN/);
assert.match(show("covering", "SELECT created_at FROM orders WHERE customer_id = 42 AND status = 'open'"), /COVERING/);

// The cost side: writes get slower with every index
const insertTime = () => {
  const t = performance.now();
  db.exec("BEGIN");
  for (let i = 0; i < 50_000; i++) ins.run(i % 5000, "open", i, 1);
  db.exec("ROLLBACK");
  return performance.now() - t;
};
const withIndexes = insertTime();
db.exec("DROP INDEX by_customer; DROP INDEX by_all");
console.log(`50,000 inserts: ${withIndexes.toFixed(0)} ms with 2 indexes, ${insertTime().toFixed(0)} ms with none`);
