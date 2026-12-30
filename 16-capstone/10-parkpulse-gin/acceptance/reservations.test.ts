/** Milestone M5: one spot for one driver, for exactly as long as promised. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { burst, expectInvalid, expectProblem, expectStatus, requireService, sleep, statusCounts, uniq, waitFor, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { ago, crowd, expectFields, HOLD, newDriver, newPlace, numbers, occupancy, ok, reading, RESERVATION_FIELDS, spotsOf, type Driver, type Place, type Reservation } from "./helpers.ts";

let drivers: Driver[];
before(async () => { await requireService(); drivers = await crowd(50); });
const made = (results: PromiseSettledResult<ApiResponse<Reservation>>[]) => results.flatMap((r) => (r.status === "fulfilled" && r.value.status === 201 ? [r.value.body] : []));
/** Gives back what these drivers hold, because the next test needs them again. */
const release = (list: Driver[]) => Promise.all(list.map(async (d) => { for (const r of await d.all<Reservation>("/me/reservations?limit=100")) if (r.status === "held") expectStatus(await d.delete(`/reservations/${r.id}`), 204); }));
const untilOver = (r: Reservation, extra = 0) => sleep(Math.max(0, Date.parse(r.expires_at) - Date.now() + extra));
const statusOf = async (p: Place, spotId: string) => (await spotsOf(p.garage.id)).find((s) => s.id === spotId)!.status;

describe("a reservation", () => {
  it("holds a free spot for some minutes", async () => {
    const [p, d] = [await newPlace(2), await newDriver()];
    const r = ok(await d.reserve(p.garage.id), 201);
    expectFields(r, RESERVATION_FIELDS);
    expectFields(r.spot, "id level label");
    assert.deepEqual([r.status, r.garage_id, r.ended_at], ["held", p.garage.id, null]);
    assert.equal(Date.parse(r.expires_at) - Date.parse(r.created_at), HOLD * 1000);
    assert.deepEqual(await d.reservation(r.id), r);
    await waitFor(async () => (await statusOf(p, r.spot.id)) === "reserved" && (await occupancy(p.garage.id)).reserved === 1, { timeoutMs: 2_500, what: "the spot to be shown as reserved" });
    expectProblem(await (await newDriver()).get(`/reservations/${r.id}`), 404, "not_found");
    expectProblem(await d.reserve(uniq("garage")), 404, "not_found");
    expectInvalid(await d.send("POST", "/reservations", { json: { spot_id: r.spot.id } }), "garage_id", "spot_id");
  });

  it("is listed for its driver only, newest first", async () => {
    const [p, d] = [await newPlace(1), await newDriver()];
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = ok(await d.reserve(p.garage.id), 201);
      ids.push(r.id);
      expectStatus(await d.delete(`/reservations/${r.id}`), 204);
    }
    const list = await d.all<Reservation>("/me/reservations?limit=2");
    assert.deepEqual(list.map((r) => [r.id, r.status]), ids.reverse().map((id) => [id, "cancelled"]));
  });
});

describe("in a race", () => {
  it("50 drivers get 3 spots, and nobody shares one", async () => {
    const p = await newPlace(3);
    const results = await burst(50, (i) => drivers[i]!.reserve(p.garage.id));
    assert.deepEqual(statusCounts(results), { "201": 3, "409": 47 });
    assert.equal(new Set(made(results).map((r) => r.spot.id)).size, 3);
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "garage_full");
    await waitFor(async () => (await occupancy(p.garage.id)).reserved === 3, { timeoutMs: 2_500, what: "three reserved spots" });
    await release(drivers);
  });

  it("a driver holds one spot, also with ten hands and in two garages", async () => {
    const [p, q, d] = [await newPlace(10), await newPlace(10), await newDriver()];
    const results = await burst(10, (i) => d.reserve((i % 2 ? p : q).garage.id));
    assert.deepEqual(statusCounts(results), { "201": 1, "409": 9 });
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "already_reserved");
    assert.equal((await d.all("/me/reservations")).length, 1);
  });

  it("20 equal requests with one key make one reservation", async () => {
    const [p, d, key] = [await newPlace(5), await newDriver(), uniq("key")];
    const results = await burst(20, () => d.reserve(p.garage.id, key));
    const counts = statusCounts(results);
    assert.equal((counts["201"] ?? 0) + (counts["409"] ?? 0), 20, JSON.stringify(counts));
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "idempotency_request_in_progress");
    const again = await d.reserve(p.garage.id, key);
    assert.equal(ok(again, 201).id, made(results)[0]?.id);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    expectProblem(await d.reserve((await newPlace(1)).garage.id, key), 422, "idempotency_key_reused");
    const [one, two] = [ok(again, 201).id, ok(await drivers[0]!.reserve(p.garage.id, key), 201).id];
    assert.notEqual(one, two, "a stranger got the stored answer of somebody else");
    expectStatus(await drivers[0]!.delete(`/reservations/${two}`), 204);
  });

  it("nobody hears \"full\" only because the sensors are talking", async () => {
    const p = await newPlace(20);
    let busy = true;
    const sensors = Array.from({ length: 4 }, async () => {
      while (busy) { const res = await p.gateway.send(p.spots.map((s) => reading(s, false))); assert.ok([200, 429].includes(res.status), `got ${res.status}`); }
    });
    try {
      const results = await burst(20, (i) => drivers[i]!.reserve(p.garage.id));
      assert.deepEqual(statusCounts(results), { "201": 20 }, "20 free spots for 20 drivers. Did you skip rows that another transaction had locked?");
      assert.equal(new Set(made(results).map((r) => r.spot.id)).size, 20);
    } finally { busy = false; await Promise.all(sensors); }
    await release(drivers.slice(0, 20));
  });
});

