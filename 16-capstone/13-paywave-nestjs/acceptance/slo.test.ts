/** Milestone M8: one payment, one story, and an alarm that rings in time. */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, env, expectProblem, expectStatus, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { command, EUR, newPeople, newPerson, ok, percentile, richPerson, runCommand, sleep, steadyLoad, tally, deposit, type Person, type Wallet } from "./helpers.ts";

const TEMPO = env("TEMPO_URL", "http://localhost:3200").replace(/\/+$/, "");
const PROMETHEUS = env("PROMETHEUS_URL", "http://localhost:9090").replace(/\/+$/, "");
before(() => requireService());

describe("a trace", () => {
  it("follows a payment from the door into the copy", async () => {
    await requireService(`${TEMPO}/ready`);
    const [trace, span] = [randomBytes(16).toString("hex"), randomBytes(8).toString("hex")];
    const [ann, bob] = [await richPerson(1_000), await newPerson()];
    expectStatus(await ann.post("/transfers", { recipient: { type: "phone", phone: bob.input.phone }, amount: EUR(987), note: "a private note" }, { idempotencyKey: randomUUID(), headers: { traceparent: `00-${trace}-${span}-01` } }), 201);
    const wanted = ["paywave-api", "paywave-ledger", "paywave-projector"];
    const text = await waitFor(async () => {
      const res = await api.get(`${TEMPO}/api/v2/traces/${trace}`, { headers: { accept: "application/json" } });
      if (res.status === 404) return false;
      expectStatus(res, 200);
      const groups = (res.body.trace?.resourceSpans ?? res.body.trace?.batches ?? []) as any[];
      const seen = new Set(groups.map((g) => (g.resource?.attributes as any[])?.find((a) => a.key === "service.name")?.value?.stringValue));
      assert.deepEqual(wanted.filter((s) => !seen.has(s)), [], `the trace ${trace} has only: ${[...seen].join(", ")}`);
      return res.text;
    }, { timeoutMs: 60_000, intervalMs: 1_000, what: "a trace with three services. Is TRACE_KEEP_PERCENT 100 for the tests?" });
    for (const secret of ["a private note", bob.input.phone, ann.token, ann.input.email]) assert.ok(!text.includes(secret), "a trace must not contain what is private");
  });
});

interface Rule { type: string; name: string; query: string; health: string; state?: string; labels?: Record<string, string>; annotations?: Record<string, string> }
const rules = async (): Promise<Rule[]> => ok(await api.get(`${PROMETHEUS}/api/v1/rules`)).data.groups.flatMap((g: { rules: Rule[] }) => g.rules);

describe("the rules", () => {
  it("measure the error budget over four windows, and ring in two ways", async () => {
    await requireService(`${PROMETHEUS}/-/ready`);
    const all = await rules();
    assert.deepEqual(all.filter((r) => r.health === "err").map((r) => r.name), [], "Prometheus cannot calculate these rules");
    for (const w of ["5m", "30m", "1h", "6h"]) assert.ok(all.some((r) => r.type === "recording" && r.name === `slo:transfers_bad:ratio_rate${w}`), `the recording rule slo:transfers_bad:ratio_rate${w} is missing`);
    const plan = { TransferBudgetFastBurn: ["14.4", "rate1h", "rate5m", "page"], TransferBudgetSlowBurn: ["6", "rate6h", "rate30m", "ticket"] } as const;
    for (const [name, [factor, long, short, severity]] of Object.entries(plan)) {
      const rule = all.find((r) => r.type === "alerting" && r.name === name);
      assert.ok(rule, `the alert ${name} is missing`);
      for (const part of [factor, long, short]) assert.ok(rule.query.includes(part), `${name} needs ${part}: ${rule.query}`);
      assert.match(rule.query, /\band\b/);
      assert.equal(rule.labels?.severity, severity);
      assert.match(rule.annotations?.runbook_url ?? "", /\S/, `${name} needs a runbook_url`);
    }
    assert.ok(all.some((r) => r.type === "alerting" && r.name === "BooksDoNotAgree"), "the alert BooksDoNotAgree is missing. One single cent is enough for it");
  });
});

describe("the promise", () => {
  let people: Person[];
  before(async () => { people = await newPeople(8); for (const p of people) await deposit(p, 50_000); });
  const pay = () => { const i = Math.floor(Math.random() * 8); return people[i]!.pay(people[(i + 1) % 8]!, 1); };

  it("holds on a normal day", async (t) => {
    const load = steadyLoad(30, pay);
    await sleep(10_000);
    const results = await load.stop();
    assert.deepEqual(tally(results), { "201": results.length });
    const p95 = percentile(results.map((r) => r.ms), 95);
    t.diagnostic(`p95 ${Math.round(p95)} ms`);
    assert.ok(p95 < 500, `p95 is ${Math.round(p95)} ms, and the promise is 500 ms`);
  });

  it("is broken without the ledger, and the alarm rings within three minutes", async (t) => {
    const [on, off] = [command("FAULT_ON_CMD"), command("FAULT_OFF_CMD")];
    if (!on || !off) return t.skip("FAULT_ON_CMD and FAULT_OFF_CMD are not set");
    await runCommand(on);
    const load = steadyLoad(20, pay);
    try {
      const failed = await waitFor(async () => { const r = await pay(); return r.status !== 201 && r; }, { timeoutMs: 45_000, intervalMs: 500, what: "the fault to have an effect" });
      expectProblem(failed, 503, "ledger_unavailable");
      ok(await people[0]!.get<Wallet>("/wallet")); // Reading needs no ledger.
      const started = performance.now();
      await waitFor(async () => (await rules()).find((r) => r.name === "TransferBudgetFastBurn")?.state === "firing", { timeoutMs: 180_000, intervalMs: 3_000, what: "TransferBudgetFastBurn to fire" });
      t.diagnostic(`the alarm came after ${Math.round((performance.now() - started) / 1000)} s`);
    } finally { await load.stop(); await runCommand(off); }
    await waitFor(async () => (await pay()).status === 201, { timeoutMs: 90_000, intervalMs: 500, what: "payments to work again" });
  });
});
