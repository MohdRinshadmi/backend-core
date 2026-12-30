/** Milestone M6: live tracking. The tests marked M8 need a clean shutdown and metrics. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, collectPages, config, env, expectProblem, expectStatus, metricSum, readSse, requireService, scrapeMetrics, sleep, waitFor, type SseEvent } from "../../tools/acceptance-kit.ts";
import { expectFields, newMerchant, newShipment, report, scanOf, secondReplica, shipment, trackPath, tryReport, type EventType, type Merchant, type Shipment, type TrackingEvent } from "./helpers.ts";

before(() => requireService());
const streamPath = (s: Shipment, base = "") => `${base}${trackPath(s)}/stream`;
const data = (e: SseEvent) => JSON.parse(e.data) as { id: string; type: EventType; status: string; occurred_at: string; location: object | null };
const recorded = async (m: Merchant, s: Shipment) => (await collectPages<TrackingEvent>(`/v2/shipments/${s.id}/events?limit=100`, { apiKey: m.key })).map((e) => e.id);
const newParcel = async () => { const m = await newMerchant(); return { m, s: await newShipment(m) }; };

describe("a stream", () => {
  it("starts with the history and goes on live", async () => {
    const { m, s } = await newParcel();
    await report(scanOf(s, "picked_up", 60));
    let sent = 0;
    const res = await readSse(streamPath(s), { until: (e) => e.length === 3, onOpen: async () => { await sleep(300); sent = performance.now(); await report(scanOf(s, "out_for_delivery", 1)); } });
    assert.equal(res.timedOut, false, `only ${res.events.length} of 3 events arrived`);
    assert.ok(performance.now() - sent < 2000, "the event took longer than 2 s");
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /^text\/event-stream\b/);
    assert.match(res.headers.get("cache-control") ?? "", /no-cache|no-store/);
    assert.equal(res.headers.get("access-control-allow-origin"), "*");
    assert.equal(res.retryMs, 3000);
    assert.deepEqual(res.events.map((e) => [e.event, data(e).type, data(e).status]), [["tracking", "created", "created"], ["tracking", "picked_up", "in_transit"], ["tracking", "out_for_delivery", "out_for_delivery"]]);
    for (const e of res.events) {
      expectFields(data(e), "id type occurred_at location status");
      assert.equal(e.id, data(e).id);
    }
    assert.deepEqual(res.events.map((e) => e.id), await recorded(m, s));
  });

  it("shows the state of the parcel, not of a late scan", async () => {
    const { s } = await newParcel();
    await report(scanOf(s, "out_for_delivery", 10));
    await report(scanOf(s, "picked_up", 500));
    const res = await readSse(streamPath(s), { until: (e) => e.length === 3 });
    assert.deepEqual([data(res.events[2]!).type, data(res.events[2]!).status], ["picked_up", "out_for_delivery"]);
  });

  it("continues after the last event that the browser has seen", async () => {
    const { m, s } = await newParcel();
    await report(scanOf(s, "picked_up", 60), scanOf(s, "arrived_at_depot", 50));
    const first = await readSse(streamPath(s), { until: (e) => e.length === 2 });
    await report(scanOf(s, "arrived_at_depot", 40), scanOf(s, "out_for_delivery", 30)); // nobody is listening
    const all = await recorded(m, s);
    const rest = await readSse(streamPath(s), { lastEventId: first.events.at(-1)!.id!, until: (e) => e.length === 3 });
    assert.deepEqual(rest.events.map((e) => e.id), all.slice(2));
    const unknown = await readSse(streamPath(s), { lastEventId: "nonsense", until: (e) => e.length === 5 });
    assert.deepEqual(unknown.events.map((e) => e.id), all, "an unknown ID counts as no ID");
  });

  it("loses and repeats nothing when events arrive while it connects", async () => {
    const { m, s } = await newParcel();
    const total = 61;
    const reporting = (async () => { for (let i = 0; i < 30; i++) await report(scanOf(s, "arrived_at_depot", 50), scanOf(s, "arrived_at_depot", 50)); })();
    const streams = await Promise.all(Array.from({ length: 20 }, async (_, i) => { await sleep(i * 15); return readSse(streamPath(s), { until: (e) => e.length === total, timeoutMs: 30_000 }); }));
    await reporting;
    const all = await recorded(m, s);
    assert.equal(all.length, total);
    for (const res of streams) assert.deepEqual(res.events.map((e) => e.id), all);
  });

  it("sends a sign of life while nothing happens", async () => {
    const { s } = await newParcel();
    const interval = Number(env("SSE_HEARTBEAT_SECONDS", "1")) * 1000;
    const res = await readSse(streamPath(s), { timeoutMs: interval * 3.5 });
    assert.equal(res.timedOut, true, "the server closed the stream of a parcel that is still on its way");
    assert.ok(res.comments >= 2 && res.comments <= 5, `${res.comments} comments in ${(interval * 3.5) / 1000} s`);
    assert.equal(res.events.length, 1);
  });

  it("ends with the delivery, and tells the browser to stop", async () => {
    const { s } = await newParcel();
    const res = await readSse(streamPath(s), { onOpen: () => report(scanOf(s, "delivered", 1)).then(() => undefined) });
    assert.equal(res.timedOut, false, "the server did not close the stream");
    assert.deepEqual(res.events.map((e) => data(e).type), ["created", "delivered"]);
    const again = await readSse(streamPath(s), { lastEventId: res.events.at(-1)!.id! });
    assert.equal(again.status, 204);
    const visitor = await readSse(streamPath(s)); // somebody who opens the page later
    assert.deepEqual([visitor.timedOut, visitor.events.length], [false, 2]);
  });

  it("needs a valid token", async () => {
    expectProblem(await api.get(`/track/${"a".repeat(22)}/stream`), 404, "not_found");
  });

  it("gets events that another replica has recorded", async (t) => {
    if (!secondReplica) return t.skip("BASE_URL_2 is not set");
    const { s } = await newParcel();
    const streams = ["", secondReplica].map((base) => readSse(streamPath(s, base), { until: (e) => e.length === 3 }));
    await sleep(500);
    expectStatus(await tryReport([scanOf(s, "picked_up", 2)]), 200);
    expectStatus(await tryReport([scanOf(s, "out_for_delivery", 1)], secondReplica), 200);
    for (const res of await Promise.all(streams)) assert.deepEqual(res.events.map((e) => data(e).type), ["created", "picked_up", "out_for_delivery"]);
  });
});

describe("many streams", () => {
  it("M8: are counted, also when a browser goes away", async () => {
    const { s } = await newParcel();
    const open = async () => metricSum(await scrapeMetrics(), "sse_connections");
    await readSse(streamPath(s), { timeoutMs: 1500, onOpen: async () => assert.ok(await open() >= 1) });
    const streams = Array.from({ length: 50 }, () => readSse(streamPath(s), { timeoutMs: 3000 }));
    await waitFor(async () => await open() >= 50, { timeoutMs: 2500, what: "50 open streams in sse_connections" });
    await Promise.all(streams);
    await waitFor(async () => await open() < 50, { what: "the streams to be cleaned up after the clients left" });
  });

  it("M8: 2,000 leave the event loop responsive", async (t) => {
    if (process.env.SSE_LOAD !== "true") return t.skip("SSE_LOAD is not true");
    const { s } = await newParcel();
    const abortAfter = 40_000;
    let opened = 0;
    const streams: Promise<{ events: SseEvent[] }>[] = [];
    for (let i = 0; i < 2000; i++) {
      streams.push(readSse(streamPath(s), { until: (e) => e.length === 21, onOpen: () => { opened++; }, timeoutMs: abortAfter }));
      if (i % 100 === 99) await sleep(100);
    }
    await waitFor(() => opened === 2000, { timeoutMs: 20_000, what: "2,000 open streams" });
    await scrapeMetrics(); // prom-client starts a new measurement after each scrape
    for (let i = 0; i < 20; i++) { await report(scanOf(s, "arrived_at_depot", 50)); await sleep(200); }
    const lag = metricSum(await scrapeMetrics(), "nodejs_eventloop_lag_p99_seconds");
    t.diagnostic(`event-loop lag p99: ${(lag * 1000).toFixed(1)} ms`);
    const incomplete = (await Promise.all(streams)).filter((r) => r.events.length !== 21).length;
    assert.equal(incomplete, 0, `${incomplete} streams missed an event`);
    assert.ok(lag < 0.05, `event-loop lag p99 was ${(lag * 1000).toFixed(1)} ms`);
  });
});

describe("a deployment", () => {
  it("M8: ends streams properly, and the browser misses nothing", async (t) => {
    const cmd = process.env.API_RESTART_CMD;
    if (!cmd) return t.skip("API_RESTART_CMD is not set");
    const { m, s } = await newParcel();
    await report(scanOf(s, "picked_up", 60));
    const first = await readSse(streamPath(s), { timeoutMs: 60_000, onOpen: async () => { void promisify(exec)(cmd, { timeout: 60_000 }).catch(() => undefined); } });
    assert.equal(first.timedOut, false, "the stream stayed open during the restart");
    assert.equal(first.events.length, 2);
    await waitFor(async () => (await api.get(`${config.baseUrl}/readyz`)).status === 200, { timeoutMs: 60_000, intervalMs: 500, what: "the service to come back" });
    await report(scanOf(s, "out_for_delivery", 1));
    const rest = await readSse(streamPath(s), { lastEventId: first.events.at(-1)!.id!, until: (e) => e.length === 1 });
    assert.deepEqual([...first.events, ...rest.events].map((e) => e.id), await recorded(m, s));
    assert.equal((await shipment(m, s.id)).status, "out_for_delivery");
  });
});
