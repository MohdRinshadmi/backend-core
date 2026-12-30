/** Milestone M2: ten pieces, two hundred people, and nobody gets the eleventh. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { expectInvalid, expectProblem, expectStatus, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { admitted, answer, buy, buyAndPay, command, Customer, customers, expectFields, FakePay, final, getOrder, inGroups, inSeconds, newSale, ok, ORDER_FIELDS, orderInput, RESERVATION_MS, runCommand, sendOrder, sleep, steadyLoad, stock, takeTicket, tally, tryToBuy, type Order } from "./helpers.ts";

let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());

describe("a reservation (M2)", () => {
  it("is given exactly as often as there are pieces", async () => {
    const sale = await newSale({ quantity: 10 });
    const tickets = await inGroups(customers(200), 50, async (c) => ({ c, ticket: await admitted(c, sale.id) }));
    const answers = await Promise.all(tickets.map(({ c, ticket }) => sendOrder(c, sale.id, ticket)));
    assert.deepEqual(tally(answers.map((a) => ({ status: answer(a) }))), { "202": 10, "409 sold_out": 190 });
    const s = await stock(sale.id);
    assert.deepEqual([s.total, s.available, s.reserved + s.sold], [10, 0, 10]);
  });

  it("has the whole quantity, or nothing", async () => {
    const sale = await newSale({ quantity: 7 });
    const answers = await Promise.all(customers(20).map((c) => tryToBuy(c, sale.id, { quantity: 2 })));
    assert.equal(answers.filter((a) => a.status === 202).length, 3, "7 pieces are enough for 3 orders of 2");
    assert.equal((await stock(sale.id)).available, 1);
    expectProblem(await tryToBuy(new Customer(), sale.id, { quantity: 2 }), 409, "sold_out");
    expectStatus(await tryToBuy(new Customer(), sale.id, { quantity: 1 }), 202);
  });

  it("respects the limit of each customer, also with ten tabs", async () => {
    const [sale, sam] = [await newSale({ quantity: 50, limit_per_customer: 2 }), new Customer()];
    const ticket = await admitted(sam, sale.id);
    const answers = await Promise.all(Array.from({ length: 10 }, () => sendOrder(sam, sale.id, ticket)));
    assert.deepEqual(tally(answers.map((a) => ({ status: answer(a) }))), { "202": 2, "409 limit_reached": 8 });
    expectProblem(await sendOrder(sam, sale.id, ticket, { quantity: 3 }), 409, "limit_reached");
    assert.equal((await stock(sale.id)).available, 48);
  });

  it("happens once for one key", async () => {
    const [sale, sam, key] = [await newSale({ limit_per_customer: 5 }), new Customer(), randomUUID()];
    const ticket = await admitted(sam, sale.id);
    const answers = await Promise.all(Array.from({ length: 20 }, () => sendOrder(sam, sale.id, ticket, {}, key)));
    for (const a of answers) if (a.status !== 202) expectProblem(a, 409, "idempotency_request_in_progress");
    const ids = new Set(answers.filter((a) => a.status === 202).map((a) => a.body.id));
    assert.equal(ids.size, 1);
    const again = await sendOrder(sam, sale.id, ticket, {}, key);
    assert.equal(ok(again, 202).id, [...ids][0]);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    expectProblem(await sendOrder(sam, sale.id, ticket, { quantity: 2 }, key), 422, "idempotency_key_reused");
    expectProblem(await sam.post("/orders", orderInput(sale.id, ticket)), 400, "idempotency_key_required");
    assert.equal((await stock(sale.id)).available, 9);
    // The same key of somebody else is another key.
    const eve = new Customer();
    assert.notEqual(ok(await sendOrder(eve, sale.id, await admitted(eve, sale.id), {}, key), 202).id, again.body.id);
  });

  it("belongs to one customer", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const order = await buy(sam, sale.id, { quantity: 2 });
    expectFields(order, ORDER_FIELDS);
    assert.deepEqual([order.status, order.quantity, order.total, order.product_name], ["pending", 2, { amount_minor: 19800, currency: "EUR" }, sale.product_name]);
    assert.ok(Math.abs(Date.parse(order.expires_at) - Date.now() - RESERVATION_MS) < 3_000, `expires_at must be RESERVATION_SECONDS away: ${order.expires_at}`);
    expectProblem(await new Customer().get(`/orders/${order.id}`), 404, "not_found");
    assert.deepEqual(ok(await sam.get<{ data: Order[] }>("/orders")).data.map((o) => o.id), [order.id]);
  });

  it("is checked before anything is taken", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const ticket = await admitted(sam, sale.id);
    const bad = { quantity: 0, payment_method: "", address: { name: "Sam", street: "", postal_code: "1", city: "Berlin", country: "Germany" }, price: 1 };
    expectInvalid(await sendOrder(sam, sale.id, ticket, bad), "quantity", "payment_method", "address.street", "address.country", "price");
    expectProblem(await sendOrder(sam, "unknown", ticket), 404, "not_found");
    assert.equal((await stock(sale.id)).available, 10);
  });

  it("is only possible while the sale is live", async () => {
    const sam = new Customer();
    const later = await newSale({ starts_at: inSeconds(600) });
    expectProblem(await takeTicket(sam, later.id), 409, "sale_not_live");
    const short = await newSale({ ends_at: inSeconds(3) });
    const ticket = await admitted(sam, short.id);
    await sleep(3_500);
    expectProblem(await sendOrder(sam, short.id, ticket), 409, "sale_not_live");
    assert.equal((await stock(short.id)).available, 10);
  });

  it("ends, and somebody else gets the piece", async () => {
    const [sale, sam, eve] = [await newSale({ quantity: 1 }), new Customer(), new Customer()];
    const order = await buy(sam, sale.id, { payment_method: pay.card("silent") });
    expectProblem(await tryToBuy(eve, sale.id), 409, "sold_out");
    const end = await final(sam, order.id, RESERVATION_MS + 15_000);
    assert.deepEqual([end.status, end.cancelled_reason], ["cancelled", "payment_timeout"]);
    assert.ok(Date.now() >= Date.parse(order.expires_at) - 500, "the order was cancelled too early");
    await waitFor(async () => (await stock(sale.id)).available === 1, { timeoutMs: 10_000, what: "the piece to be back" });
    const second = await waitFor(async () => { const r = await tryToBuy(eve, sale.id); return r.status === 202 && r.body; }, { timeoutMs: 10_000, intervalMs: 500, what: "the next customer to get it" });
    assert.equal((await getOrder(eve, second.id)).quantity, 1);
  });
});

describe("the fast counter", () => {
  it("agrees with the database when the sale is quiet (M4)", async () => {
    const sale = await newSale({ quantity: 20 });
    await Promise.all(customers(12).map((c, i) => tryToBuy(c, sale.id, { payment_method: pay.card(i % 3 ? "ok" : "decline") })));
    const s = await waitFor(async () => { const x = await stock(sale.id); return x.reserved === 0 && x.counter_available === x.available && x; }, { timeoutMs: 30_000, what: "both numbers to be equal" });
    assert.deepEqual([s.sold, s.available], [8, 12]);
  });

  it("may forget everything in the middle of a sale (M4)", async (t) => {
    const wipe = command("REDIS_WIPE_CMD");
    if (!wipe) return t.skip("REDIS_WIPE_CMD is not set");
    const [sale, early] = [await newSale({ quantity: 60, limit_per_customer: 2 }), new Customer()];
    await buyAndPay(early, sale.id, { quantity: 2 });
    const crowd = customers(400);
    const orders: string[] = [];
    const load = steadyLoad(60, async () => {
      const c = crowd.pop();
      if (!c) return new Customer().get(`/sales/${sale.id}`);
      const r = await takeTicket(c, sale.id);
      if (!r.body?.id || r.body.status !== "admitted") return r;
      const o = await sendOrder(c, sale.id, r.body.id);
      if (o.status === 202) orders.push(o.body.id);
      return o;
    });
    await sleep(400);
    await runCommand(wipe);
    await sleep(5_000);
    const seen = tally(await load.stop());
    t.diagnostic(JSON.stringify(seen));
    // Whoever has bought two before the accident has not forgotten it.
    const again = await tryToBuy(early, sale.id);
    assert.equal(again.status, 409);
    const s = await waitFor(async () => { const x = await stock(sale.id); return x.reserved === 0 && x.counter_available === x.available && x; }, { timeoutMs: 40_000, intervalMs: 500, what: "the counter to be right again" });
    assert.ok(s.sold <= 60, `${s.sold} of 60 pieces were sold`);
    assert.ok(orders.length + 2 >= s.sold && s.sold >= 50, `the sale must go on after the accident. Sold: ${s.sold}`);
  });
});
