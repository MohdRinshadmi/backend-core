/** Milestone M3: everybody asks for the same thing at the same time. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, expectStatus, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { admitted, answer, buy, command, Customer, customers, FakePay, inGroups, newSale, ok, percentile, runCommand, sendOrder, sleep, steadyLoad, tally, tryToBuy, type Sale } from "./helpers.ts";

let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());
const status = async (id: string) => ok(await api.get<Sale>(`/sales/${id}`)).status;

describe("the page of the sale", () => {
  it("stays fast while everybody presses F5", async (t) => {
    const sale = await newSale({ quantity: 100 });
    const load = steadyLoad(500, () => api.get(`/sales/${sale.id}`));
    const orders = await inGroups(customers(60), 10, (c) => tryToBuy(c, sale.id));
    await sleep(3_000);
    const results = await load.stop();
    assert.deepEqual(tally(results), { "200": results.length });
    for (const o of orders) expectStatus(o, 202);
    const p95 = percentile(results.map((r) => r.ms), 95);
    t.diagnostic(`${results.length} requests, p95 ${Math.round(p95)} ms`);
    assert.ok(p95 < 250, `p95 is ${Math.round(p95)} ms`);
  });

  it("does not ask Redis for every visitor", async (t) => {
    const cmd = command("REDIS_COMMANDS_CMD");
    if (!cmd) return t.skip("REDIS_COMMANDS_CMD is not set");
    const count = async () => { const n = /total_commands_processed:(\d+)/.exec(await runCommand(cmd)); assert.ok(n, "REDIS_COMMANDS_CMD must print total_commands_processed"); return Number(n[1]); };
    const sale = await newSale();
    await status(sale.id);
    const quiet = await count();
    await sleep(3_000);
    const [idle, results] = [(await count()) - quiet, await inGroups(Array.from({ length: 3_000 }), 100, () => api.get(`/sales/${sale.id}`))];
    const used = (await count()) - quiet - idle * 2;
    for (const r of results) expectStatus(r, 200);
    t.diagnostic(`${used} commands more for 3,000 visitors, and ${idle} in 3 quiet seconds`);
    assert.ok(used < 600, `${used} commands for 3,000 visitors. The rate limit of visitors without a token must not cost a command for each of them either`);
  });

  it("is not older than about a second", async () => {
    const [sale, sam] = [await newSale({ quantity: 1 }), new Customer()];
    assert.equal(await status(sale.id), "live");
    await buy(sam, sale.id, { payment_method: pay.card("silent") });
    await waitFor(async () => (await status(sale.id)) === "sold_out", { timeoutMs: 2_500, what: "the page to say sold_out" });
    // Nobody pays, so the piece comes back.
    await waitFor(async () => (await status(sale.id)) === "live", { timeoutMs: 25_000, intervalMs: 250, what: "the page to say live again, after the end of the reservation" });
    expectStatus(await tryToBuy(new Customer(), sale.id), 202);
  });
});

describe("the last pieces", () => {
  it("are found, although the counter has several parts", async () => {
    const sale = await newSale({ quantity: 13 });
    for (const [i, c] of customers(13).entries()) {
      const r = await tryToBuy(c, sale.id);
      assert.equal(r.status, 202, `${13 - i} pieces are left, and customer ${i + 1} heard ${answer(r)}`);
    }
    assert.equal(answer(await tryToBuy(new Customer(), sale.id)), "409 sold_out");
  });

  it("can be the two halves of one order", async () => {
    const sale = await newSale({ quantity: 8, limit_per_customer: 8 });
    await inGroups(customers(5), 1, (c) => buy(c, sale.id));
    expectStatus(await tryToBuy(new Customer(), sale.id, { quantity: 3 }), 202);
  });

  it("are gone, and then a no is cheap", async (t) => {
    const sale = await newSale({ quantity: 1 });
    const crowd = customers(300);
    const tickets = await inGroups(crowd, 50, async (c) => ({ c, ticket: await admitted(c, sale.id) }));
    await buy(new Customer(), sale.id).catch(() => undefined);
    await sleep(1_200);
    const answers = await inGroups(tickets, 50, ({ c, ticket }) => sendOrder(c, sale.id, ticket));
    for (const a of answers) assert.equal(answer(a), "409 sold_out");
    const p95 = percentile(answers.map((a) => a.ms), 95);
    t.diagnostic(`p95 of a no: ${Math.round(p95)} ms`);
    assert.ok(p95 < 250, `p95 is ${Math.round(p95)} ms`);
  });
});
