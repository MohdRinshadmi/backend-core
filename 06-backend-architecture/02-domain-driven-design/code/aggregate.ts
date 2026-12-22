/**
 * An aggregate that cannot be put into a wrong state, and two contexts with their own models.
 * Run: npx tsx 06-backend-architecture/02-domain-driven-design/code/aggregate.ts
 */
import assert from "node:assert/strict";

// ── Value object: compared by value, never changed ──────────────────────
class Money {
  private constructor(readonly minor: number, readonly currency: string) {}
  static of(minor: number, currency = "GBP") {
    if (!Number.isSafeInteger(minor) || minor < 0) throw new Error(`invalid amount: ${minor}`);
    return new Money(minor, currency);
  }
  plus(o: Money) {
    if (o.currency !== this.currency) throw new Error(`cannot add ${o.currency} to ${this.currency}`);
    return Money.of(this.minor + o.minor, this.currency);
  }
  times(n: number) { return Money.of(this.minor * n, this.currency); }
  exceeds(o: Money) { return this.minor > o.minor; }
  toString() { return `${(this.minor / 100).toFixed(2)} ${this.currency}`; }
}
assert.equal(Money.of(1999).times(2).toString(), "39.98 GBP");
assert.throws(() => Money.of(19.99), /invalid amount/); // no fractions of a penny
assert.throws(() => Money.of(1).plus(Money.of(1, "EUR")), /cannot add EUR/);

// ── Aggregate: every change goes through the root ───────────────────────
type OrderId = string & { readonly __brand: "OrderId" }; // mixing it up with another id does not compile
type CustomerId = string & { readonly __brand: "CustomerId" };
type Line = { readonly sku: string; readonly qty: number; readonly price: Money };
type DomainEvent = { type: "OrderSubmitted"; orderId: OrderId; customerId: CustomerId; total: number; skus: { sku: string; qty: number }[] };
class RuleBroken extends Error {}

class Order {
  #lines: Line[] = [];
  #status: "draft" | "submitted" = "draft";
  #events: DomainEvent[] = [];
  version = 0; // used when saving
  constructor(readonly id: OrderId, readonly customerId: CustomerId, readonly creditLimit: Money) {}

  addLine(sku: string, qty: number, price: Money) {
    if (this.#status !== "draft") throw new RuleBroken("a submitted order cannot be changed");
    if (!Number.isInteger(qty) || qty < 1) throw new RuleBroken("quantity must be at least 1");
    if (this.total.plus(price.times(qty)).exceeds(this.creditLimit)) throw new RuleBroken(`above the credit limit of ${this.creditLimit}`);
    this.#lines.push({ sku, qty, price });
  }
  submit() {
    if (this.#status !== "draft") throw new RuleBroken("already submitted");
    if (this.#lines.length === 0) throw new RuleBroken("an empty order cannot be submitted");
    this.#status = "submitted";
    this.#events.push({
      type: "OrderSubmitted", orderId: this.id, customerId: this.customerId, total: this.total.minor,
      skus: this.#lines.map(({ sku, qty }) => ({ sku, qty })),
    });
  }
  get total() { return this.#lines.reduce((sum, l) => sum.plus(l.price.times(l.qty)), Money.of(0)); }
  get lines(): readonly Line[] { return [...this.#lines]; } // a copy: nobody can change the inside
  get status() { return this.#status; }
  takeEvents() { return this.#events.splice(0); }
  clone() { // stands for "loaded again from the database"
    const o = new Order(this.id, this.customerId, this.creditLimit);
    o.#lines = [...this.#lines]; o.#status = this.#status; o.version = this.version;
    return o;
  }
}

const order = new Order("ord_1" as OrderId, "cus_7" as CustomerId, Money.of(10_000));
assert.throws(() => order.submit(), /empty order/);
order.addLine("LAMP", 2, Money.of(1999));
(order.lines as Line[]).push({ sku: "FREE", qty: 99, price: Money.of(0) }); // trying to go around the root
assert.equal(order.lines.length, 1);
assert.throws(() => order.addLine("SOFA", 1, Money.of(90_000)), /credit limit/);
assert.equal(order.total.toString(), "39.98 GBP"); // the refused change left no trace
console.log("the order protected its rules; total", String(order.total));

// ── Repository: loads and saves whole aggregates, and notices conflicts ─
class Orders {
  private rows = new Map<OrderId, Order>();
  byId(id: OrderId) { const o = this.rows.get(id); if (!o) throw new Error("not found"); return o.clone(); }
  /** Returns the events, which belong in an outbox within the same transaction (Topic 08). */
  save(o: Order): DomainEvent[] {
    if ((this.rows.get(o.id)?.version ?? 0) !== o.version) throw new Error("changed by someone else in the meantime");
    o.version++;
    this.rows.set(o.id, o.clone());
    return o.takeEvents();
  }
}
const orders = new Orders();
orders.save(order);
const inTabA = orders.byId(order.id), inTabB = orders.byId(order.id);
inTabA.addLine("RUG", 1, Money.of(2500));
orders.save(inTabA);
inTabB.addLine("VASE", 1, Money.of(900));
assert.throws(() => orders.save(inTabB), /changed by someone else/);
console.log("the second tab was refused, because its version was old");

// ── Another context, with its own words ─────────────────────────────────
// Shipping knows parcels and weights. It has no idea of prices or credit limits.
type Parcel = { reference: string; items: { article: string; pieces: number }[]; weightGrams: number };
const WEIGHTS: Record<string, number> = { LAMP: 1800, RUG: 3200 };
/** Anti-corruption layer: the only place that knows both languages. */
const toParcel = (e: DomainEvent): Parcel => ({
  reference: e.orderId,
  items: e.skus.map(({ sku, qty }) => ({ article: sku, pieces: qty })),
  weightGrams: e.skus.reduce((g, { sku, qty }) => {
    if (!(sku in WEIGHTS)) throw new Error(`no weight known for ${sku}`); // fail loudly at the border
    return g + WEIGHTS[sku] * qty;
  }, 0),
});
const current = orders.byId(order.id);
current.submit();
const [event] = orders.save(current);
const parcel = toParcel(event);
console.log("shipping received:", JSON.stringify(parcel));
assert.deepEqual(parcel, { reference: "ord_1", items: [{ article: "LAMP", pieces: 2 }, { article: "RUG", pieces: 1 }], weightGrams: 6800 });
assert.ok(!JSON.stringify(parcel).includes("total"));
assert.throws(() => orders.byId(order.id).addLine("X", 1, Money.of(1)), /submitted order/);
