/** Milestone M5: messages that come twice, late, broken, or not at all. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { env, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { buy, buyAndPay, command, Customer, customers, FakePay, EUR, final, getOrder, inGroups, newSale, ok, operator, readTopic, recordsOf, runCommand, saga, send, sleep, stock, TOPICS, tryToBuy, type DeadLetter, type Order, type TopicRecord } from "./helpers.ts";

let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());
const everything = async (orderId: string): Promise<TopicRecord[]> => (await Promise.all(Object.values(TOPICS).map((t) => recordsOf(t, orderId)))).flat();
const typesOf = (list: TopicRecord[], topic: string) => [...new Map(list.filter((r) => r.topic === topic).map((r) => [r.message.id, r.message.type])).values()];
const finished = (id: string) => waitFor(async () => (await saga(id)).state === "done", { timeoutMs: 30_000, what: `the saga of ${id} to be done` });
/** The newest 300. Earlier runs have left some, too. */
async function deadLetters(): Promise<DeadLetter[]> {
  const out: DeadLetter[] = [];
  let cursor: string | null = "";
  for (let page = 0; page < 3 && cursor !== null; page++) {
    const body: { data: DeadLetter[]; next_cursor: string | null } = ok(await operator.get(`/dead-letters?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`));
    out.push(...body.data);
    cursor = body.next_cursor;
  }
  return out;
}

describe("the messages of an order", () => {
  it("have the form of the contract, and stay in their order", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const order = await buyAndPay(sam, sale.id);
    await finished(order.id);
    const list = await waitFor(async () => { const l = await everything(order.id); return typesOf(l, TOPICS.orders).length > 0 && l; }, { timeoutMs: 10_000, what: "the event order.confirmed" });
    for (const r of list) {
      assert.deepEqual(Object.keys(r.message).sort(), ["data", "id", "occurred_at", "order_id", "schema_version", "traceparent", "type"], r.topic);
      assert.equal(r.key, order.id, "the key is the ID of the order, as plain text");
      assert.equal(r.message.schema_version, 1);
      assert.match(r.message.traceparent, /^00-[0-9a-f]{32}-[0-9a-f]{16}-0[01]$/);
    }
    assert.deepEqual(typesOf(list, TOPICS.payments), ["payment.charge"]);
    assert.deepEqual(typesOf(list, TOPICS.inventory), ["stock.commit"]);
    assert.deepEqual(typesOf(list, TOPICS.shipping), ["shipment.create"]);
    assert.deepEqual(typesOf(list, TOPICS.orders), ["order.confirmed"]);
    assert.deepEqual(typesOf(list, TOPICS.replies).sort(), ["payment.succeeded", "shipment.created", "stock.committed"]);
    for (const topic of Object.values(TOPICS)) assert.equal(new Set(list.filter((r) => r.topic === topic).map((r) => r.partition)).size, 1);
  });

  it("can all come a second time", async () => {
    const sale = await newSale();
    const [good, bad] = [new Customer(), new Customer()];
    const orders: [Customer, Order][] = [[good, await buyAndPay(good, sale.id)], [bad, await final(bad, (await buy(bad, sale.id, { payment_method: pay.card("decline") })).id)]];
    for (const [, o] of orders) await finished(o.id);
    const look = async () => ({
      stock: { ...(await stock(sale.id)), counter_available: 0 }, orders: await Promise.all(orders.map(([c, o]) => getOrder(c, o.id))), steps: await Promise.all(orders.map(async ([, o]) => (await saga(o.id)).steps)),
      payments: orders.map(([, o]) => pay.of(o.id).map((p) => ({ ...p }))), events: await Promise.all(orders.map(async ([, o]) => typesOf(await everything(o.id), TOPICS.orders))),
    });
    await sleep(1_000);
    const before = await look();
    for (const [, o] of orders) for (const r of await everything(o.id)) await send(r.topic, [r]);
    await sleep(4_000);
    assert.deepEqual(await look(), before, "a repeated message has changed something");
  });

  it("do not take money when it is too late", async () => {
    const [sale, sam] = [await newSale(), new Customer()];
    const order = await final(sam, (await buy(sam, sale.id, { payment_method: pay.card("decline") })).id);
    await finished(order.id);
    const [charge] = await recordsOf(TOPICS.payments, order.id);
    const message = { ...charge!.message, id: uniq("msg"), data: { ...charge!.message.data, payment_method: "card_ok", give_up_at: new Date(Date.now() - 1000).toISOString() } };
    await send(TOPICS.payments, [{ ...charge!, value: JSON.stringify(message) }]);
    await sleep(3_000);
    assert.equal(pay.kept(order.id), 0);
    assert.equal((await getOrder(sam, order.id)).status, "cancelled");
  });
});

