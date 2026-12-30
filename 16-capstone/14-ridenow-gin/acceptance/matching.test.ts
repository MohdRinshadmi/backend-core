/** Milestone M4: the right car, quickly, and one driver at a time. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { env, expectInvalid, expectProblem, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { answer, Car, command, expectFields, from, hangUp, invariants, metres, newCars, newCity, OFFER_FIELDS, OFFER_MS, ok, RIDE_FIELDS, Rider, ringOf, runCommand, SEARCH_MS, sleep, type Nearby, type Offer } from "./helpers.ts";

before(() => requireService());
after(hangUp);

describe("the cars around me", () => {
  it("are the closest ones, in the right order, and nobody can be recognised", async () => {
    const [city, rider] = [newCity(), new Rider()];
    const places = Array.from({ length: 30 }, () => from(city, Math.random() * 7_000 - 3_500, Math.random() * 7_000 - 3_500));
    const cars = await newCars(places);
    const right = places.map((p) => metres(city, p)).filter((d) => d <= 3_000).sort((a, b) => a - b).slice(0, 20);
    const seen = await rider.nearby(city);
    assert.equal(seen.data.length, right.length);
    seen.data.forEach((d, i) => assert.ok(Math.abs(d.distance_m - right[i]!) <= 101, `number ${i + 1} is ${d.distance_m} m away, and should be ${Math.round(right[i]!)} m`));
    for (const d of seen.data) {
      expectFields(d, "position distance_m vehicle_class");
      assert.equal(d.distance_m % 100, 0);
      const real = Math.min(...places.map((p) => metres(p, d.position)));
      assert.ok(real < 160, "the position should be nearly right");
    }
    assert.ok(seen.data.some((d) => Math.min(...places.map((p) => metres(p, d.position))) > 5), "an exact position tells where a driver lives");
    for (const c of cars) assert.ok(!JSON.stringify(seen).includes(c.id));
    for (const c of cars) c.hangUp();
  });

  it("can be chosen by size", async () => {
    const [city, rider] = [newCity(), new Rider()];
    await new Car().start(from(city, 100, 0));
    await new Car({ plate: uniq("L").slice(0, 15), model: "Van", class: "large" }).start(from(city, 900, 0));
    assert.deepEqual((await rider.nearby(city)).data.map((d) => d.vehicle_class), ["standard", "large"]);
    assert.deepEqual((await rider.nearby(city, "&vehicle_class=large")).data.map((d) => d.vehicle_class), ["large"]);
    assert.equal((await rider.nearby(city, "&radius_m=500")).data.length, 1);
  });
});

describe("a search", () => {
  it("asks the closest driver first, then the next one, and nobody twice", async () => {
    const [city, rider] = [newCity(), new Rider()];
    const [far, close, middle] = await newCars([from(city, 2_000, 0), from(city, 300, 0), from(city, 1_000, 0)]) as [Car, Car, Car];
    const ride = await rider.request(city);
    expectFields(ride, RIDE_FIELDS);
    assert.deepEqual([ride.status, ride.driver, ride.version], ["searching", null, 1]);

    const first = await close.nextOffer();
    expectFields(first, OFFER_FIELDS);
    assert.deepEqual([first.ride_id, first.status, first.distance_m, first.price], [ride.id, "open", 300, ride.price]);
    assert.ok(Math.abs(Date.parse(first.expires_at) - Date.now() - OFFER_MS) < 2_000);
    assert.equal(middle.offers.length + far.offers.length, 0, "one driver after the other");
    assert.equal((await close.refuse(first)).status, 204);
    assert.equal((await close.refuse(first)).status, 204, "a second no is the same no");

    const second = await middle.nextOffer(OFFER_MS / 2);
    await waitFor(() => middle.ws!.messages.some((m) => m.type === "offer_closed" && m.offer_id === second.id && m.reason === "expired"), { timeoutMs: OFFER_MS + 3_000, what: "the offer to expire" });
    expectProblem(await middle.accept(second), 409, "offer_closed");

    const third = await far.nextOffer();
    expectProblem(await close.accept(third), 404, "not_found");
    const mine = ok(await far.accept(third));
    assert.deepEqual([mine.status, mine.driver], ["matched", { id: far.id, display_name: far.display_name, vehicle: far.vehicle }]);
    assert.deepEqual(ok(await far.accept(third)), mine, "the answer may get lost, so the same yes gives the same ride");
    await sleep(500);
    assert.equal(close.offers.length + middle.offers.length, 0, "nobody is asked twice for one ride");
    assert.equal(ok(await far.get<Offer>(`/offers/${third.id}`)).status, "accepted");
  });

  it("ends if there is nobody", async () => {
    const [city, rider] = [newCity(), new Rider()];
    await new Car().start(from(city, 9_000, 0)); // too far away
    const started = Date.now();
    const ride = await rider.until((await rider.request(city)).id, ["no_driver"], SEARCH_MS + 8_000);
    assert.ok(Date.now() - started > SEARCH_MS - 1_500, "somebody could still come online");
    assert.equal(ride.driver, null);
    await rider.request(city); // and the next try is possible at once
  });

  it("finds somebody who comes online later", async () => {
    const [city, rider] = [newCity(), new Rider()];
    const ride = await rider.request(city);
    await sleep(2_000);
    const car = await new Car().start(from(city, 400, 0));
    assert.equal((await car.nextOffer(5_000)).ride_id, ride.id);
  });

  it("starts once for one key, and once for one rider", async () => {
    const [city, rider, key] = [newCity(), new Rider(), randomUUID()];
    const quote = await rider.quote(city);
    const all = await Promise.all(Array.from({ length: 10 }, () => rider.order(quote.id, key)));
    const good = all.filter((r) => r.status === 201);
    assert.equal(new Set(good.map((r) => r.body.id)).size, 1);
    assert.ok(all.every((r) => r.status === 201 || answer(r) === "409 idempotency_request_in_progress"), all.map(answer).join());
    const again = await rider.order(quote.id, key);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    expectProblem(await rider.post("/rides", { quote_id: quote.id }), 400, "idempotency_key_required");
    expectInvalid(await rider.post("/rides", {}, { idempotencyKey: randomUUID() }), "quote_id");
    expectProblem(await rider.order((await rider.quote(city)).id), 409, "ride_already_active");
    assert.equal(ok(await rider.post(`/rides/${good[0]!.body.id}/cancellation`)).status, "cancelled");
    expectProblem(await rider.order(quote.id), 409, "quote_already_used");
    expectProblem(await rider.order((await new Rider().quote(city)).id), 404, "quote_not_found");
    const old = await rider.quote(city);
    await sleep(Number(env("QUOTE_SECONDS", "8")) * 1000 + 500);
    expectProblem(await rider.order(old.id), 409, "quote_expired");
  });
});

describe("many at once", () => {
  it("20 riders and 10 drivers give 10 rides", async () => {
    const city = newCity();
    const cars = await newCars(ringOf(10, 800, city));
    const taken: string[] = [];
    for (const car of cars) car.onOffer = async (o) => { const r = await car.accept(o); if (r.status === 200) taken.push(o.ride_id); else assert.equal(answer(r), "409 offer_closed"); };
    const riders = Array.from({ length: 20 }, () => new Rider());
    const quotes = await Promise.all(riders.map((r) => r.quote(city)));
    const rides = await Promise.all(riders.map(async (r, i) => ok(await r.order(quotes[i]!.id), 201)));
    const ends = await Promise.all(riders.map((r, i) => r.until(rides[i]!.id, ["matched", "no_driver"], SEARCH_MS + 15_000)));
    const good = ends.filter((e) => e.status === "matched");
    assert.equal(good.length, 10);
    assert.equal(new Set(good.map((e) => e.driver!.id)).size, 10, "somebody drives two riders");
    assert.deepEqual(taken.sort(), good.map((g) => g.id).sort());
    await invariants();
  });

  it("a yes and a cancellation at the same moment have one winner", async () => {
    for (let i = 0; i < 8; i++) {
      const [city, rider] = [newCity(), new Rider()];
      const car = await new Car().start(from(city, 200, 0));
      const ride = await rider.request(city);
      const offer = await car.nextOffer();
      const [yes, no] = await Promise.all([car.accept(offer), rider.post(`/rides/${ride.id}/cancellation`)]);
      // First yes, then no: both are fine, and the ride is cancelled. First no: the driver hears that it is too late.
      assert.equal(answer(no), "200");
      assert.ok(["200", "409 offer_closed"].includes(answer(yes)), answer(yes));
      assert.equal((await rider.ride(ride.id)).status, "cancelled");
      // The driver is free again, in both cases.
      const next = new Rider();
      assert.equal((await next.request(city)).id, (await car.nextOffer(8_000)).ride_id);
      car.hangUp();
    }
    await invariants();
  });

  it("prices rise when there are more riders than cars", async () => {
    const [city, last] = [newCity(), new Rider()];
    assert.equal((await last.quote(city)).surge_multiplier, 1);
    await Promise.all(Array.from({ length: 6 }, () => new Rider().request(city)));
    const q = await waitFor(async () => { const x = await last.quote(city); return x.surge_multiplier > 1.9 && x; }, { timeoutMs: 8_000, intervalMs: 500, what: "a higher price" });
    assert.equal(q.surge_multiplier, 2.2, "6 riders and no car: 1 + 0.2 × 6");
    assert.equal((await last.quote(from(city, 20_000, 0))).surge_multiplier, 1, "20 km away, nothing has happened");
  });
});

describe("a slow inside", () => {
  it("does not make the outside slow", async (t) => {
    const [on, off] = [command("SLOW_ON_CMD"), command("SLOW_OFF_CMD")];
    if (!on || !off) return t.skip("SLOW_ON_CMD and SLOW_OFF_CMD are not set");
    const [city, rider] = [newCity(), new Rider()];
    await new Car().start(city);
    const ask = () => rider.get<Nearby>(`/drivers/nearby?lat=${city.lat}&lng=${city.lng}`);
    try {
      await runCommand(on);
      const slow = await waitFor(async () => { const r = await ask(); return r.status !== 200 && r; }, { timeoutMs: 30_000, intervalMs: 300, what: "the deadline of 150 ms to be exceeded" });
      expectProblem(slow, 503, "locations_unavailable");
      assert.ok(Number(slow.headers.get("retry-after")) >= 1);
      for (const r of await Promise.all(Array.from({ length: 20 }, ask))) assert.ok(r.ms < 1_000, `an answer took ${Math.round(r.ms)} ms. Who has waited for so long?`);
    } finally { await runCommand(off); }
    await waitFor(async () => (await ask()).status === 200, { timeoutMs: 30_000, intervalMs: 300, what: "normal answers" });
  });
});
