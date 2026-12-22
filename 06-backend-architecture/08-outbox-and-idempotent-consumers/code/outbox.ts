/**
 * The dual write problem, then outbox + inbox, with a crash tried at every possible point.
 * Run: npx tsx 06-backend-architecture/08-outbox-and-idempotent-consumers/code/outbox.ts
 */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";

class Crash extends Error {} // stands for a power cut: nothing after it runs

// ── Two writes, one after the other ─────────────────────────────────────
{
  const saved: string[] = [], published: string[] = [];
  const attempt = (steps: (() => void)[], crashAfter: number) => {
    saved.length = published.length = 0;
    try { steps.forEach((s, i) => { s(); if (i + 1 === crashAfter) throw new Crash(); }); } catch (e) { if (!(e instanceof Crash)) throw e; }
    return { saved: saved.length, published: published.length };
  };
  const save = () => { saved.push("order"); }, publish = () => { published.push("OrderPlaced"); };
  console.log("save, crash, publish:", attempt([save, publish], 1), "← nobody hears of the order");
  console.log("publish, crash, save:", attempt([publish, save], 1), "← an order that does not exist");
  assert.deepEqual(attempt([save, publish], 1), { saved: 1, published: 0 });
  assert.deepEqual(attempt([publish, save], 1), { saved: 0, published: 1 });
}

// ── Outbox and inbox ────────────────────────────────────────────────────
type Event = { id: string; customer: string };
/** Runs the whole system. `step` is called at every point where a process could die. */
function world(step: (name: string) => void) {
  const shop = new DatabaseSync(":memory:"), loyalty = new DatabaseSync(":memory:"); // two services, two databases
  shop.exec(`CREATE TABLE orders (id TEXT PRIMARY KEY, customer TEXT);
             CREATE TABLE outbox (seq INTEGER PRIMARY KEY, id TEXT UNIQUE, payload TEXT, sent INT DEFAULT 0)`);
  loyalty.exec(`CREATE TABLE points (customer TEXT PRIMARY KEY, total INT);
                CREATE TABLE inbox (consumer TEXT, event_id TEXT, PRIMARY KEY (consumer, event_id))`);
  const broker: Event[] = []; // keeps messages until they are acknowledged
  let publishedCount = 0;

  function atomically(db: DatabaseSync, fn: () => void) {
    db.exec("BEGIN");
    try { fn(); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
  }
  return {
    placeOrder(id: string, customer: string) {
      atomically(shop, () => {
        shop.prepare("INSERT INTO orders VALUES (?, ?)").run(id, customer);
        step("order saved, event not yet");
        shop.prepare("INSERT INTO outbox (id, payload) VALUES (?, ?)").run(`evt-${id}`, JSON.stringify({ id: `evt-${id}`, customer }));
        step("before commit");
      });
      step("after commit");
    },
    relay() {
      for (const row of shop.prepare("SELECT seq, payload FROM outbox WHERE sent = 0 ORDER BY seq").all() as { seq: number; payload: string }[]) {
        broker.push(JSON.parse(row.payload) as Event); // first publish…
        publishedCount++;
        step("published, not marked");
        shop.prepare("UPDATE outbox SET sent = 1 WHERE seq = ?").run(row.seq); // …then mark
        step("marked");
      }
    },
    consume() {
      while (broker.length) {
        const e = broker[0];
        atomically(loyalty, () => {
          const isNew = loyalty.prepare("INSERT INTO inbox VALUES ('loyalty', ?) ON CONFLICT DO NOTHING").run(e.id).changes === 1;
          step("inbox written, effect not yet");
          if (isNew) loyalty.prepare("INSERT INTO points VALUES (?, 10) ON CONFLICT (customer) DO UPDATE SET total = total + 10").run(e.customer);
        });
        step("effect done, not acknowledged");
        broker.shift(); // the ack
      }
    },
    result() {
      const orders = (shop.prepare("SELECT count(*) AS n FROM orders").get() as { n: number }).n;
      const points = (loyalty.prepare("SELECT coalesce(sum(total), 0) AS n FROM points").get() as { n: number }).n;
      return { orders, points, publishedCount };
    },
  };
}

/** Dies at the n-th point, then everything is started again, as a supervisor would do. */
function run(dieAt: number) {
  let n = 0, where: string | undefined;
  const w = world((name) => { if (++n === dieAt) { where = name; throw new Crash(name); } });
  const alive = (fn: () => void) => { try { fn(); } catch (e) { if (!(e instanceof Crash)) throw e; } };
  for (const id of ["o1", "o2"]) alive(() => w.placeOrder(id, "ada"));
  for (let i = 0; i < 2; i++) { alive(() => w.relay()); alive(() => w.consume()); } // the second round is the restart
  return { where, ...w.result() };
}

console.log("\ncrash point                       orders  points  published");
const seenPoints = new Set<string>();
let repeats = 0;
for (let dieAt = 1; ; dieAt++) {
  const r = run(dieAt);
  if (!r.where) break; // past the last point: a run without a crash
  assert.equal(r.points, r.orders * 10, `wrong after a crash at "${r.where}"`); // exactly one effect per saved order
  if (r.publishedCount > r.orders) repeats++;
  if (!seenPoints.has(r.where)) console.log(`${r.where.padEnd(33)} ${String(r.orders).padStart(6)} ${String(r.points).padStart(7)} ${String(r.publishedCount).padStart(10)}`);
  seenPoints.add(r.where);
}
assert.equal(seenPoints.size, 7);
assert.ok(repeats > 0); // some events did go out twice
console.log("\nwherever it died: ten points for every saved order, although events were sometimes published twice");
