/** Milestone M6: when a part is cut off, a position may be old, but a ride has one driver. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { answer, Car, command, from, hangUp, invariants, locate, matched, metres, newCars, newCity, ok, operator, Rider, runCommand, shardNames, simulate, sleep, tally, type Nearby, type Position, type Ride, type Shards } from "./helpers.ts";

before(() => requireService());
after(hangUp);

describe("one ride has one driver", () => {
  it("also if a yes comes twenty times, and a no at the same time", async () => {
    for (let i = 0; i < 5; i++) {
      const [city, rider] = [newCity(), new Rider()];
      const car = await new Car().start(from(city, 200, 0));
      const ride = await rider.request(city);
      const offer = await car.nextOffer();
      const all = await Promise.all([...Array.from({ length: 20 }, () => car.accept(offer)), car.refuse(offer)]);
      const kinds = tally(all.slice(0, 20).map((r) => ({ status: answer(r) })));
      assert.equal(Object.keys(kinds).length, 1, `one offer, two truths: ${JSON.stringify(kinds)}`);
      assert.equal((await rider.ride(ride.id)).status, kinds["200"] ? "matched" : "searching");
      car.hangUp();
    }
    await invariants();
  });

  it("also if the driver says yes in the last moment", async () => {
    const [city, rider] = [newCity(), new Rider()];
    const [a, b] = await newCars([from(city, 200, 0), from(city, 600, 0)]) as [Car, Car];
    const ride = await rider.request(city);
    const first = await a.nextOffer();
    // Yes, exactly when the time is over and the next driver gets an offer.
    const yes = sleep(Date.parse(first.expires_at) - Date.now()).then(() => a.accept(first));
    b.onOffer = (o) => b.accept(o);
    const early = await yes;
    const end = await rider.until(ride.id, ["matched"], 15_000);
    assert.equal(end.driver!.id, early.status === 200 ? a.id : b.id);
    await invariants();
  });
});

describe("a position", () => {
  it("is at most three seconds old, on every pod", async () => {
    const [city, rider] = [newCity(), new Rider()];
    const car = await new Car().start(city);
    for (let i = 1; i <= 5; i++) {
      const place = from(city, 0, i * 700);
      car.position = place;
      await sleep(3_000);
      const seen = await Promise.all(Array.from({ length: 10 }, () => rider.nearby(place)));
      for (const s of seen) assert.ok(s.data[0] && s.data[0].distance_m <= 100, "somebody has seen an old position after three seconds");
    }
  });

  it("comes back by itself after all shards have lost everything", async (t) => {
    const wipe = command("SHARDS_WIPE_CMD");
    if (!wipe) return t.skip("SHARDS_WIPE_CMD is not set");
    const [cars, busy, rider] = [await newCars(Array.from({ length: 12 }, newCity)), await matched(), new Rider()];
    await runCommand(wipe);
    const started = Date.now();
    for (const c of cars) await waitFor(async () => (await rider.nearby(c.position)).data.length === 1, { timeoutMs: 5_000, intervalMs: 100, what: "all cars to be back on the map" });
    t.diagnostic(`back after ${Date.now() - started} ms`);
    assert.equal((await rider.nearby(busy.city)).data.length, 0, "a driver with a ride must not look free, only because a cache was empty");
    assert.equal((await locate(busy.car.id)).available, false);
  });
});

describe("a shard that is cut off", () => {
  /** A place whose whole neighbourhood is in this shard, and one that has nothing to do with it. */
  async function twoPlaces(shard: string): Promise<[Position, Position]> {
    const names = await shardNames();
    const find = async (wanted: (s: string) => boolean): Promise<Position> => {
      for (let i = 0; i < 400; i++) {
        const p = newCity();
        const around = await simulate(names, [p, ...[3_500, -3_500].flatMap((d) => [from(p, d, 0), from(p, 0, d), from(p, d, d), from(p, d, -d)])]);
        if (around.every((a) => wanted(a.shard))) return p;
      }
      throw new Error("no such place. Do your cells mix the shards within 3 km?");
    };
    return [await find((s) => s === shard), await find((s) => s !== shard)];
  }
  it("makes a part of the map empty, and says so. Rides go on", { timeout: 300_000 }, async (t) => {
    const [cut, heal] = [command("SHARD_CUT_CMD"), command("SHARD_HEAL_CMD")];
    if (!cut || !heal) return t.skip("SHARD_CUT_CMD and SHARD_HEAL_CMD are not set");
    const shard = (await shardNames())[1]!;
    const [dark, bright] = await twoPlaces(shard);
    const [inside, outside, rider] = [await matched(dark), await new Car().start(bright), new Rider()];
    const waiting = await new Car().start(from(dark, 400, 0));
    const look = async (p: Position) => { const r = await rider.get<Nearby>(`/drivers/nearby?lat=${p.lat}&lng=${p.lng}`); return { r, n: r.body.data?.length }; };
    try {
      await runCommand(cut, { SHARD: shard });
      const { r } = await waitFor(async () => { const x = await look(dark); return (x.r.status === 503 || x.r.body.complete === false) && x; }, { timeoutMs: 30_000, intervalMs: 200, what: "an honest answer about the dark part" });
      assert.ok(r.ms < 1_000, "do not wait for a shard that is gone");
      assert.equal((await waitFor(async () => { const s = ok(await operator.get<Shards>("/shards")).shards.find((x) => x.name === shard); return s?.status === "down" && s; }, { timeoutMs: 20_000, what: "the shard to be reported as down" })).status, "down");
      for (let i = 0; i < 20; i++) { const x = await look(bright); assert.equal(x.r.status, 200); assert.equal(x.n, 1, "the other parts of the map are not affected"); }
      // A ride needs no position. PostgreSQL decides.
      for (const step of ["arrival", "start", "completion"] as const) ok(await inside.car.step(inside.ride.id, step));
      const lucky = new Rider();
      const ride = await lucky.request(bright);
      ok<Ride>(await outside.accept(await outside.nextOffer()));
      assert.equal((await lucky.ride(ride.id)).driver!.id, outside.id);
      await invariants();
    } finally { await runCommand(heal, { SHARD: shard }); }
    await waitFor(async () => { const x = await look(dark); return x.r.status === 200 && x.r.body.complete && x.r.body.data.some((d) => Math.abs(d.distance_m - metres(dark, waiting.position)) <= 101); }, { timeoutMs: 20_000, intervalMs: 300, what: "the dark part to be back" });
    await invariants();
  });
});
