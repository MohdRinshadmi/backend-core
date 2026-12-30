/** Milestone M3: four shards, one ring, and no driver falls between them. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { expectInvalid, expectProblem, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { Car, command, from, hangUp, locate, metres, newCars, newCity, ok, operator, Rider, ringOf, runCommand, shardNames, simulate, sleep, steadyLoad, tally, type Shards } from "./helpers.ts";

before(() => requireService());
after(hangUp);
const four = ["loc-0", "loc-1", "loc-2", "loc-3"];
/** Many places, far away from each other. With only 1,000, a good ring would sometimes fail by bad luck. */
const places = Array.from({ length: 4000 }, newCity);

describe("the ring", () => {
  it("shares the world fairly", async () => {
    const counts = new Map<string, number>();
    for (const { shard } of await simulate(four, places)) counts.set(shard, (counts.get(shard) ?? 0) + 1);
    assert.deepEqual([...counts.keys()].sort(), four);
    assert.ok(Math.max(...counts.values()) <= 1300, `the fullest shard has more than 1.3 times the average: ${JSON.stringify([...counts])}. More virtual nodes help`);
  });

  it("moves at most a quarter when a fifth shard comes, and only to the new one", async (t) => {
    const [before, after] = [await simulate(four, places), await simulate([...four, "loc-4"], places)];
    const moved = after.filter((a, i) => a.shard !== before[i]!.shard);
    t.diagnostic(`${moved.length / 40}% have moved. The best possible number is 20%, and "hash modulo n" moves 80%`);
    assert.ok(moved.length > 0 && moved.length <= 1000, `${moved.length} of 4,000 have moved`);
    assert.deepEqual([...new Set(moved.map((m) => m.shard))], ["loc-4"], "nothing may move between two old shards");
    assert.deepEqual(after.map((a) => a.cell), before.map((b) => b.cell), "the cell does not depend on the shards");
  });

  it("is the same on every pod, and in every order of names", async () => {
    const some = places.slice(0, 100);
    const first = await simulate(four, some);
    for (let i = 0; i < 8; i++) assert.deepEqual(await simulate(i % 2 ? four : [...four].reverse(), some), first);
    expectInvalid(await operator.post("/ring/simulation", { shards: [], positions: [{ lat: 99, lng: 0 }] }), "shards", "positions[0].lat");
  });

  it("is what the living system uses", async () => {
    const { ring_version, shards } = ok(await operator.get<Shards>("/shards"));
    assert.ok(ring_version >= 1 && shards.length >= 4 && shards.every((s) => s.status === "up"), JSON.stringify(shards));
    const cars = await newCars(places.slice(0, 24));
    const expected = await simulate(shards.map((s) => s.name), cars.map((c) => c.position));
    const found = await Promise.all(cars.map((c) => locate(c.id)));
    assert.deepEqual(found.map((f) => [f.cell, f.shard]), expected.map((e) => [e.cell, e.shard]));
    assert.ok(new Set(found.map((f) => f.shard)).size >= 3);
    for (const c of cars) c.hangUp();
  });
});

describe("a border between two cells", () => {
  it("is not visible for riders", async () => {
    const [city, rider] = [newCity(), new Rider()];
    // From one place, look for a neighbour whose cell belongs to another shard.
    const names = await shardNames();
    const line = Array.from({ length: 200 }, (_, i) => from(city, i * 500, 0));
    const cells = await simulate(names, line);
    const border = cells.findIndex((c, i) => i > 0 && c.shard !== cells[i - 1]!.shard);
    assert.ok(border > 0, "100 km without a border between two shards. Your cells are too large");
    const middle = from(line[border - 1]!, 250, 0);
    const cars = await newCars([...ringOf(6, 900, middle), ...ringOf(6, 2_200, middle)]);
    const seen = await rider.nearby(middle);
    assert.equal(seen.data.length, 12, "a search near a border must ask more than one shard");
    assert.ok(new Set((await Promise.all(cars.map((c) => locate(c.id)))).map((l) => l.shard)).size >= 2);
    for (const c of cars) c.hangUp();
  });

  it("does not leave a ghost when somebody crosses it", async () => {
    const [start, rider, names] = [newCity(), new Rider(), await shardNames()];
    const line = Array.from({ length: 200 }, (_, i) => from(start, i * 500, 0));
    const cells = await simulate(names, line);
    const border = cells.findIndex((c, i) => i > 0 && c.shard !== cells[i - 1]!.shard);
    const [a, b] = [line[border - 1]!, line[border]!];
    const car = await new Car().start(a);
    for (let i = 0; i < 10; i++) {
      await car.moveTo(i % 2 ? a : b);
      await sleep(200);
      const seen = (await rider.nearby(from(a, 250, 0))).data;
      assert.equal(seen.length, 1, `after ${i + 1} crossings, there are ${seen.length} cars`);
      assert.ok(metres((await locate(car.id)).position, car.position) < 15);
    }
    car.hangUp();
  });
});

describe("a fifth shard", () => {
  it("joins while people drive, and nobody is lost", async (t) => {
    const [add, remove] = [command("SHARD_ADD_CMD"), command("SHARD_REMOVE_CMD")];
    if (!add || !remove) return t.skip("SHARD_ADD_CMD and SHARD_REMOVE_CMD are not set");
    const [cars, rider] = [await newCars(Array.from({ length: 60 }, newCity)), new Rider()];
    const version = ok(await operator.get<Shards>("/shards")).ring_version;
    let i = 0;
    const load = steadyLoad(30, async () => { const r = await rider.get(`/drivers/nearby?lat=${cars[i++ % 60]!.position.lat}&lng=${cars[(i - 1) % 60]!.position.lng}`); return r.status === 200 && r.body.data.length !== 1 ? { ...r, status: 599, body: { code: `${r.body.data.length}_cars` } } : r; });
    try {
      await sleep(1_000);
      await runCommand(add);
      await waitFor(async () => ok(await operator.get<Shards>("/shards")).shards.length === 5, { timeoutMs: 120_000, intervalMs: 500, what: "five shards" });
      await sleep(8_000);
    } finally {
      const results = await load.stop();
      assert.deepEqual(tally(results), { "200": results.length }, "during the change, look into the old and into the new shard");
      await runCommand(remove);
    }
    await waitFor(async () => { const s = ok(await operator.get<Shards>("/shards")); return s.shards.length === 4 && s.ring_version > version; }, { timeoutMs: 120_000, intervalMs: 500, what: "four shards again" });
    for (const c of cars) c.hangUp();
    expectProblem(await operator.get("/drivers/unknown"), 404, "not_found");
  });
});
