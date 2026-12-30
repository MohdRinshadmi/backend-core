/** Milestone M2: many small batches, few transactions, and a clear "not now" when it is too much. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectInvalid, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, sleep, statusCounts, uniq, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { ago, newPlace, ok, reading, type BatchResult, type Place } from "./helpers.ts";

let place: Place;
before(async () => { await requireService(); place = await newPlace(50); });
/** A batch in which every spot reports `perSpot` times, in steps of one millisecond, all before `end`. */
const batch = (perSpot: number, end: number) => place.spots.flatMap((s) => Array.from({ length: perSpot }, (_, i) => reading(s, i % 2 === 0, new Date(end - i).toISOString())));

describe("a batch", () => {
  it("is saved when the answer comes, and can be sent again", async () => {
    const readings = batch(4, Date.now() - 60_000);
    assert.deepEqual(ok(await place.gateway.send(readings)), { stored: 200, duplicates: 0, rejected: [] });
    assert.deepEqual(ok(await place.gateway.send(readings)), { stored: 0, duplicates: 200, rejected: [] });
    const half = [...readings.slice(0, 100), ...batch(2, Date.now() - 120_000)];
    assert.deepEqual(ok(await place.gateway.send(half)), { stored: 100, duplicates: 100, rejected: [] });
  });

  it("counts a reading once if it is in the batch twice", async () => {
    const r = reading(place.spots[0]!, true, ago(300));
    assert.deepEqual(ok(await place.gateway.send([r, { ...r }, { ...r, occupied: false }])), { stored: 1, duplicates: 2, rejected: [] });
  });

  it("saves a reading once, also if ten equal batches arrive together", async () => {
    const readings = batch(2, Date.now() - 180_000);
    const results = await burst(10, () => place.gateway.send(readings));
    const bodies = results.map((r) => { assert.equal(r.status, "fulfilled"); return (r as PromiseFulfilledResult<ApiResponse<BatchResult>>).value; });
    const saved = bodies.filter((b) => b.status === 200);
    assert.ok(saved.length > 0 && bodies.every((b) => [200, 429].includes(b.status)), JSON.stringify(statusCounts(results)));
    assert.equal(saved.reduce((n, b) => n + b.body.stored, 0), 100);
    assert.equal(saved.reduce((n, b) => n + b.body.duplicates, 0), 100 * (saved.length - 1));
  });

  it("does not suffer from one broken sensor", async () => {
    const other = await newPlace(1);
    const [good, bad] = [place.spots[1]!, place.spots[2]!];
    const res = ok(await place.gateway.send([
      reading(good, true, ago(400)), { ...reading(good, true), spot_id: uniq("spot") }, reading(other.spots[0]!, true), reading(bad, true, ago(9 * 86_400)), reading(bad, true, ago(-3600)), reading(good, false, ago(390)),
    ]));
    assert.deepEqual({ ...res, rejected: [...res.rejected].sort((a, b) => a.index - b.index).map(({ index, code }) => ({ index, code })) }, {
      stored: 2, duplicates: 0,
      rejected: [{ index: 1, code: "unknown_spot" }, { index: 2, code: "unknown_spot" }, { index: 3, code: "too_old" }, { index: 4, code: "in_the_future" }],
    });
  });

  it("is refused as a whole if its shape is wrong, and nothing of it is saved", async () => {
    const good = reading(place.spots[3]!, true, ago(500));
    expectInvalid(
      await place.gateway.send([good, { spot_id: "", occupied: "yes", recorded_at: "2026-02-30T10:00:00Z" }, { spot_id: good.spot_id, recorded_at: "2026-12-01T10:00:00" }, { ...good, battery: 3 }]),
      "readings[1].spot_id", "readings[1].occupied", "readings[1].recorded_at", "readings[2].occupied", "readings[2].recorded_at", "readings[3].battery",
    );
    expectInvalid(await place.gateway.send([]), "readings");
    expectInvalid(await place.gateway.send(Array.from({ length: 1001 }, (_, i) => ({ ...good, recorded_at: ago(1000 + i) }))), "readings");
    assert.deepEqual(ok(await place.gateway.send([good])), { stored: 1, duplicates: 0, rejected: [] });
  });

  it("accepts an empty spot as an answer", async () => {
    // "false" and "missing" are the same for many Go validators.
    assert.equal(ok(await place.gateway.send([reading(place.spots[4]!, false, ago(600))])).stored, 1);
  });
});

