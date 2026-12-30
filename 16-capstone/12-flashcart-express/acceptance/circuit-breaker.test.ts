/** Milestone M6: the bank is slow, or gone. The shop is neither. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, expectProblem, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { admitted, answer, buyAndPay, Customer, customers, FakePay, final, inGroups, newSale, openForBusiness, percentile, sendOrder, sleep, stock, tally, tryToBuy, type Order } from "./helpers.ts";

const OPEN_MS = Number(process.env.BREAKER_OPEN_MS ?? 2_000);
let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());

describe("a bank that says no", () => {
  it("is healthy: 40 declined cards change nothing for the next customer", async () => {
    const sale = await newSale({ quantity: 100 });
    const ends = await inGroups(customers(40), 10, async (c) => final(c, (await tryToBuy(c, sale.id, { payment_method: pay.card("decline") })).body.id));
    assert.deepEqual(tally(ends), { cancelled: 40 });
    assert.ok(ends.every((o) => o.cancelled_reason === "payment_declined"));
    await buyAndPay(new Customer(), sale.id);
  });
});

describe("a slow bank", () => {
  it("does not slow down the shop", async (t) => {
    const sale = await newSale({ quantity: 100 });
    const tickets = await inGroups(customers(15), 15, async (c) => ({ c, ticket: await admitted(c, sale.id) }));
    pay.weather = "silent";
    try {
      const orders = await Promise.all(tickets.map(({ c, ticket }) => sendOrder(c, sale.id, ticket)));
      const pages = await inGroups(Array.from({ length: 100 }), 10, () => api.get("/products"));
      const [slowOrder, slowPage] = [percentile(orders.map((r) => r.ms), 95), percentile(pages.map((r) => r.ms), 95)];
      t.diagnostic(`p95: orders ${Math.round(slowOrder)} ms, products ${Math.round(slowPage)} ms`);
      assert.deepEqual(tally(orders.map((o) => ({ status: answer(o) }))), { "202": 15 });
      assert.ok(slowOrder < 500 && slowPage < 300, "nobody may wait for the bank");
    } finally { pay.weather = undefined; }
    await openForBusiness();
  });
});

describe("a bank that is down", () => {
  it("is left alone, nobody holds goods that cannot be paid, and everything comes back by itself", async (t) => {
    const sale = await newSale({ quantity: 1000 });
    const accepted: { c: Customer; order: Order }[] = [];
    pay.weather = "error";
    let back: number;
    try {
      const refused = await waitFor(async () => {
        const answers = await Promise.all(customers(4).map(async (c) => ({ c, r: await tryToBuy(c, sale.id) })));
        for (const { c, r } of answers) if (r.status === 202) accepted.push({ c, order: r.body });
        return answers.find(({ r }) => r.status === 503)?.r;
      }, { timeoutMs: 30_000, intervalMs: 200, what: "the circuit breaker to open. More than 20 calls have failed" });
      expectProblem(refused, 503, "payments_unavailable");
      const wait = Number(refused.headers.get("retry-after"));
      assert.ok(wait >= 1 && wait <= Math.ceil(OPEN_MS / 1000) + 1, `Retry-After is ${wait}`);

      const quiet = await newSale({ quantity: 10 });
      const tickets = await Promise.all(customers(60).map(async (c) => ({ c, ticket: await admitted(c, quiet.id) })));
      const [calls, started] = [pay.charges.length, Date.now()];
      const answers: Awaited<ReturnType<typeof sendOrder>>[] = [];
      for (const { c, ticket } of tickets) { answers.push(await sendOrder(c, quiet.id, ticket)); await sleep(50); }
      const seconds = (Date.now() - started) / 1000;
      const seen = tally(answers.map((a) => ({ status: answer(a) })));
      t.diagnostic(`${JSON.stringify(seen)}, and ${pay.charges.length - calls} calls to the bank in ${seconds.toFixed(1)} s`);
      assert.deepEqual(Object.keys(seen).filter((k) => k !== "202" && k !== "503 payments_unavailable"), []);
      assert.ok((seen["202"] ?? 0) <= 8, "only a few orders may try whether the bank is back");
      assert.ok(pay.charges.length - calls <= Math.ceil((seconds * 1000) / OPEN_MS) * 2 + 2, "an open breaker lets one call through from time to time, and not the waiting orders of everybody");
      assert.ok(percentile(answers.filter((a) => a.status === 503).map((a) => a.ms), 95) < 250, "a no must be fast");
      const s = await stock(quiet.id);
      assert.equal(s.available + (seen["202"] ?? 0), 10, "a refused order must not hold goods");
    } finally { pay.weather = undefined; back = Date.now(); }
    await waitFor(async () => (await tryToBuy(new Customer(), sale.id)).status === 202, { timeoutMs: OPEN_MS + 15_000, intervalMs: 250, what: "the breaker to close" });
    t.diagnostic(`the shop was open again after ${Date.now() - back} ms`);
    const ends = await Promise.all(accepted.map(({ c, order }) => final(c, order.id)));
    for (const o of ends) assert.equal(pay.kept(o.id), o.status === "confirmed" ? o.total.amount_minor : 0);
    t.diagnostic(`orders from before: ${JSON.stringify(tally(ends))}`);
    await buyAndPay(new Customer(), sale.id);
  });
});
