/** Milestone M4: live numbers that are right, although readings are late, repeated or missing. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, collectPages, expectInvalid, expectProblem, expectStatus, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { ago, newDriver, newPlace, numbers, occupancy, ok, reading, SILENT, spotsOf, type GarageNearby, type Occupancy, type Place, type Spot, type SpotStatus } from "./helpers.ts";

before(() => requireService());
const wait = (garageId: string, version: string, seconds: number) => api.get<Occupancy>(`/garages/${garageId}/occupancy?after=${encodeURIComponent(version)}&wait_seconds=${seconds}`, { timeoutMs: (seconds + 5) * 1000 });
/** Waits until the numbers are these. The contract allows 2 seconds. */
const becomes = (p: Place, wanted: Partial<Record<SpotStatus, number>>, base = "") =>
  waitFor(async () => {
    const o = ok(await api.get<Occupancy>(`${base}/garages/${p.garage.id}/occupancy`));
    assert.deepEqual(numbers(o), { free: 0, occupied: 0, reserved: 0, unknown: 0, ...wanted });
    return o;
  }, { timeoutMs: 2_500, intervalMs: 50, what: `the numbers ${JSON.stringify(wanted)}` });
const statuses = async (p: Place) => (await spotsOf(p.garage.id)).map((s) => s.status);

describe("the numbers", () => {
  it("follow the readings, and are the same everywhere", async () => {
    const p = await newPlace(5, "silent");
    await becomes(p, { unknown: 5 });
    await p.gateway.store([reading(p.spots[0]!, true), reading(p.spots[1]!, true), reading(p.spots[2]!, false)]);
    const o = await becomes(p, { free: 1, occupied: 2, unknown: 2 });
    assert.equal(o.total, 5);
    assert.ok(Math.abs(Date.parse(o.as_of) - Date.now()) < 5_000);
    assert.deepEqual(await statuses(p), ["occupied", "occupied", "free", "unknown", "unknown"]);
    const one = await api.get(`/garages/${p.garage.id}`);
    assert.deepEqual(numbers(ok(one).occupancy), numbers(o));
    assert.match(one.headers.get("cache-control") ?? "", /no-store/);
    const near = await collectPages<GarageNearby>(`/garages?latitude=${p.garage.latitude}&longitude=${p.garage.longitude}&radius_m=1&min_free=1`);
    assert.deepEqual(near.filter((g) => g.id === p.garage.id).map((g) => numbers(g.occupancy)), [numbers(o)]);
    const taken = await collectPages<Spot>(`/garages/${p.garage.id}/spots?status=occupied&limit=1`);
    assert.deepEqual(taken.map((s) => s.id), [p.spots[0]!.id, p.spots[1]!.id]);
    expectInvalid(await api.get(`/garages/${p.garage.id}/spots?status=broken`), "status");
    expectProblem(await api.get(`/garages/${uniq("garage")}/occupancy`), 404, "not_found");
  });

  it("believe the clock of the sensor, and not the order of arrival", async () => {
    const p = await newPlace(2, "silent");
    const [a, b] = p.spots as [Spot, Spot];
    await p.gateway.store([reading(a, false, ago(5)), reading(a, true, ago(3)), reading(a, false, ago(4)), reading(b, true, ago(3))]);
    await becomes(p, { occupied: 2 });
    await p.gateway.store([reading(a, false, ago(6)), reading(b, false, ago(7))]); // late, so this is only history
    await sleep(1_000);
    assert.deepEqual(numbers(await occupancy(p.garage.id)), { free: 0, occupied: 2, reserved: 0, unknown: 0 });
    await p.gateway.store([reading(b, false, ago(1))]);
    await becomes(p, { free: 1, occupied: 1 });
  });

  it("end up right after 40 batches that arrive together, each in another order", async () => {
    const p = await newPlace(10, "silent");
    const start = Date.now() - 5_000;
    // The newest reading of spot i is in batch 39 and says "occupied" for even numbers.
    const batches = Array.from({ length: 40 }, (_, n) => p.spots
      .map((s, i) => reading(s, n === 39 ? i % 2 === 0 : (n + i) % 3 === 0, new Date(start + n * 10).toISOString()))
      .sort(() => Math.random() - 0.5));
    const results = await burst(40, async (n) => {
      for (;;) {
        const res = await p.gateway.send(batches[n]!);
        if (res.status !== 429) return res;
        await sleep(100);
      }
    });
    for (const r of results) { assert.equal(r.status, "fulfilled"); expectStatus((r as PromiseFulfilledResult<Awaited<ReturnType<typeof p.gateway.send>>>).value, 200); }
    await becomes(p, { free: 5, occupied: 5 });
    assert.deepEqual(await statuses(p), p.spots.map((_, i) => (i % 2 === 0 ? "occupied" : "free")));
  });

  it("do not count a spot whose sensor is silent", async () => {
    const p = await newPlace(3, "silent");
    await p.gateway.store([reading(p.spots[0]!, false), reading(p.spots[1]!, true), reading(p.spots[2]!, false, ago(SILENT + 5))]);
    const first = await becomes(p, { free: 1, occupied: 1, unknown: 1 });
    // Nothing arrives, and still something changes.
    await sleep(Math.max(0, (SILENT - 2) * 1000));
    const res = await wait(p.garage.id, first.version, 8);
    assert.notEqual(ok(res).version, first.version, "a sensor became silent, and nobody who waits was told");
    await becomes(p, { unknown: 3 });
    await p.gateway.store([reading(p.spots[1]!, true)]);
    await becomes(p, { occupied: 1, unknown: 2 });
  });
});