describe("the queue", () => {
  it("puts the batches of many gateways into few transactions", async () => {
    const before = await scrapeMetrics();
    let batches = 0;
    // Eight gateways, each with one small batch at a time.
    await Promise.all(Array.from({ length: 8 }, async (_, g) => {
      for (let i = 0; i < 25; i++) {
        const readings = [reading(place.spots[g]!, true, new Date(Date.now() - 700_000 - i).toISOString())];
        for (;;) {
          const res = await place.gateway.send(readings);
          if (res.status === 200) break;
          expectProblem(res, 429, "queue_full");
          await sleep(200);
        }
        batches++;
      }
    }));
    const after = await scrapeMetrics();
    const grew = (name: string, labels = {}) => metricSum(after, name, labels) - metricSum(before, name, labels);
    assert.equal(batches, 200);
    assert.ok(grew("telemetry_readings_total", { result: "stored" }) >= 200);
    const flushes = grew("telemetry_flush_rows_count");
    assert.ok(flushes > 0 && flushes <= 120, `200 batches needed ${flushes} transactions. Collect what arrives within INGEST_FLUSH_MS`);
  });

  it("says 429 when it is full, and what it says is true", async () => {
    const end = Date.now() - 800_000;
    const all = Array.from({ length: 100 }, (_, i) => batch(20, end - i * 1000)); // 100,000 readings
    const results = await burst(all.length, (i) => place.gateway.send(all[i]!, 60_000));
    const counts = statusCounts(results);
    assert.equal((counts["200"] ?? 0) + (counts["429"] ?? 0), 100, `only 200 and 429 are fine: ${JSON.stringify(counts)}`);
    assert.ok((counts["200"] ?? 0) >= 5, `almost nothing was accepted: ${JSON.stringify(counts)}`);
    assert.ok((counts["429"] ?? 0) >= 5, `the queue took everything. Is it bounded by INGEST_QUEUE_BATCHES? ${JSON.stringify(counts)}`);
    const status = results.map((r) => (r as PromiseFulfilledResult<ApiResponse>).value);
    expectProblem(status.find((r) => r.status === 429)!, 429, "queue_full");

    // Accepted means saved, and refused means that nothing was saved.
    const [yes, no] = [status.findIndex((r) => r.status === 200), status.findIndex((r) => r.status === 429)];
    assert.equal(ok(await place.gateway.send(all[yes]!, 30_000)).duplicates, 1000);
    assert.equal(ok(await place.gateway.send(all[no]!, 30_000)).stored, 1000);
  });

  it("is empty again afterwards, and other requests never waited for it", async () => {
    const end = Date.now() - 1_800_000;
    const load = burst(40, (i) => place.gateway.send(batch(20, end - i * 1000), 60_000));
    const times: number[] = [];
    for (let i = 0; i < 10; i++) { const res = await api.get(`/garages/${place.garage.id}`); expectStatus(res, 200); times.push(res.ms); }
    await load;
    assert.ok(Math.max(...times) < 2000, `reading a garage took ${Math.round(Math.max(...times))} ms during the load`);
    const samples = await scrapeMetrics();
    assert.ok(metricSum(samples, "telemetry_queue_capacity") > 0);
    assert.ok(metricSum(samples, "telemetry_queue_depth") <= metricSum(samples, "telemetry_queue_capacity"));
  });
});
