/** Milestone M10: a whole sale, and what it looks like while something breaks. Tests with commands need the cluster for themselves. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { answer, command, Customer, customers, FakePay, final, inGroups, newSale, openForBusiness, percentile, runCommand, sleep, steadyLoad, stock, tally, tryToBuy, type Order, type Sale } from "./helpers.ts";

let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());

/** The accountant and the warehouse compare their lists. */
async function closeTheBooks(sale: Sale, accepted: { c: Customer; id: string }[]): Promise<Order[]> {
  const ends = await inGroups(accepted, 50, ({ c, id }) => final(c, id, 90_000));
  await waitFor(() => { for (const o of ends) assert.equal(pay.kept(o.id), o.status === "confirmed" ? o.total.amount_minor : 0, `order ${o.id} is ${o.status}`); return true; }, { timeoutMs: 60_000, intervalMs: 500, what: "money and orders to agree" });
  const s = await waitFor(async () => { const x = await stock(sale.id); return x.reserved === 0 && x.counter_available === x.available && x; }, { timeoutMs: 60_000, intervalMs: 500, what: "the stock to be quiet" });
  assert.ok(s.sold <= s.total);
  return ends;
}

describe("a whole sale", () => {
  it("of 60 pieces for 300 people ends with books that agree", async (t) => {
    const sale = await newSale({ quantity: 60, limit_per_customer: 1, admissions_per_second: 100 });
    const accepted: { c: Customer; id: string }[] = [];
    const answers = await Promise.all(customers(300).map(async (c, i) => {
      const card = pay.card(i % 5 === 0 ? "decline" : i % 7 === 0 ? (n) => (n === 1 ? "takes_and_drops" : "ok") : "ok");
      // People do not give up at the first no: a piece can come back.
      for (let round = 0; ; round++) {
        const r = await tryToBuy(c, sale.id, { payment_method: card });
        if (r.status === 202) accepted.push({ c, id: r.body.id });
        if (r.status === 202 || round === 3) return r;
        await sleep(1_500);
      }
    }));
    t.diagnostic(JSON.stringify(tally(answers.map((a) => ({ status: answer(a) })))));
    const ends = await closeTheBooks(sale, accepted);
    const [s, confirmed] = [await stock(sale.id), ends.filter((o) => o.status === "confirmed").length];
    assert.equal(s.sold, confirmed);
    assert.ok(confirmed >= 50, `only ${confirmed} of 60 pieces were sold, although 240 people had a good card`);
  });

  it("does not notice 300 ms more at the bank", async (t) => {
    const sale = await newSale({ quantity: 10_000 });
    pay.latencyMs = 300;
    const accepted: { c: Customer; id: string }[] = [];
    try {
      const load = steadyLoad(20, async () => { const c = new Customer(); const r = await tryToBuy(c, sale.id); if (r.status === 202) accepted.push({ c, id: r.body.id }); return r; });
      await sleep(5_000);
      const results = await load.stop();
      const p95 = percentile(results.map((r) => r.ms), 95);
      t.diagnostic(`${results.length} orders, p95 ${Math.round(p95)} ms`);
      assert.deepEqual(tally(results), { "202": results.length });
      assert.ok(p95 < 300, `p95 is ${Math.round(p95)} ms`);
      const ends = await closeTheBooks(sale, accepted);
      assert.deepEqual(tally(ends), { confirmed: ends.length });
    } finally { pay.latencyMs = 5; }
  });
});

describe("pods that die", () => {
  it("cost some answers, and never money or goods", async (t) => {
    const kill = command("PODS_KILL_CMD");
    if (!kill) return t.skip("PODS_KILL_CMD is not set");
    const sale = await newSale({ quantity: 10_000 });
    const accepted: { c: Customer; id: string }[] = [];
    const load = steadyLoad(20, async () => { const c = new Customer(); const r = await tryToBuy(c, sale.id); if (r.status === 202) accepted.push({ c, id: r.body.id }); return r; });
    await sleep(2_000);
    await runCommand(kill);
    await sleep(10_000);
    const results = await load.stop();
    t.diagnostic(JSON.stringify(tally(results)));
    assert.ok(accepted.length >= results.length * 0.8, `only ${accepted.length} of ${results.length} orders were accepted. Does each service have two pods?`);
    await closeTheBooks(sale, accepted);
    await openForBusiness();
  });
});

describe("a deployment", () => {
  it("fails no request at 100 per second", async (t) => {
    const cmd = command("ROLLOUT_CMD");
    if (!cmd) return t.skip("ROLLOUT_CMD is not set");
    const [sale, accepted] = [await newSale({ quantity: 100_000 }), [] as { c: Customer; id: string }[]];
    let n = 0;
    const load = steadyLoad(100, async () => {
      const c = new Customer();
      if (n++ % 10) return c.get(`/sales/${sale.id}`);
      const r = await tryToBuy(c, sale.id);
      if (r.status === 202) accepted.push({ c, id: r.body.id });
      return r;
    });
    let results: Awaited<ReturnType<typeof load.stop>> = [];
    try { await sleep(2_000); await runCommand(cmd, 300_000); await sleep(3_000); } finally { results = await load.stop(); }
    t.diagnostic(`${results.length} requests during the rollout, p99 ${Math.round(percentile(results.map((r) => r.ms), 99))} ms`);
    assert.deepEqual(Object.keys(tally(results)).sort(), ["200", "202"], JSON.stringify(tally(results)));
    await closeTheBooks(sale, accepted);
  });
});
