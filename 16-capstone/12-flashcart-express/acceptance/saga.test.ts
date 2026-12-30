/** Milestone M4: goods and money, in two systems that cannot share a transaction. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { expectProblem, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { admitted, buy, buyAndPay, Customer, expectFields, FakePay, final, getOrder, newSale, ok, openForBusiness, operator, RESERVATION_MS, saga, sendOrder, sleep, stock, type Order } from "./helpers.ts";

let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());
const steps = async (orderId: string) => (await saga(orderId)).steps.map((s) => `${s.name} ${s.status}`);
const sagaDone = (orderId: string) => waitFor(async () => { const s = await saga(orderId); return s.state === "done" && s; }, { timeoutMs: 20_000, what: `the saga of ${orderId} to be done` });
/** The only two endings that are right: goods and money, or neither. */
function expectFair(o: Order): void {
  assert.equal(pay.kept(o.id), o.status === "confirmed" ? o.total.amount_minor : 0, `order ${o.id} is ${o.status}, and the shop has ${pay.kept(o.id)}`);
}

describe("an order", () => {
  it("is reserved, paid, confirmed and sent", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const order = await buyAndPay(sam, sale.id, { quantity: 2 });
    assert.equal(order.cancelled_reason, null);
    const sent = await waitFor(async () => { const o = await getOrder(sam, order.id); return o.shipment && o; }, { timeoutMs: 15_000, what: "the shipment" });
    expectFields(sent.shipment, "tracking_code created_at");
    const [charge, ...more] = pay.chargesOf(order.id);
    assert.equal(more.length, 0);
    assert.ok(charge!.key.length > 0);
    assert.deepEqual(pay.of(order.id).map((p) => [p.amount_minor, p.currency, p.status]), [[19800, "EUR", "succeeded"]]);
    const s = await sagaDone(order.id);
    expectFields(s, "order_id state steps deadline_at");
    expectFields(s.steps[0], "name status started_at finished_at error");
    const done = await steps(order.id);
    assert.deepEqual(done.slice(0, 2), ["reserve_stock done", "charge_payment done"]);
    assert.deepEqual([...done].sort(), ["charge_payment done", "commit_stock done", "create_shipment done", "reserve_stock done"]);
    const left = await stock(sale.id);
    assert.deepEqual([left.available, left.reserved, left.sold], [8, 0, 2]);
    expectProblem(await operator.get("/orders/unknown/saga"), 404, "not_found");
  });

  it("is cancelled if the bank says no, and the goods go back", async () => {
    const [sale, sam] = [await newSale({ limit_per_customer: 1 }), new Customer()];
    const order = await final(sam, (await buy(sam, sale.id, { payment_method: pay.card("decline") })).id);
    assert.deepEqual([order.status, order.cancelled_reason, order.shipment], ["cancelled", "payment_declined", null]);
    assert.equal(pay.chargesOf(order.id).length, 1, "a no of the bank is final. Do not ask again");
    await sagaDone(order.id);
    assert.deepEqual(await steps(order.id), ["reserve_stock done", "charge_payment failed", "release_stock done"]);
    assert.equal((await stock(sale.id)).available, 10);
    assert.equal(pay.refunds.length, 0);
    // The limit counts only orders that are alive.
    await buyAndPay(sam, sale.id);
  });
});

describe("a provider with bad days", () => {
  it("is asked again, with the same key", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const order = await buyAndPay(sam, sale.id, { payment_method: pay.card((n) => (n <= 2 ? "error" : "ok")) });
    const charges = pay.chargesOf(order.id);
    assert.equal(charges.length, 3);
    assert.equal(new Set(charges.map((c) => c.key)).size, 1, "a new key for each attempt can take the money twice");
    assert.ok(charges[1]!.at - charges[0]!.at >= 80, "wait a little before the next attempt");
  });

  it("may take the money and lose the answer", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const order = await buyAndPay(sam, sale.id, { payment_method: pay.card((n) => (n === 1 ? "takes_and_drops" : "ok")) });
    assert.equal(pay.of(order.id).length, 1);
    expectFair(order);
  });

  it("gives the money back if it was taken for an order that is over", async () => {
    const [sale, sam, card] = [await newSale(), new Customer(), pay.card("takes_and_drops")];
    const order = await final(sam, (await buy(sam, sale.id, { payment_method: card })).id, RESERVATION_MS + 15_000);
    assert.deepEqual([order.status, order.cancelled_reason], ["cancelled", "payment_timeout"]);
    assert.equal(pay.kept(order.id), 9900, "this test needs a payment that was taken");
    await waitFor(async () => (await stock(sale.id)).available === 10, { timeoutMs: 10_000, what: "the goods to be back. They must not wait for the bank" });
    await sleep(2_000);
    pay.setMood(card, "ok");
    await waitFor(() => pay.kept(order.id) === 0, { timeoutMs: 45_000, what: "the refund" });
    await sagaDone(order.id);
    assert.equal(pay.refunds.filter((r) => pay.of(order.id).some((p) => p.id === r.id)).length, 1);
    assert.equal((await getOrder(sam, order.id)).status, "cancelled", "cancelled is final");
  });

  it("answers in the very last moment, and still nobody loses", async (t) => {
    const sale = await newSale({ quantity: 20 });
    await openForBusiness();
    const tickets = await Promise.all(Array.from({ length: 12 }, async () => { const c = new Customer(); return { c, ticket: await admitted(c, sale.id) }; }));
    // All at once, before the first failures open a circuit breaker.
    const orders = await Promise.all(tickets.map(async ({ c, ticket }, i) => {
      const card = pay.card("error");
      const order = ok(await sendOrder(c, sale.id, ticket, { payment_method: card }), 202);
      setTimeout(() => pay.setMood(card, "ok"), Date.parse(order.expires_at) - Date.now() - 1_500 + i * 200);
      return { c, order };
    }));
    const ends = await Promise.all(orders.map(({ c, order }) => final(c, order.id, RESERVATION_MS + 20_000)));
    t.diagnostic(`${ends.filter((o) => o.status === "confirmed").length} confirmed, ${ends.filter((o) => o.status === "cancelled").length} cancelled`);
    await waitFor(() => { ends.forEach(expectFair); return true; }, { timeoutMs: 30_000, intervalMs: 500, what: "money and orders to agree" });
    const s = await waitFor(async () => { const x = await stock(sale.id); return x.reserved === 0 && x; }, { timeoutMs: 15_000, what: "no open reservation" });
    assert.equal(s.sold, ends.filter((o) => o.status === "confirmed").length);
    for (const { c, order } of orders) assert.equal((await getOrder(c, order.id)).status, ends.find((e) => e.id === order.id)!.status, "a final status never changes");
  });
});
