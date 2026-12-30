/** Milestone M7: numbers that somebody can use at three in the morning, and a short look at the speed. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, env, expectStatus, metricSum, requireService, scrapeMetrics, sleep, type Sample } from "../../tools/acceptance-kit.ts";
import { ago, newPlace, ok, percentile, reading, type Place } from "./helpers.ts";

let place: Place;
before(async () => { await requireService(); place = await newPlace(100); });
const ROUTE = "/garages/{garage_id}";
/** Gin calls it ":garage_id". Both spellings are fine, as long as it is the template. */
async function scrape(): Promise<Sample[]> {
  const samples = await scrapeMetrics();
  for (const s of samples) if (s.labels.route) s.labels.route = s.labels.route.replace(/:(\w+)/g, "{$1}");
  return samples;
}
const sum = (samples: Sample[], name: string, labels = {}) => { try { return metricSum(samples, name, labels); } catch { return 0; } };

describe("the metrics", () => {
  it("count requests by route, method and class of status", async () => {
    const before = await scrape();
    for (let i = 0; i < 5; i++) ok(await api.get(`/garages/${place.garage.id}`));
    expectStatus(await api.get("/garages/no-such-garage"), 404);
    await api.get("/scan-by-a-bot-1");
    const after = await scrape();
    const grew = (labels: object) => sum(after, "http_requests_total", labels) - sum(before, "http_requests_total", labels);
    assert.ok(grew({ method: "GET", route: ROUTE, status: "2xx" }) >= 5);
    assert.ok(grew({ method: "GET", route: ROUTE, status: "4xx" }) >= 1);
    const parts = after.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/"));
    for (const secret of [place.garage.id, place.gateway.id, place.spots[0]!.id, "no-such-garage", "scan-by-a-bot-1"]) assert.ok(!parts.includes(secret), `a label contains "${secret}"`);
  });

  it("have buckets where the targets are", async () => {
    ok(await api.get(`/garages/${place.garage.id}`));
    const buckets = (await scrape()).filter((s) => s.name === "http_request_duration_seconds_bucket" && s.labels.route === ROUTE && s.labels.method === "GET");
    const bounds = new Set(buckets.map((s) => Number(s.labels.le)));
    for (const wanted of [0.05, 0.1, 0.25, 0.5]) assert.ok(bounds.has(wanted), `no bucket ends at ${wanted} s. Then nobody can say how many requests met the target`);
    assert.ok(bounds.size <= 20, `${bounds.size} buckets for each route are expensive`);
  });

  it("tell stored, repeated and rejected readings apart", async () => {
    const before = await scrape();
    const good = reading(place.spots[0]!, true, ago(100));
    ok(await place.gateway.send([good, good, reading({ id: "nobody" }, true), reading({ id: "no-one" }, true)]));
    const after = await scrape();
    for (const [result, least] of [["stored", 1], ["duplicate", 1], ["rejected", 2]] as const) {
      const grew = sum(after, "telemetry_readings_total", { result }) - sum(before, "telemetry_readings_total", { result });
      assert.ok(grew >= least, `${result} grew by ${grew}, expected at least ${least}`);
    }
  });
});

describe("the profiler", () => {
  it("is not open to the world", async (t) => {
    for (const path of ["/debug/pprof/", "/debug/pprof/heap", "/debug/vars"]) expectStatus(await api.get(path), 404);
    const admin = process.env.ADMIN_URL?.trim().replace(/\/+$/, "");
    if (!admin) return t.skip("ADMIN_URL is not set, so only the public port was checked");
    const res = await api.get(`${admin}/debug/pprof/goroutine?debug=1`);
    expectStatus(res, 200);
    assert.match(res.text, /^goroutine profile: total \d+/);
  });
});

describe("a short load", () => {
  it("of 2,000 readings per second is no problem", async () => {
    // Twenty batches of 100 in every second, for five seconds, sent on time and not one after the other.
    const [seconds, perSecond] = [5, 20];
    const start = Date.now();
    const calls = Array.from({ length: seconds * perSecond }, async (_, n) => {
      await sleep(Math.max(0, start + n * (1000 / perSecond) - Date.now()));
      return place.gateway.send(place.spots.map((s) => reading(s, n % 2 === 0, new Date(start - 100_000 + n * 50).toISOString())));
    });
    const results = await Promise.all(calls);
    for (const res of results) assert.deepEqual(ok(res), { stored: 100, duplicates: 0, rejected: [] });
    const p95 = percentile(results.map((r) => r.ms), 95);
    const limit = Number(env("SMOKE_P95_MS", "250"));
    assert.ok(p95 < limit, `p95 is ${Math.round(p95)} ms, the limit is ${limit} ms`);
    const live = await Promise.all(Array.from({ length: 50 }, () => api.get(`/garages/${place.garage.id}`)));
    assert.ok(percentile(live.map((r) => (expectStatus(r, 200), r.ms)), 95) < limit);
  });
});