describe("the end", () => {
  it("comes at the promised second, and not when a job runs", async () => {
    const [p, first, second] = [await newPlace(1), await newDriver(), await newDriver()];
    const r = ok(await first.reserve(p.garage.id), 201);
    await untilOver(r, -1_500);
    expectProblem(await second.reserve(p.garage.id), 409, "garage_full");
    await p.gateway.store([reading(p.spots[0]!, false)]); // the sensor is still alive, and the spot is still empty
    await untilOver(r, 150);
    const next = await second.reserve(p.garage.id);
    assert.equal(ok(next, 201).spot.id, r.spot.id, "the time was up 150 ms ago");
    const old = await first.reservation(r.id);
    assert.deepEqual([old.status, old.ended_at], ["expired", r.expires_at]);
    expectProblem(await first.delete(`/reservations/${r.id}`), 409, "reservation_over");
    expectStatus(await second.get(`/reservations/${next.body.id}`), 200);
  });

  it("gives the spot back to everybody who looks at the numbers", async () => {
    const [p, d] = [await newPlace(1), await newDriver()];
    const r = ok(await d.reserve(p.garage.id), 201);
    await waitFor(async () => (await occupancy(p.garage.id)).reserved === 1, { timeoutMs: 2_500, what: "the reserved spot" });
    await untilOver(r);
    await waitFor(async () => (await occupancy(p.garage.id)).free === 1, { timeoutMs: 2_500, what: "the spot to be free again" });
    expectStatus(await d.reserve(p.garage.id), 201);
  });

  it("comes with a car on the spot", async () => {
    const [p, d] = [await newPlace(2), await newDriver()];
    const r = ok(await d.reserve(p.garage.id), 201);
    const other = p.spots.find((s) => s.id !== r.spot.id)!;
    await p.gateway.store([reading(other, true), reading(r.spot, false)]);
    assert.equal((await d.reservation(r.id)).status, "held", "somebody parked on another spot");
    const at = ago(0);
    await p.gateway.store([reading(r.spot, true, at)]);
    const arrived = await d.reservation(r.id);
    assert.equal(arrived.status, "arrived", "the answer to the gateway came, so the reservation must know it");
    assert.ok(arrived.ended_at);
    assert.equal(await statusOf(p, r.spot.id), "occupied");
    expectProblem(await d.delete(`/reservations/${r.id}`), 409, "reservation_over");
    await untilOver(r, 300);
    assert.equal((await d.reservation(r.id)).status, "arrived", "the end of the time changes nothing for a car that is there");
    expectStatus(await d.reserve((await newPlace(1)).garage.id), 201); // and the driver may reserve again
  });

  it("does not come with a car that was there before", async () => {
    const [p, d] = [await newPlace(1, "silent"), await newDriver()];
    await p.gateway.store([reading(p.spots[0]!, false, ago(5))]);
    const r = ok(await d.reserve(p.garage.id), 201);
    await p.gateway.store([reading(p.spots[0]!, true, ago(3))]); // late news about somebody else
    assert.equal((await d.reservation(r.id)).status, "held");
    assert.equal(await statusOf(p, r.spot.id), "occupied");
  });

  it("comes when the driver changes the plan, once", async () => {
    const [p, d] = [await newPlace(1), await newDriver()];
    const r = ok(await d.reserve(p.garage.id), 201);
    expectProblem(await (await newDriver()).delete(`/reservations/${r.id}`), 404, "not_found");
    assert.deepEqual(statusCounts(await burst(10, () => d.delete(`/reservations/${r.id}`))), { "204": 10 });
    const next = await newDriver();
    expectStatus(await next.reserve(p.garage.id), 201);
    expectStatus(await d.delete(`/reservations/${r.id}`), 204); // a late repetition must not touch the new one
    await waitFor(async () => (await occupancy(p.garage.id)).reserved === 1, { timeoutMs: 2_500, what: "the reservation of the next driver" });
  });
});

describe("the choice of the spot", () => {
  it("never falls on a spot that is taken or silent", async () => {
    const p = await newPlace(4, "silent");
    await p.gateway.store([reading(p.spots[0]!, true), reading(p.spots[1]!, false), reading(p.spots[2]!, false, ago(3600))]);
    const [a, b] = [await newDriver(), await newDriver()];
    assert.equal(ok(await a.reserve(p.garage.id), 201).spot.id, p.spots[1]!.id);
    expectProblem(await b.reserve(p.garage.id), 409, "garage_full");
    await waitFor(async () => { const n = numbers(await occupancy(p.garage.id)); return n.reserved === 1 && n.occupied === 1 && n.unknown === 2; }, { timeoutMs: 2_500, what: "1 reserved, 1 occupied, 2 unknown" });
  });
});
