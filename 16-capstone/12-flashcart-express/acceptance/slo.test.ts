/** Milestone M9: one order, one story, and an alarm that rings in time. */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { api, env, expectStatus, requireService, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import { address, admitted, buyAndPay, Customer, FakePay, newSale, ok, openForBusiness, orderInput, percentile, saga, sendOrder, steadyLoad, tally, takeTicket, type Order, type Sale } from "./helpers.ts";

const TEMPO = env("TEMPO_URL", "http://localhost:3200").replace(/\/+$/, "");
const PROMETHEUS = env("PROMETHEUS_URL", "http://localhost:9090").replace(/\/+$/, "");
let pay: FakePay;
before(async () => { await requireService(); pay = await FakePay.start(); });
after(() => pay?.close());

describe("a trace", () => {
  it("follows an order through all five services", async () => {
    await requireService(`${TEMPO}/ready`);
    const [trace, span] = [randomBytes(16).toString("hex"), randomBytes(8).toString("hex")];
    const [sale, sam] = [await newSale(), new Customer()];
    const order = ok(await sam.post<Order>("/orders", orderInput(sale.id, await admitted(sam, sale.id)), { idempotencyKey: randomUUID(), headers: { traceparent: `00-${trace}-${span}-01` } }), 202);
    await waitFor(async () => (await saga(order.id)).state === "done", { timeoutMs: 20_000, what: "the saga to be done" });
    const wanted = ["gateway", "orders", "inventory", "payments", "shipping"].map((s) => `flashcart-${s}`);
    const all = await waitFor(async () => {
      const res = await api.get(`${TEMPO}/api/v2/traces/${trace}`, { headers: { accept: "application/json" } });
      if (res.status === 404) return false;
      expectStatus(res, 200);
      const groups = (res.body.trace?.resourceSpans ?? res.body.trace?.batches ?? []) as any[];
      const seen = new Set(groups.map((g) => (g.resource?.attributes as any[])?.find((a) => a.key === "service.name")?.value?.stringValue));
      assert.deepEqual(wanted.filter((s) => !seen.has(s)), [], `the trace ${trace} has only: ${[...seen].join(", ")}`);
      return res.text;
    }, { timeoutMs: 60_000, intervalMs: 1_000, what: "a trace with five services. Is TRACE_KEEP_PERCENT 100 for the tests?" });
    for (const secret of [address.name, address.street, "card_ok", sam.token.slice(-40)]) assert.ok(!all.includes(secret), `${secret} must not be in a trace`);
  });
});

interface Rule { type: string; name: string; query: string; health: string; state?: string; labels?: Record<string, string>; annotations?: Record<string, string> }
const rules = async (): Promise<Rule[]> => ok(await api.get(`${PROMETHEUS}/api/v1/rules`)).data.groups.flatMap((g: { rules: Rule[] }) => g.rules);

describe("the rules", () => {
  it("measure the error budget over four windows, and ring in two ways", async () => {
    await requireService(`${PROMETHEUS}/-/ready`);
    const all = await rules();
    assert.deepEqual(all.filter((r) => r.health === "err").map((r) => r.name), [], "Prometheus cannot calculate these rules");
    for (const w of ["5m", "30m", "1h", "6h"]) assert.ok(all.some((r) => r.type === "recording" && r.name === `slo:orders_bad:ratio_rate${w}`), `the recording rule slo:orders_bad:ratio_rate${w} is missing`);
    const plan = { OrderBudgetFastBurn: ["14.4", "rate1h", "rate5m", "page"], OrderBudgetSlowBurn: ["6", "rate6h", "rate30m", "ticket"] } as const;
    for (const [name, [factor, long, short, severity]] of Object.entries(plan)) {
      const rule = all.find((r) => r.type === "alerting" && r.name === name);
      assert.ok(rule, `the alert ${name} is missing`);
      for (const part of [factor, long, short]) assert.ok(rule.query.includes(part), `${name} needs ${part}: ${rule.query}`);
      assert.match(rule.query, /\band\b/);
      assert.equal(rule.labels?.severity, severity);
      assert.match(rule.annotations?.runbook_url ?? "", /\S/, `${name} needs a runbook_url`);
    }
  });
});

describe("the promise", () => {
  const orderAll = (sale: Sale) => async () => {
    const c = new Customer();
    const t = await takeTicket(c, sale.id);
    return t.status >= 400 || t.body.status !== "admitted" ? t : sendOrder(c, sale.id, t.body.id);
  };

  it("holds on a normal day", async (t) => {
    const sale = await newSale({ quantity: 100_000 });
    const load = steadyLoad(20, orderAll(sale));
    await sleep(10_000);
    const results = await load.stop();
    assert.deepEqual(tally(results), { "202": results.length });
    const p95 = percentile(results.map((r) => r.ms), 95);
    t.diagnostic(`p95 ${Math.round(p95)} ms`);
    assert.ok(p95 < 300, `p95 is ${Math.round(p95)} ms`);
  });

  it("is broken when the bank is down, and the alarm rings within three minutes", async (t) => {
    const sale = await newSale({ quantity: 100_000 });
    pay.weather = "error";
    const load = steadyLoad(20, orderAll(sale));
    try {
      const started = performance.now();
      await waitFor(async () => (await rules()).find((r) => r.name === "OrderBudgetFastBurn")?.state === "firing", { timeoutMs: 180_000, intervalMs: 3_000, what: "OrderBudgetFastBurn to fire" });
      t.diagnostic(`the alarm came after ${Math.round((performance.now() - started) / 1000)} s`);
    } finally { pay.weather = undefined; t.diagnostic(JSON.stringify(tally(await load.stop()))); }
    await openForBusiness();
    await buyAndPay(new Customer(), sale.id);
  });
});
