/** Milestone M8: a promise with a number, and an alarm that rings when it is in danger. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, env, expectProblem, expectStatus, requireService, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import { addSearchable, command, newPerson, newSpace, ok, percentile, runCommand, steadyLoad, tally, type Person, type Space } from "./helpers.ts";

const PROMETHEUS = env("PROMETHEUS_URL", "http://localhost:9090").replace(/\/+$/, "");
interface Rule { type: "alerting" | "recording"; name: string; query: string; health: string; state?: string; duration?: number; labels?: Record<string, string>; annotations?: Record<string, string> }
let ann: Person;
let space: Space;
before(async () => {
  await requireService();
  await requireService(`${PROMETHEUS}/-/ready`);
  ann = await newPerson("Ann Author");
  space = await newSpace(ann);
  await addSearchable(ann, space.id, { title: "Holidays", content: "You have 30 days of holiday a year." });
});
const rules = async (): Promise<Rule[]> => ok(await api.get(`${PROMETHEUS}/api/v1/rules`)).data.groups.flatMap((g: { rules: Rule[] }) => g.rules);
async function query(expression: string): Promise<number | null> {
  const res = ok(await api.get(`${PROMETHEUS}/api/v1/query?query=${encodeURIComponent(expression)}`));
  const value = res.data.result[0]?.value[1];
  return value === undefined || Number.isNaN(Number(value)) ? null : Number(value);
}
const send = (token: string) => () => api.post("/search", { token, json: { query: "vacation", space_ids: [space.id] } });

describe("the rules", () => {
  it("measure the error budget over four windows", async () => {
    const all = await rules();
    assert.deepEqual(all.filter((r) => r.health === "err").map((r) => r.name), [], "Prometheus cannot calculate these rules");
    const recorded = new Set(all.filter((r) => r.type === "recording").map((r) => r.name));
    for (const window of ["5m", "30m", "1h", "6h"]) assert.ok(recorded.has(`slo:search_bad:ratio_rate${window}`), `the recording rule slo:search_bad:ratio_rate${window} is missing`);
  });

  it("ring fast for a fire, and slowly for a leak", async () => {
    const alerts = (await rules()).filter((r) => r.type === "alerting");
    const plan = { SearchBudgetFastBurn: ["14.4", "rate1h", "rate5m", "page"], SearchBudgetSlowBurn: ["6", "rate6h", "rate30m", "ticket"] } as const;
    for (const [name, [factor, long, short, severity]] of Object.entries(plan)) {
      const rule = alerts.find((r) => r.name === name);
      assert.ok(rule, `the alert ${name} is missing`);
      for (const part of [factor, long, short]) assert.ok(rule.query.includes(part), `${name} needs ${part}: ${rule.query}`);
      assert.match(rule.query, /\band\b/, "both windows must be over the limit. The short one ends the alarm soon after the fire is out");
      assert.equal(rule.labels?.severity, severity);
      assert.match(rule.annotations?.runbook_url ?? "", /\S/, `${name} needs a runbook_url. Somebody will be tired`);
    }
  });

  it("count a search as bad if it fails or is slow", async () => {
    const load = steadyLoad(20, send(await ann.token()));
    await sleep(20_000);
    const results = await load.stop();
    assert.deepEqual(tally(results), { "200": results.length });
    const p95 = percentile(results.map((r) => r.ms), 95);
    assert.ok(p95 < 500, `p95 is ${Math.round(p95)} ms, and the promise is 500 ms`);
    const ratio = await waitFor(async () => { const v = await query("slo:search_bad:ratio_rate5m"); return v !== null && { v }; }, { timeoutMs: 60_000, intervalMs: 2_000, what: "a value of slo:search_bad:ratio_rate5m" });
    assert.ok(ratio.v >= 0 && ratio.v <= 1, `a ratio is between 0 and 1, and not ${ratio.v}`);
  });
});

describe("a fire", () => {
  it("rings within three minutes", async (t) => {
    const [on, off] = [command("FAULT_ON_CMD"), command("FAULT_OFF_CMD")];
    if (!on || !off) return t.skip("FAULT_ON_CMD and FAULT_OFF_CMD are not set");
    const token = await ann.token();
    await runCommand(on);
    const load = steadyLoad(20, send(token));
    try {
      const failed = await waitFor(async () => { const r = await ann.search("vacation"); return r.status !== 200 && r; }, { timeoutMs: 45_000, intervalMs: 500, what: "the fault to have an effect" });
      expectProblem(failed, 503, "search_unavailable");
      // Everything that needs no search still works.
      expectStatus(await ann.get(`/spaces/${space.id}/documents`), 200);
      const started = performance.now();
      await waitFor(async () => (await rules()).find((r) => r.name === "SearchBudgetFastBurn")?.state === "firing", { timeoutMs: 180_000, intervalMs: 3_000, what: "SearchBudgetFastBurn to fire" });
      t.diagnostic(`the alarm came after ${Math.round((performance.now() - started) / 1000)} s`);
    } finally { await load.stop(); await runCommand(off); }
    const back = performance.now();
    await waitFor(async () => (await ann.search("vacation")).status === 200, { timeoutMs: 90_000, intervalMs: 500, what: "search to work again" });
    t.diagnostic(`search was back after ${Math.round((performance.now() - back) / 1000)} s`);
  });
});
