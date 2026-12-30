/** Milestone M6: when nobody waits for an answer any more, nobody works on it any more. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import { ago, command, leaveAfter, newPlace, occupancy, ok, operator, OPERATOR_KEY, reading, REQUEST_TIMEOUT_MS, runCommand, type Place } from "./helpers.ts";

let place: Place;
before(async () => { await requireService(); place = await newPlace(20); });
const gauge = async (name: string, labels = {}) => metricSum(await scrapeMetrics(), name, labels);
const aborted = async (): Promise<number> => (await scrapeMetrics()).filter((s) => s.name === "http_requests_aborted_total").reduce((n, s) => n + s.value, 0);

describe("a client that leaves", () => {
  it("does not stay behind as a goroutine that waits", async () => {
    const { version } = await occupancy(place.garage.id);
    const path = `/garages/${place.garage.id}/occupancy?after=${encodeURIComponent(version)}&wait_seconds=25`;
    const [idle, before] = [await gauge("occupancy_waiters"), await aborted()];
    const waiting = Promise.all(Array.from({ length: 100 }, () => leaveAfter(3_000, "GET", path)));
    await waitFor(async () => (await gauge("occupancy_waiters")) >= idle + 90, { timeoutMs: 2_500, what: "100 requests that wait" });

    // Waiting is not work: it needs no connection to the database, and disturbs nobody.
    assert.ok((await gauge("db_pool_connections", { state: "in_use" })) < (await gauge("db_pool_connections", { state: "max" })), "each waiting request holds a connection");
    const res = await api.get(`/garages/${place.garage.id}/spots`);
    expectStatus(res, 200);
    assert.ok(res.ms < 1_000, `a normal request took ${Math.round(res.ms)} ms while others wait`);

    // The sensors must stay silent in this test. If a number changes, the requests end by themselves.
    assert.ok((await waiting).filter(Boolean).length >= 90, "the requests ended too early");
    await waitFor(async () => (await gauge("occupancy_waiters")) <= idle + 5, { timeoutMs: 2_000, what: "the waiting goroutines to end" });
    assert.ok((await aborted()) >= before + 90, "http_requests_aborted_total must count them");
  });

  it("does not take the readings of others with it", async () => {
    // Batches of several gateways share a transaction. If it belongs to the request of one of them, all fail together.
    const at = Date.now() - 60_000;
    const batches = Array.from({ length: 24 }, (_, n) => place.spots.map((s, i) => reading(s, false, new Date(at - n * 100 - i).toISOString())));
    const headers = { "x-api-key": place.gateway.key };
    const stayed = await Promise.all(batches.map(async (readings, n) => {
      if (n % 2 === 0) { await leaveAfter(1 + (n % 12), "POST", "/telemetry/batches", headers, { readings }); return null; }
      return place.gateway.send(readings);
    }));
    for (const res of stayed) if (res && res.status !== 429) assert.deepEqual(ok(res), { stored: 20, duplicates: 0, rejected: [] });
    // Nobody knows what happened to the others, and nobody has to: they are sent again.
    for (const readings of batches) {
      const res = ok(await waitFor(async () => { const r = await place.gateway.send(readings); return r.status !== 429 && r; }, { what: "room in the queue" }));
      assert.equal(res.stored + res.duplicates, 20);
      assert.ok([0, 20].includes(res.stored), "half of a batch was saved");
    }
  });
});

describe("a slow database", () => {
  it("answers in time, works for nobody who left, and does not stop the live numbers", async (t) => {
    const cmd = command("DB_LOCK_CMD");
    if (!cmd) return t.skip("DB_LOCK_CMD is not set");
    const path = `/spots/${place.spots[0]!.id}/readings?from=${ago(3600)}`;
    expectStatus(await operator.get(path), 200);
    let locked = true;
    const lock = runCommand(cmd).finally(() => { locked = false; });
    lock.catch(() => {}); // the end of the test looks at it
    // Locked as soon as a small query cannot answer.
    await waitFor(() => leaveAfter(400, "GET", path, { "x-api-key": OPERATOR_KEY }), { timeoutMs: 5_000, what: "DB_LOCK_CMD to lock the readings" });
    await waitFor(async () => (await gauge("db_pool_connections", { state: "in_use" })) <= 1, { timeoutMs: 1_500, what: "the connection of a client that left" });

    const left = await Promise.all(Array.from({ length: 10 }, () => leaveAfter(500, "GET", path, { "x-api-key": OPERATOR_KEY })));
    assert.ok(left.every(Boolean));
    await waitFor(async () => (await gauge("db_pool_connections", { state: "in_use" })) <= 1, { timeoutMs: 1_500, what: "ten connections to come back to the pool" });

    // Somebody who stays gets an honest answer in time.
    const [slow, live] = await Promise.all([operator.get(path), sleep(200).then(() => api.get(`/garages/${place.garage.id}`))]);
    assert.ok(locked, "the lock ended too early. Hold it for at least 10 seconds");
    expectProblem(slow, 503, "query_timeout");
    assert.ok(slow.ms < REQUEST_TIMEOUT_MS + 1_000, `the answer came after ${Math.round(slow.ms)} ms`);
    expectStatus(live, 200);
    assert.ok(live.ms < 300, "the live numbers come from memory, so a slow table does not matter");
    await lock;
    expectStatus(await waitFor(async () => { const r = await operator.get(path); return r.status === 200 && r; }, { what: "the history to work again" }), 200);
  });
});
