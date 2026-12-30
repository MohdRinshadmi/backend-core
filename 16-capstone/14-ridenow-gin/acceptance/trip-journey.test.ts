/** Milestone M5: from "I need a car" to the receipt, over all services. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { collectPages, env, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { Car, command, eventsOf, expectFields, from, hangUp, inGroups, invariants, matched, metres, newCity, ok, operator, Rider, runCommand, send, sleep, TRIPS, wholeRide, type DeadLetter, type Receipt, type Ride } from "./helpers.ts";

before(() => requireService());
after(hangUp);
const receipt = (rider: Rider, id: string, timeoutMs = 10_000): Promise<Receipt> => waitFor(async () => { const r = await rider.get<Receipt>(`/rides/${id}/receipt`); if (r.status !== 200) expectProblem(r, 409, "receipt_not_ready"); return r.status === 200 && r.body; }, { timeoutMs, intervalMs: 100, what: `the receipt of ride ${id}` });
const typesOf = async (id: string): Promise<string[]> => [...new Map((await eventsOf(id)).map((r) => [r.message.id, r.message.type])).values()];

describe("a journey", () => {
  it("goes through all steps, and both people see each of them", async () => {
    const { rider, car, ride, city } = await matched();
    expectProblem(await car.step(ride.id, "start"), 409, "invalid_ride_status");
    expectProblem(await rider.post(`/rides/${ride.id}/arrival`), 403, "forbidden");
    expectProblem(await rider.get(`/rides/${ride.id}/receipt`), 409, "receipt_not_ready");
    const steps: Ride[] = [ride];
    for (const step of ["arrival", "start", "completion"] as const) {
      const r = ok(await car.step(ride.id, step));
      assert.deepEqual(ok(await car.step(ride.id, step)), r, "a second tap changes nothing");
      steps.push(r);
      if (step === "start") {
        expectProblem(await rider.post(`/rides/${ride.id}/cancellation`), 409, "invalid_ride_status");
        const place = from(city, 1_500, 500);
        car.position = place;
        const m = await rider.ws!.next((x) => x.type === "driver_position" && metres(x.position, place) < 15, 4_000);
        assert.equal(m.ride_id, ride.id);
      }
    }
    assert.deepEqual(steps.map((s) => s.status), ["matched", "arrived", "in_progress", "completed"]);
    assert.ok(steps.every((s, i) => i === 0 || s.version > steps[i - 1]!.version));
    for (const p of [rider, car]) for (const s of steps) assert.deepEqual((await p.ws!.next((m) => m.type === "ride" && m.ride.version === s.version && m.ride.id === ride.id, 5_000)).ride, s);

    const bill = await receipt(rider, ride.id);
    expectFields(bill, "id ride_id type amount created_at");
    assert.deepEqual([bill.type, bill.amount], ["ride", ride.price], "the price of the quote is the price of the ride");
    expectProblem(await car.get(`/rides/${ride.id}/receipt`), 403, "forbidden");
    await sleep(1_500);
    const count = rider.ws!.messages.filter((m) => m.type === "driver_position").length;
    await sleep(1_500);
    assert.equal(rider.ws!.messages.filter((m) => m.type === "driver_position").length, count, "after the ride, nobody may follow the driver");
  });

  it("is a secret of two people", async () => {
    const { rider, car, ride } = await matched();
    for (const stranger of [new Rider(), new Car()]) {
      expectProblem(await stranger.get(`/rides/${ride.id}`), 404, "not_found");
      expectProblem(await stranger.post(`/rides/${ride.id}/cancellation`), 404, "not_found");
    }
    expectProblem(await new Car().step(ride.id, "arrival"), 404, "not_found");
    expectProblem(await new Rider().get(`/rides/${ride.id}/receipt`), 404, "not_found");
    assert.deepEqual(await rider.ride(ride.id), await car.ride(ride.id));
    assert.deepEqual((await collectPages<Ride>("/rides?limit=1", { token: car.token })).map((r) => r.id), [ride.id]);
  });

  it("is free to cancel until the car is there", async () => {
    const early = await matched();
    const gone = ok(await early.rider.post<Ride>(`/rides/${early.ride.id}/cancellation`));
    assert.deepEqual([gone.status, gone.cancelled_by], ["cancelled", "rider"]);
    assert.deepEqual(ok(await early.rider.post(`/rides/${early.ride.id}/cancellation`)), gone);
    assert.equal((await early.car.ws!.next((m) => m.type === "ride" && m.ride.status === "cancelled", 5_000)).ride.id, early.ride.id);
    const late = await matched();
    ok(await late.car.step(late.ride.id, "arrival"));
    ok(await late.rider.post(`/rides/${late.ride.id}/cancellation`));
    const bill = await receipt(late.rider, late.ride.id);
    assert.deepEqual([bill.type, bill.amount.amount_minor], ["cancellation_fee", 500]);
    expectProblem(await early.rider.get(`/rides/${early.ride.id}/receipt`), 409, "receipt_not_ready");
  });

  it("finds another driver if the first one gives up", async () => {
    const { rider, car, ride, city } = await matched();
    const next = await new Car().start(from(city, 1_200, 0));
    const back = ok(await car.post<Ride>(`/rides/${ride.id}/cancellation`));
    assert.deepEqual([back.status, back.driver], ["searching", null]);
    ok(await next.accept(await next.nextOffer()));
    assert.equal((await rider.ride(ride.id)).driver?.id, next.id);
    assert.equal(car.offers.length, 0, "the first driver is not asked again for this ride");
    expectProblem(await car.get(`/rides/${ride.id}`), 404, "not_found");
  });
});

describe("the events", () => {
  it("tell the story in order, and tell nothing private", async () => {
    const { rider, car, ride } = await wholeRide();
    const story = ["ride.requested", "ride.matched", "ride.driver_arrived", "ride.started", "ride.completed"];
    await waitFor(async () => (await typesOf(ride.id)).length >= story.length, { timeoutMs: 10_000, what: "five events" });
    assert.deepEqual(await typesOf(ride.id), story);
    const list = await eventsOf(ride.id);
    assert.equal(new Set(list.map((r) => r.partition)).size, 1);
    for (const r of list) {
      assert.equal(r.key, ride.id);
      expectFields(r.message, "id type schema_version ride_id ride_version occurred_at traceparent data");
      expectFields(r.message.data, "rider_id driver_id price fee");
      assert.match(r.message.traceparent, /^00-[0-9a-f]{32}-[0-9a-f]{16}-0[01]$/);
      for (const secret of [car.display_name, car.vehicle.plate, String(ride.pickup.lat)]) assert.ok(!r.value.includes(secret));
    }
    assert.equal(list.at(-1)!.message.data.rider_id, rider.id);
  });

  it("can all come again, and there is one receipt", async () => {
    const { rider, ride } = await wholeRide();
    const bill = await receipt(rider, ride.id);
    await waitFor(async () => (await typesOf(ride.id)).length >= 5, { timeoutMs: 10_000, what: "five events" });
    const list = await eventsOf(ride.id);
    for (const r of [...list, ...list]) await send(TRIPS, [r]);
    // The same event with a new ID: a bug of somebody else. One ride has one receipt.
    const last = list.at(-1)!;
    await send(TRIPS, [{ ...last, value: JSON.stringify({ ...last.message, id: uniq("evt") }) }]);
    await sleep(3_000);
    assert.deepEqual(await receipt(rider, ride.id), bill);
    assert.equal((await rider.ride(ride.id)).status, "completed");
  });

  it("that are broken go to the dead letters, and stop nobody", async () => {
    const first = await wholeRide();
    await receipt(first.rider, first.ride.id);
    const real = (await eventsOf(first.ride.id)).find((r) => r.message.type === "ride.completed")!;
    const secret = uniq("secret");
    const values = [`{"note":"${secret}"`, JSON.stringify({ ...real.message, id: uniq("evt"), schema_version: 99 }), JSON.stringify({ ...real.message, id: uniq("evt"), data: { price: "free" } })];
    const broken: { partition: number; offset: number }[] = [];
    for (let partition = 0; partition < Number(env("TOPIC_PARTITIONS", "6")); partition++) broken.push(...(await send(TRIPS, values.map((value) => ({ partition, key: real.key, value })))));
    for (const { rider, ride } of await inGroups(Array.from({ length: 8 }), 4, () => wholeRide())) await receipt(rider, ride.id);
    const letters = await waitFor(async () => {
      const all = ok(await operator.get<{ data: DeadLetter[] }>("/dead-letters?limit=100")).data;
      const mine = broken.map((b) => all.find((l) => l.topic === TRIPS && l.consumer === "billing" && l.partition === b.partition && l.offset === b.offset));
      return mine.every((l) => l) && mine;
    }, { timeoutMs: 30_000, intervalMs: 500, what: `${broken.length} dead letters` });
    assert.ok(!JSON.stringify(letters).includes(secret), "the list must not show the content of a message");
  });
});

describe("a crash", () => {
  it("of dispatch loses no ride and no receipt", async (t) => {
    const kill = command("DISPATCH_KILL_CMD");
    if (!kill) return t.skip("DISPATCH_KILL_CMD is not set");
    const rides = await inGroups(Array.from({ length: 12 }), 4, () => matched());
    const [, ends] = await Promise.all([runCommand(kill), Promise.all(rides.map(async ({ rider, car, ride }) => {
      for (const step of ["arrival", "start", "completion"] as const) await waitFor(async () => (await car.step(ride.id, step).catch(() => undefined))?.status === 200, { timeoutMs: 90_000, intervalMs: 300, what: `${step} of ${ride.id}` });
      return receipt(rider, ride.id, 60_000);
    }))]);
    assert.equal(ends.length, 12);
    for (const { ride } of rides) assert.equal((await typesOf(ride.id)).length, 5, "every step has one event, also if the process has died after the commit");
    await invariants();
  });

  it("of Redpanda stops no car", async (t) => {
    const [stop, start] = [command("BROKER_STOP_CMD"), command("BROKER_START_CMD")];
    if (!stop || !start) return t.skip("BROKER_STOP_CMD and BROKER_START_CMD are not set");
    let done: Awaited<ReturnType<typeof wholeRide>>[] = [];
    try {
      await runCommand(stop);
      done = await inGroups(Array.from({ length: 5 }), 5, () => wholeRide());
      for (const { rider, ride } of done) expectStatus(await rider.get(`/rides/${ride.id}/receipt`), 409);
    } finally { await runCommand(start); }
    for (const { rider, ride } of done) await receipt(rider, ride.id, 90_000);
  });
});
