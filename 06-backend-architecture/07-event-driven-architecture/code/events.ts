/**
 * Publishing facts: new receivers, isolated failures, repeats, wrong order and old versions.
 * Run: npx tsx 06-backend-architecture/07-event-driven-architecture/code/events.ts
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

type Event = { id: string; type: string; version: number; subject: string; sequence: number; data: any };
type Handler = (e: Event) => void;

/** Every subscriber has its own queue, so a slow or broken one does not disturb the others. */
class Bus {
  private subs = new Map<string, { types: string[]; handle: Handler; queue: Event[]; dead: Event[] }>();
  subscribe(name: string, types: string[], handle: Handler) { this.subs.set(name, { types, handle, queue: [], dead: [] }); }
  publish(e: Event) { for (const s of this.subs.values()) if (s.types.includes(e.type)) s.queue.push(e); } // returns at once
  deliver(attempts = 3) {
    for (const s of this.subs.values())
      for (let e = s.queue.shift(); e; e = s.queue.shift()) {
        let ok = false;
        for (let i = 0; i < attempts && !ok; i++) try { s.handle(e); ok = true; } catch { /* a real bus would pause here */ }
        if (!ok) s.dead.push(e);
      }
  }
  dead(name: string) { return this.subs.get(name)!.dead; }
}
const sequences = new Map<string, number>();
function event(type: string, subject: string, data: unknown, version = 1): Event {
  const sequence = (sequences.get(subject) ?? 0) + 1;
  sequences.set(subject, sequence);
  return { id: randomUUID(), type, version, subject, sequence, data };
}

// ── The sender knows nobody ─────────────────────────────────────────────
const bus = new Bus();
const placeOrder = (id: string, customer: string, total: number) => {
  bus.publish(event("OrderPlaced", id, { customer, total }));
  return { id, status: "received" }; // honest: received, not shipped
};

const mails: string[] = [], points = new Map<string, number>();
bus.subscribe("email", ["OrderPlaced"], (e) => mails.push(e.data.customer));
bus.subscribe("crm", ["OrderPlaced"], () => { throw new Error("the CRM is down"); });
assert.equal(placeOrder("ord_1", "ada", 4999).status, "received");
bus.deliver();
assert.deepEqual(mails, ["ada"]);
assert.equal(bus.dead("crm").length, 1);
console.log("the CRM is down, yet the order went through and the mail was sent");

// A loyalty programme is added. placeOrder stays as it is.
bus.subscribe("loyalty", ["OrderPlaced"], (e) => points.set(e.data.customer, (points.get(e.data.customer) ?? 0) + Math.floor(e.data.total / 100)));
placeOrder("ord_2", "ada", 2000);
bus.deliver();
assert.equal(points.get("ada"), 20);
console.log("a new receiver was added without touching the sender");

// ── A receiver that keeps a copy of products ────────────────────────────
type Product = { name: string; priceMinor: number };
/** Old events live longer than old code: translate them at the entrance. */
function upcast(e: Event): Event {
  if (e.type === "ProductChanged" && e.version === 1) // version 1 had "price" in pounds
    return { ...e, version: 2, data: { name: e.data.name, priceMinor: Math.round(e.data.price * 100) } };
  return e;
}
class ProductCopy {
  rows = new Map<string, { sequence: number } & Product>();
  ignored = 0;
  handle = (raw: Event) => {
    const e = upcast(raw);
    const known = this.rows.get(e.subject);
    if (known && e.sequence <= known.sequence) { this.ignored++; return; } // a repeat, or older than what we have
    const { name, priceMinor } = e.data as Product; // unknown fields are simply left alone
    this.rows.set(e.subject, { sequence: e.sequence, name, priceMinor });
  };
}
const history = [
  event("ProductChanged", "lamp", { name: "Lamp", price: 19.99 }, 1),
  event("ProductChanged", "lamp", { name: "Lamp", priceMinor: 1799, colour: "red" }, 2),
  event("ProductChanged", "rug", { name: "Rug", priceMinor: 2500 }, 2),
  event("ProductChanged", "lamp", { name: "Desk lamp", priceMinor: 1799 }, 2),
];
const orderly = new ProductCopy();
history.forEach(orderly.handle);
assert.deepEqual(orderly.rows.get("lamp"), { sequence: 3, name: "Desk lamp", priceMinor: 1799 });

// The real test for any receiver: random order, and every event twice
for (let round = 0; round < 100; round++) {
  const shuffled = [...history, ...history].map((e) => ({ e, r: Math.random() })).sort((a, b) => a.r - b.r).map((x) => x.e);
  const copy = new ProductCopy();
  shuffled.forEach(copy.handle);
  for (const [id, row] of orderly.rows) assert.deepEqual(copy.rows.get(id), row);
  assert.ok(copy.ignored >= history.length);
}
console.log("100 rounds of random order with repeats: always the same final state");

// ── Notification or state transfer? ─────────────────────────────────────
let questions = 0;
const askProductService = (_id: string) => { questions++; return { name: "Lamp", priceMinor: 1799 }; };
const receivers = ["search", "cart", "recommendations", "ads", "export"];
for (const _ of receivers) askProductService("lamp"); // the event held only an ID, so each one calls back
console.log(`one event with only an ID caused ${questions} calls to the sender; one with data causes none`);
assert.equal(questions, receivers.length);