describe("waiting for a change", () => {
  it("ends as soon as a number changes", async () => {
    const p = await newPlace(2);
    const { version } = await becomes(p, { free: 2 });
    const waiting = Promise.all(Array.from({ length: 10 }, () => wait(p.garage.id, version, 10)));
    await sleep(1_000);
    await p.gateway.store([reading(p.spots[0]!, true)]);
    for (const res of await waiting) {
      assert.deepEqual(numbers(ok(res)), { free: 1, occupied: 1, reserved: 0, unknown: 0 });
      assert.ok(res.ms > 800 && res.ms < 3_500, `the answer came after ${Math.round(res.ms)} ms, expected 1 to 3 s`);
    }
  });

  it("does not wait if the change was before the question", async () => {
    const p = await newPlace(1);
    const { version } = await becomes(p, { free: 1 });
    await p.gateway.store([reading(p.spots[0]!, true)]);
    await becomes(p, { occupied: 1 });
    const res = await wait(p.garage.id, version, 10);
    assert.equal(ok(res).occupied, 1);
    assert.ok(res.ms < 1_000, `it waited for ${Math.round(res.ms)} ms`);
  });

  it("ends with the same version if nothing happens, also when the sensors repeat themselves", async () => {
    const p = await newPlace(1);
    const { version } = await becomes(p, { free: 1 });
    const waiting = wait(p.garage.id, version, 2);
    await sleep(300);
    await p.gateway.store([reading(p.spots[0]!, false)]); // a sign of life, and no change
    const res = await waiting;
    assert.equal(ok(res).version, version);
    assert.ok(res.ms >= 1_900 && res.ms < 4_000, `expected 2 s, got ${Math.round(res.ms)} ms`);
    expectInvalid(await api.get(`/garages/${p.garage.id}/occupancy?after=x&wait_seconds=26`), "wait_seconds");
  });
});

describe("two instances", () => {
  it("agree within two seconds", async (t) => {
    const second = process.env.SECOND_URL?.trim().replace(/\/+$/, "");
    if (!second) return t.skip("SECOND_URL is not set");
    const p = await newPlace(3);
    const here = await becomes(p, { free: 3 });
    const there = await becomes(p, { free: 3 }, second);
    assert.equal(there.version, here.version, "a board may ask another instance the next time");
    const waiting = api.get<Occupancy>(`${second}/garages/${p.garage.id}/occupancy?after=${encodeURIComponent(there.version)}&wait_seconds=10`, { timeoutMs: 15_000 });
    await sleep(300);
    await p.gateway.store([reading(p.spots[0]!, true)]);
    const res = await waiting;
    assert.equal(ok(res).occupied, 1);
    assert.ok(res.ms < 2_800, `the other instance needed ${Math.round(res.ms)} ms`);
    const d = await newDriver();
    expectStatus(await d.reserve(p.garage.id), 201);
    await becomes(p, { free: 1, occupied: 1, reserved: 1 }, second);
  });
});
