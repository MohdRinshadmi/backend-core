/** Milestone M8: one ride, one story, and an alarm that rings in time. */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { api, env, expectStatus, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { Car, command, from, hangUp, inGroups, newCity, ok, percentile, Rider, runCommand, sleep, type Ride } from "./helpers.ts";

const url = (name: string, fallback: string) => env(name, fallback).replace(/\/+$/, "");
const [TEMPO, PROMETHEUS, LOKI] = [url("TEMPO_URL", "http://localhost:3200"), url("PROMETHEUS_URL", "http://localhost:9090"), url("LOKI_URL", "http://localhost:3100")];
before(() => requireService());
after(hangUp);
const newTrace = () => { const trace = randomBytes(16).toString("hex"); return { trace, headers: { traceparent: `00-${trace}-${randomBytes(8).toString("hex")}-01` } }; };

describe("a trace", () => {
  it("follows a ride through all services, and so do the logs", async () => {
    await Promise.all([requireService(`${TEMPO}/ready`), requireService(`${LOKI}/ready`)]);
    const [city, rider] = [newCity(), new Rider()];
    const car = await new Car().start(from(city, 200, 0));
    const [price, order, end] = [newTrace(), newTrace(), newTrace()];
    const quote = ok(await rider.post("/quotes", { pickup: city, destination: from(city, 4000, 0), vehicle_class: "standard" }, { headers: price.headers }), 201);
    const ride = ok(await rider.order(quote.id, randomUUID(), order.headers), 201);
    ok(await car.accept(await car.nextOffer()));
    for (const s of ["arrival", "start"] as const) ok(await car.step(ride.id, s));
    ok(await car.post<Ride>(`/rides/${ride.id}/completion`, undefined, { headers: end.headers }));

    const plan = [[price.trace, ["edge", "pricing", "locations"]], [order.trace, ["edge", "dispatch", "locations"]], [end.trace, ["edge", "dispatch", "billing"]]] as const;
    for (const [trace, services] of plan) {
      const wanted = services.map((s) => `ridenow-${s}`);
      const text = await waitFor(async () => {
        const res = await api.get(`${TEMPO}/api/v2/traces/${trace}`, { headers: { accept: "application/json" } });
        if (res.status === 404) return false;
        expectStatus(res, 200);
        const groups = (res.body.trace?.resourceSpans ?? res.body.trace?.batches ?? []) as any[];
        const seen = new Set(groups.map((g) => (g.resource?.attributes as any[])?.find((a) => a.key === "service.name")?.value?.stringValue));
        assert.deepEqual(wanted.filter((s) => !seen.has(s)), [], `the trace ${trace} has only: ${[...seen].join(", ")}`);
        return res.text;
      }, { timeoutMs: 60_000, intervalMs: 1_000, what: `a trace with ${wanted.join(", ")}. Is TRACE_KEEP_PERCENT 100 for the tests?` });
      for (const secret of [rider.token, car.display_name, car.vehicle.plate]) assert.ok(!text.includes(secret), "a trace must not contain what is private");
    }
    const query = encodeURIComponent(`{service_name=~"ridenow-.+"} |= "${end.trace}"`);
    await waitFor(async () => {
      const res = await api.get(`${LOKI}/loki/api/v1/query_range?query=${query}&since=10m&limit=200`);
      expectStatus(res, 200);
      const services = new Set((res.body.data.result as { stream: Record<string, string> }[]).map((r) => r.stream.service_name));
      for (const s of ["ridenow-edge", "ridenow-dispatch", "ridenow-billing"]) assert.ok(services.has(s), `no line of ${s} has the ID of the trace. Found: ${[...services].join(", ") || "nothing"}`);
      return true;
    }, { timeoutMs: 45_000, intervalMs: 1_000, what: "log lines of three services in Loki" });
    const series = ok(await api.get(`${LOKI}/loki/api/v1/series?match[]=${encodeURIComponent('{service_name=~"ridenow-.+"}')}&since=1h`)).data as Record<string, string>[];
    const labels = new Set(series.flatMap((s) => Object.keys(s)));
    for (const bad of ["trace_id", "request_id", "driver_id", "ride_id", "cell"]) assert.ok(!labels.has(bad), `${bad} is a label. Then each value makes a new stream`);
  });
});

interface Rule { type: string; name: string; query: string; health: string; state?: string; labels?: Record<string, string>; annotations?: Record<string, string> }
const rules = async (): Promise<Rule[]> => ok(await api.get(`${PROMETHEUS}/api/v1/rules`)).data.groups.flatMap((g: { rules: Rule[] }) => g.rules);

describe("the rules", () => {
  it("measure the error budget over four windows, and ring in two ways", async () => {
    await requireService(`${PROMETHEUS}/-/ready`);
    const all = await rules();
    assert.deepEqual(all.filter((r) => r.health === "err").map((r) => r.name), [], "Prometheus cannot calculate these rules");
    for (const w of ["5m", "30m", "1h", "6h"]) assert.ok(all.some((r) => r.type === "recording" && r.name === `slo:searches_bad:ratio_rate${w}`), `the recording rule slo:searches_bad:ratio_rate${w} is missing`);
    const plan = { SearchBudgetFastBurn: ["14.4", "rate1h", "rate5m", "page"], SearchBudgetSlowBurn: ["6", "rate6h", "rate30m", "ticket"] } as const;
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

/** Asks for a car next to a free one, takes the ride, and gives it back. Returns the time until the offer. */
async function search(rider: Rider, car: Car, city: { lat: number; lng: number }): Promise<number> {
  const quote = await rider.quote(city);
  const started = performance.now();
  const ride = ok(await rider.order(quote.id), 201);
  try { await car.nextOffer(6_000); return performance.now() - started; } catch { return Infinity; } finally { await rider.post(`/rides/${ride.id}/cancellation`).catch(() => undefined); }
}

describe("the promise", () => {
  it("holds on a normal day: an offer within two seconds", async (t) => {
    const times = (await inGroups(Array.from({ length: 10 }), 10, async () => {
      const [city, rider] = [newCity(), new Rider()];
      const car = await new Car().start(from(city, 300, 0));
      const out: number[] = [];
      for (let i = 0; i < 6; i++) out.push(await search(rider, car, city));
      car.hangUp();
      return out;
    })).flat();
    t.diagnostic(`p50 ${Math.round(percentile(times, 50))} ms, p95 ${Math.round(percentile(times, 95))} ms`);
    assert.ok(percentile(times, 95) < 2_000);
  });

  it("is broken when the shards are slow, and the alarm rings within three minutes", async (t) => {
    const [on, off] = [command("SLOW_ON_CMD"), command("SLOW_OFF_CMD")];
    if (!on || !off) return t.skip("SLOW_ON_CMD and SLOW_OFF_CMD are not set");
    let running = true;
    // A free car next to each rider. Without one, a late offer is nobody's fault.
    const people = await inGroups(Array.from({ length: 6 }), 6, async () => { const city = newCity(); await new Car().start(from(city, 300, 0)); return { rider: new Rider(), city }; });
    try {
      await runCommand(on);
      const load = people.map(async ({ rider, city }) => { while (running) { const r = await rider.post("/quotes", { pickup: city, destination: from(city, 2000, 0), vehicle_class: "standard" }).catch(() => undefined); const ride = r?.status === 201 ? await rider.order(r.body.id).catch(() => undefined) : undefined; await sleep(3_000); if (ride?.status === 201) await rider.post(`/rides/${ride.body.id}/cancellation`).catch(() => undefined); } });
      const started = performance.now();
      try { await waitFor(async () => (await rules()).find((r) => r.name === "SearchBudgetFastBurn")?.state === "firing", { timeoutMs: 180_000, intervalMs: 3_000, what: "SearchBudgetFastBurn to fire" }); }
      finally { running = false; await Promise.all(load); }
      t.diagnostic(`the alarm came after ${Math.round((performance.now() - started) / 1000)} s`);
    } finally { await runCommand(off); }
  });
});
