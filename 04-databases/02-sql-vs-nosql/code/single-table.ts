/**
 * One shop, two designs: a DynamoDB-like single table, and SQL. Count what each question has to read.
 * Run: npx tsx 04-databases/02-sql-vs-nosql/code/single-table.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

type Item = { PK: string; SK: string; [attribute: string]: unknown };

/** Partitions hold items sorted by SK. A query reads one contiguous range of one partition. */
class Table {
  itemsRead = 0;
  private partitions = new Map<string, Item[]>();

  load(items: Item[]) {
    for (const i of items) {
      const p = this.partitions.get(i.PK);
      if (p) p.push(i); else this.partitions.set(i.PK, [i]);
    }
    for (const p of this.partitions.values()) p.sort((a, b) => (a.SK < b.SK ? -1 : 1));
  }
  query(pk: string, o: { from?: string; to?: string; newestFirst?: boolean; limit?: number } = {}): Item[] {
    // Real stores find the start of the range with a tree; only items in the range are read
    let range = (this.partitions.get(pk) ?? []).filter((i) => i.SK >= (o.from ?? "") && i.SK < (o.to ?? "￿"));
    if (o.newestFirst) range = range.reverse();
    const out = range.slice(0, o.limit);
    this.itemsRead += out.length;
    return out;
  }
  scan(): Item[] {
    const all = [...this.partitions.values()].flat();
    this.itemsRead += all.length;
    return all;
  }
}

const CUSTOMERS = 1000, ORDERS = 20_000;
const orders = Array.from({ length: ORDERS }, (_, n) => ({
  id: n, customer: n % CUSTOMERS, product: `P${(n * 7) % 50}`, qty: 1 + (n % 3),
  date: new Date(Date.UTC(2026, 0, 1) + n * 600_000).toISOString(),
}));
const items: Item[] = [
  ...Array.from({ length: CUSTOMERS }, (_, c) => ({ PK: `CUSTOMER#${c}`, SK: "PROFILE", name: `Customer ${c}` })),
  ...orders.map((o) => ({ PK: `CUSTOMER#${o.customer}`, SK: `ORDER#${o.date}#${o.id}`, product: o.product, qty: o.qty })),
];
const table = new Table();
table.load(items);

function cost<T>(label: string, t: Table, fn: () => T): { result: T; read: number } {
  const before = t.itemsRead;
  const result = fn();
  const read = t.itemsRead - before;
  console.log(`${label.padEnd(52)} ${String(read).padStart(6)} items read`);
  return { result, read };
}

// The planned question: cheap, and just as cheap with a billion orders
const planned = cost("customer 7 with the two newest orders", table, () => [
  ...table.query("CUSTOMER#7", { from: "PROFILE", limit: 1 }),
  ...table.query("CUSTOMER#7", { from: "ORDER#", to: "ORDER$", newestFirst: true, limit: 2 }),
]);
assert.equal(planned.read, 3);

// The question nobody planned
const sum = (rows: Item[]) => rows.reduce((n, i) => n + (i.qty as number), 0);
const unplanned = cost("units sold of product P7, no index", table, () => sum(table.scan().filter((i) => i.product === "P7")));
assert.equal(unplanned.read, CUSTOMERS + ORDERS);

// The fix is a second copy of the data with other keys: a global secondary index
const index = new Table();
index.load(orders.map((o) => ({ PK: `PRODUCT#${o.product}`, SK: `${o.date}#${o.id}`, qty: o.qty })));
const indexed = cost("units sold of product P7, with an index", index, () => sum(index.query("PRODUCT#P7")));
assert.equal(indexed.read, ORDERS / 50);
assert.equal(indexed.result, unplanned.result);

// SQL: the same facts, and any question can be asked today
const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, product TEXT, qty INT, date TEXT); BEGIN");
const ins = db.prepare("INSERT INTO orders VALUES (?, ?, ?, ?, ?)");
for (const o of orders) ins.run(o.id, o.customer, o.product, o.qty, o.date);
db.exec("COMMIT");
const sql = db.prepare("SELECT sum(qty) AS units FROM orders WHERE product = ?").get("P7") as { units: number };
assert.equal(sql.units, unplanned.result);
const surprise = db.prepare(`SELECT product, count(DISTINCT customer_id) AS buyers FROM orders
                             WHERE date < '2026-02-01' GROUP BY product ORDER BY sum(qty) DESC, product LIMIT 1`).get();
console.log("\nSQL answers a brand-new question without new keys:", { ...surprise });
