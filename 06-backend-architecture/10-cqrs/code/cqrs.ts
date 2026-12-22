/**
 * Commands on one side, a projection for reading on the other. Delay, crash and rebuild.
 * Run: npx tsx 06-backend-architecture/10-cqrs/code/cqrs.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:"); // one database is enough for CQRS
db.exec(`
  -- writing side: normalised, with rules
  CREATE TABLE customers (id INTEGER PRIMARY KEY, name TEXT NOT NULL);
  CREATE TABLE products (id INTEGER PRIMARY KEY, price INT NOT NULL, stock INT NOT NULL CHECK (stock >= 0));
  CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT NOT NULL REFERENCES customers(id), status TEXT NOT NULL);
  CREATE TABLE order_items (order_id INT REFERENCES orders(id), product_id INT REFERENCES products(id), qty INT, price INT);
  CREATE TABLE events (position INTEGER PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL);
  -- reading side: one row per customer, exactly what the screen shows
  CREATE TABLE customer_overview (customer_id INTEGER PRIMARY KEY, name TEXT, orders INT DEFAULT 0, spent INT DEFAULT 0);
  CREATE TABLE projections (name TEXT PRIMARY KEY, position INT NOT NULL);
  INSERT INTO products VALUES (1, 1999, 5), (2, 500, 100);
`);
function tx<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try { const r = fn(); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
}
/** The event is written in the same transaction as the change, as in an outbox. */
const emit = (type: string, data: unknown) =>
  Number(db.prepare("INSERT INTO events (type, data) VALUES (?, ?)").run(type, JSON.stringify(data)).lastInsertRowid);

// ── Commands: check rules, change, and return only an id and a position ─
const commands = {
  addCustomer: (id: number, name: string) => tx(() => {
    db.prepare("INSERT INTO customers VALUES (?, ?)").run(id, name);
    return { position: emit("CustomerAdded", { id, name }) };
  }),
  renameCustomer: (id: number, name: string) => tx(() => {
    if (db.prepare("UPDATE customers SET name = ? WHERE id = ?").run(name, id).changes !== 1) throw new Error("no such customer");
    return { position: emit("CustomerRenamed", { id, name }) };
  }),
  placeOrder: (customerId: number, items: { productId: number; qty: number }[]) => tx(() => {
    const orderId = Number(db.prepare("INSERT INTO orders (customer_id, status) VALUES (?, 'placed')").run(customerId).lastInsertRowid);
    let total = 0;
    for (const { productId, qty } of items) {
      const p = db.prepare("UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ? RETURNING price").get(qty, productId, qty) as { price: number } | undefined;
      if (!p) throw new Error("not enough stock"); // decided here, on current data
      db.prepare("INSERT INTO order_items VALUES (?, ?, ?, ?)").run(orderId, productId, qty, p.price);
      total += qty * p.price;
    }
    return { orderId, position: emit("OrderPlaced", { orderId, customerId, total }) };
  }),
};

// ── Projection: events in, rows for the screen out ──────────────────────
type Event = { position: number; type: string; data: any };
type Apply = (e: Event) => void;
const overview: Apply = ({ type, data }) => {
  if (type === "CustomerAdded") db.prepare("INSERT INTO customer_overview (customer_id, name) VALUES (?, ?)").run(data.id, data.name);
  if (type === "CustomerRenamed") db.prepare("UPDATE customer_overview SET name = ? WHERE customer_id = ?").run(data.name, data.id);
  if (type === "OrderPlaced") db.prepare("UPDATE customer_overview SET orders = orders + 1, spent = spent + ? WHERE customer_id = ?").run(data.total, data.customerId);
};
const positionOf = (name: string) => (db.prepare("SELECT position FROM projections WHERE name = ?").get(name) as { position: number } | undefined)?.position ?? 0;
function project(name: string, apply: Apply, beforeCommit = () => {}) {
  const rows = db.prepare("SELECT * FROM events WHERE position > ? ORDER BY position").all(positionOf(name)) as { position: number; type: string; data: string }[];
  for (const row of rows)
    tx(() => {
      apply({ ...row, data: JSON.parse(row.data) });
      db.prepare("INSERT INTO projections VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET position = excluded.position").run(name, row.position);
      beforeCommit(); // row and position are saved together, or not at all
    });
  return rows.length;
}