describe("a broken message", () => {
  it("goes to the dead letters, and the next one is processed", async () => {
    const [sale, secret] = [await newSale({ quantity: 50 }), uniq("secret")];
    const first = await buyAndPay(new Customer(), sale.id);
    await finished(first.id);
    const real = (await everything(first.id)).filter((r) => r.topic !== TOPICS.orders);
    const broken: { topic: string; partition: number; offset: number }[] = [];
    for (const topic of [TOPICS.payments, TOPICS.inventory, TOPICS.shipping, TOPICS.replies]) {
      const r = real.find((x) => x.topic === topic)!;
      const values = [`{"note":"${secret}"`, JSON.stringify({ ...r.message, id: uniq("msg"), schema_version: 99 }), JSON.stringify({ ...r.message, id: uniq("msg"), type: "coffee.make" }), JSON.stringify({ ...r.message, id: undefined })];
      // Into every partition, so that the next order must pass them.
      for (let partition = 0; partition < Number(env("TOPIC_PARTITIONS", "6")); partition++) {
        const at = await send(topic, values.map((value) => ({ partition, key: r.key, value })));
        broken.push(...at.map((o) => ({ topic, partition, offset: o.offset })));
      }
    }
    for (const o of await inGroups(customers(8), 8, (c) => buyAndPay(c, sale.id))) await finished(o.id);
    const letters = await waitFor(async () => {
      const all = await deadLetters();
      const mine = broken.map((b) => all.find((l) => l.topic === b.topic && l.partition === b.partition && l.offset === b.offset));
      return mine.every((l) => l) && (mine as DeadLetter[]);
    }, { timeoutMs: 30_000, intervalMs: 500, what: `${broken.length} dead letters` });
    assert.deepEqual([...new Set(letters.map((l) => l.consumer))].sort(), ["inventory", "orders", "payments", "shipping"]);
    assert.ok(!JSON.stringify(letters).includes(secret), "the list must not show the content of a message");

    const [one] = letters;
    const again = await operator.post<DeadLetter>(`/dead-letters/${one!.id}/replay`);
    expectStatus(again, 202);
    assert.ok(again.body.replayed_at);
    expectProblem(await operator.post(`/dead-letters/${one!.id}/replay`), 409, "already_replayed");
    expectProblem(await operator.post("/dead-letters/unknown/replay"), 404, "not_found");
  });
});

/** Every accepted order must end, once, and with the right amount of money. */
async function expectAllFair(list: { c: Customer; id: string }[], saleId: string): Promise<Order[]> {
  const ends = await Promise.all(list.map(({ c, id }) => final(c, id, 90_000)));
  await waitFor(() => { for (const o of ends) assert.equal(pay.kept(o.id), o.status === "confirmed" ? o.total.amount_minor : 0, `order ${o.id} is ${o.status}`); return true; }, { timeoutMs: 60_000, intervalMs: 500, what: "money and orders to agree" });
  const s = await waitFor(async () => { const x = await stock(saleId); return x.reserved === 0 && x; }, { timeoutMs: 60_000, intervalMs: 500, what: "no open reservation" });
  assert.equal(s.sold, ends.filter((o) => o.status === "confirmed").reduce((sum, o) => sum + o.quantity, 0));
  const events = (await readTopic(TOPICS.orders)).filter((r) => ends.some((o) => o.id === r.message?.order_id));
  for (const o of ends) assert.equal(new Set(events.filter((r) => r.message.order_id === o.id).map((r) => r.message.id)).size, 1, `order ${o.id} needs exactly one event about its end`);
  return ends;
}
const buyMany = async (saleId: string, n: number) => (await inGroups(customers(n), 5, async (c) => ({ c, r: await tryToBuy(c, saleId).catch(() => undefined) }))).flatMap(({ c, r }) => (r?.status === 202 ? [{ c, id: r.body.id }] : []));

describe("a crash", () => {
  it("of the orders service loses nothing", async (t) => {
    const kill = command("ORDERS_KILL_CMD");
    if (!kill) return t.skip("ORDERS_KILL_CMD is not set");
    // A price that no other sale has, so that its payments can be found.
    const price = EUR(9917);
    const sale = await newSale({ quantity: 200, price });
    const buying = buyMany(sale.id, 80);
    await sleep(300);
    await runCommand(kill);
    const accepted = await buying;
    t.diagnostic(`${accepted.length} orders were accepted`);
    assert.ok(accepted.length >= 5);
    // Orders whose answer was lost exist, too. So compare only the ones that we know, in a sale without others.
    await waitFor(async () => (await tryToBuy(new Customer(), sale.id).catch(() => undefined))?.status === 202, { timeoutMs: 60_000, intervalMs: 500, what: "the shop to be back" });
    const ends = await Promise.all(accepted.map(({ c, id }) => final(c, id, 90_000)));
    await waitFor(() => { for (const o of ends) assert.equal(pay.kept(o.id), o.status === "confirmed" ? o.total.amount_minor : 0, `order ${o.id} is ${o.status}`); return true; }, { timeoutMs: 60_000, intervalMs: 500, what: "money and orders to agree" });
    const s = await waitFor(async () => { const x = await stock(sale.id); return x.reserved === 0 && x; }, { timeoutMs: 60_000, intervalMs: 500, what: "no open reservation, also from orders whose answer was lost" });
    await waitFor(() => { const paid = [...pay.payments.values()].filter((p) => p.status === "succeeded" && p.amount_minor === price.amount_minor).length; assert.equal(paid, s.sold, "goods that left the shelf, and payments that came in"); return true; }, { timeoutMs: 30_000, intervalMs: 500, what: "money and goods to agree" });
  });

  it("of Redpanda stops no customer", async (t) => {
    const [stop, start] = [command("BROKER_STOP_CMD"), command("BROKER_START_CMD")];
    if (!stop || !start) return t.skip("BROKER_STOP_CMD and BROKER_START_CMD are not set");
    const sale = await newSale({ quantity: 100 });
    let accepted: { c: Customer; id: string }[] = [];
    try {
      await runCommand(stop);
      accepted = await buyMany(sale.id, 20);
      assert.equal(accepted.length, 20, "an order needs only PostgreSQL and Redis at the moment of buying");
    } finally { await runCommand(start); }
    await expectAllFair(accepted, sale.id);
    await buyAndPay(new Customer(), sale.id);
  });
});
