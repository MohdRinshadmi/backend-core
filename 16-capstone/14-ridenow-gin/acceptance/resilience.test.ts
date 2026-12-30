/** Milestones M7 and M9: pods come and go, and people still get home. Tests with commands need the cluster for themselves. */
import assert from "node:assert/strict";
import { after, before, describe, it, type TestContext } from "node:test";
import { api, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { Car, command, from, hangUp, inGroups, invariants, locate, newCity, ok, Rider, runCommand, sleep, steadyLoad, tally, type Receipt } from "./helpers.ts";

before(() => requireService());
after(hangUp);
interface World { cars: Car[]; finished: string[]; lost: string[]; stop(): Promise<void> }
/** Small towns with one car each. Somebody always wants to go somewhere, and everybody tries again after an error, like a real app. */
async function world(size: number): Promise<World> {
  const w: World = { cars: [], finished: [], lost: [], stop: async () => { running = false; await Promise.all(towns); } };
  let running = true;
  const insist = <T>(what: string, fn: () => Promise<T | false | undefined>): Promise<T> => waitFor(async () => { try { return await fn(); } catch (e) { if ((e as Error).name === "AssertionError") throw e; return false; } }, { timeoutMs: 120_000, intervalMs: 300, what });
  const places = await inGroups(Array.from({ length: size }), 10, async () => { const city = newCity(); const car = (await new Car().start(from(city, 300, 0))).stayOnline(); w.cars.push(car); return { city, car }; });
  const towns = places.map(async ({ city, car }) => {
    car.onOffer = (o) => insist("an answer to the offer", async () => { const r = await car.accept(o); return r.status === 200 || r.status === 409; }).catch(() => undefined);
    while (running) {
      const rider = new Rider();
      let id = "";
      try {
        const key = crypto.randomUUID();
        const quote = await insist("a price", async () => { const r = await rider.post("/quotes", { pickup: city, destination: from(city, 2000, 0), vehicle_class: "standard" }); return r.status === 201 && r.body; });
        const ride = await insist("a ride", async () => { const r = await rider.order(quote.id, key); if (r.status === 409 && r.body && "code" in r.body && r.body.code === "quote_expired") return "expired" as const; return r.status === 201 && r.body; });
        if (ride === "expired") continue;
        id = ride.id;
        const end = await insist("a driver", async () => { const r = await rider.get(`/rides/${id}`); return r.status === 200 && ["matched", "no_driver"].includes(r.body.status) && r.body; });
        if (end.status === "no_driver") continue; // allowed while the car has no connection
        for (const s of ["arrival", "start", "completion"] as const) await insist(s, async () => (await car.step(id, s)).status === 200);
        await insist<Receipt>("a receipt", async () => { const r = await rider.get<Receipt>(`/rides/${id}/receipt`); return r.status === 200 && r.body; });
        w.finished.push(id);
      } catch (e) { w.lost.push(`${id}: ${(e as Error).message}`); }
    }
  });
  return w;
}
async function expectFine(t: TestContext, w: World): Promise<void> {
  await w.stop();
  t.diagnostic(`${w.finished.length} rides were finished, and phones connected again ${w.cars.reduce((n, c) => n + c.reconnects, 0)} times`);
  assert.deepEqual(w.lost, []);
  assert.ok(w.finished.length >= w.cars.length);
  await invariants();
}

describe("a normal evening", () => {
  it("brings everybody home", async (t) => {
    const w = await world(10);
    await sleep(8_000);
    await expectFine(t, w);
    assert.equal(w.cars.reduce((n, c) => n + c.reconnects, 0), 0, "nobody should lose the connection on a normal evening");
  });
});

describe("a deployment", () => {
  it("costs no request, and phones come back one after the other", async (t) => {
    const cmd = command("ROLLOUT_CMD");
    if (!cmd) return t.skip("ROLLOUT_CMD is not set");
    const [w, quiet] = [await world(30), Array.from({ length: 10 }, () => new Rider())];
    let i = 0;
    const load = steadyLoad(50, () => quiet[i++ % 10]!.get("/rides"));
    await sleep(2_000);
    await runCommand(cmd);
    await sleep(5_000);
    const results = await load.stop();
    assert.deepEqual(tally(results), { "200": results.length });
    await expectFine(t, w);
    const closes = w.cars.flatMap((c) => c.closes);
    assert.ok(closes.length >= 10, "ROLLOUT_CMD must restart all pods of the edge");
    assert.deepEqual([...new Set(closes.map((c) => c.code))], [1001], "a pod that leaves says goodbye");
    const seconds = tally(closes.map((c) => ({ status: String(Math.floor(c.at / 500)) })));
    assert.ok(Math.max(...Object.values(seconds)) < closes.length * 0.7, "all phones were sent away in the same half second. Then all of them come back in the same half second");
  });
});

describe("chaos", () => {
  it("kills one copy of each service, and nobody walks", async (t) => {
    const cmd = command("PODS_KILL_CMD");
    if (!cmd) return t.skip("PODS_KILL_CMD is not set");
    const w = await world(12);
    await sleep(2_000);
    await runCommand(cmd);
    await sleep(15_000);
    await expectFine(t, w);
  });

  it("kills a location shard, and it is back in seconds", async (t) => {
    const cmd = command("SHARD_KILL_CMD");
    if (!cmd) return t.skip("SHARD_KILL_CMD is not set");
    const w = await world(16);
    const shard = (await locate(w.cars[0]!.id)).shard;
    await sleep(2_000);
    await runCommand(cmd, { SHARD: shard });
    const started = Date.now();
    await waitFor(async () => { try { await locate(w.cars[0]!.id); return true; } catch { return false; } }, { timeoutMs: 60_000, intervalMs: 300, what: `cars of ${shard} to be on the map again` });
    t.diagnostic(`${shard} was away for ${Math.round((Date.now() - started) / 100) / 10} s`);
    await sleep(5_000);
    await expectFine(t, w);
    assert.ok(ok(await api.get("/readyz")), "a dead shard is no reason to be not ready");
  });
});