// ── Query: no joins, no rules ───────────────────────────────────────────
const showOverview = () => (db.prepare("SELECT * FROM customer_overview ORDER BY spent DESC").all() as Record<string, unknown>[]).map((r) => ({ ...r }));
async function showOverviewAfter(position: number, limitMs = 500) {
  const end = Date.now() + limitMs;
  while (positionOf("overview") < position && Date.now() < end) await new Promise((r) => setTimeout(r, 5));
  return { upToDate: positionOf("overview") >= position, rows: showOverview() };
}

commands.addCustomer(1, "Ada");
commands.addCustomer(2, "Bob");
commands.placeOrder(1, [{ productId: 1, qty: 2 }]);
project("overview", overview);
assert.throws(() => commands.placeOrder(2, [{ productId: 2, qty: 1 }, { productId: 1, qty: 99 }]), /not enough stock/);
assert.equal((db.prepare("SELECT stock FROM products WHERE id = 2").get() as { stock: number }).stock, 100); // everything rolled back
assert.equal(project("overview", overview), 0); // and no event

// 1. The delay, and waiting for one's own change
const { position } = commands.placeOrder(2, [{ productId: 2, qty: 10 }]);
assert.equal(showOverview().find((r) => r.name === "Bob")!.orders, 0);
console.log("right after the order, the list still says: Bob, 0 orders");
setTimeout(() => project("overview", overview), 30); // the projection runs in the background
const mine = await showOverviewAfter(position);
assert.ok(mine.upToDate);
assert.equal(mine.rows.find((r) => r.name === "Bob")!.orders, 1);
console.log("waiting for the position of the own change: Bob, 1 order");

// 2. A crash in the middle of a projection
commands.placeOrder(1, [{ productId: 2, qty: 1 }]);
assert.throws(() => project("overview", overview, () => { throw new Error("power cut"); }), /power cut/);
project("overview", overview);
assert.deepEqual(showOverview().find((r) => r.name === "Ada"), { customer_id: 1, name: "Ada", orders: 2, spent: 4498 }); // not 3
console.log("after a crash and a restart: Ada still has 2 orders, not 3");

// 3. A new column, for old orders as well: build version 2 beside the old one and switch
db.exec("CREATE TABLE customer_overview_v2 (customer_id INTEGER PRIMARY KEY, name TEXT, orders INT DEFAULT 0, spent INT DEFAULT 0, largest INT DEFAULT 0)");
const overviewV2: Apply = ({ type, data }) => {
  if (type === "CustomerAdded") db.prepare("INSERT INTO customer_overview_v2 (customer_id, name) VALUES (?, ?)").run(data.id, data.name);
  if (type === "CustomerRenamed") db.prepare("UPDATE customer_overview_v2 SET name = ? WHERE customer_id = ?").run(data.name, data.id);
  if (type === "OrderPlaced")
    db.prepare("UPDATE customer_overview_v2 SET orders = orders + 1, spent = spent + ?, largest = max(largest, ?) WHERE customer_id = ?").run(data.total, data.total, data.customerId);
};
commands.renameCustomer(1, "Ada Lovelace"); // life goes on meanwhile
const played = project("overview_v2", overviewV2);
project("overview", overview);
const v2 = (db.prepare("SELECT * FROM customer_overview_v2 ORDER BY spent DESC").all() as Record<string, unknown>[]).map((r) => ({ ...r }));
assert.deepEqual(v2.map(({ largest, ...rest }) => rest), showOverview()); // compare before switching
assert.deepEqual(v2.map((r) => [r.name, r.largest]), [["Bob", 5000], ["Ada Lovelace", 3998]]);
console.log(`rebuilt from ${played} events with a new column:`);
console.table(v2);
