/** Milestones M9 and M10: a new version, a bad version, a dead pod, and a database from yesterday. Tests with commands need the cluster for themselves. */
import assert from "node:assert/strict";
import { before, describe, it, type TestContext } from "node:test";
import { api, env, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { books, check, command, deposit, newPeople, ok, runCommand, sleep, steadyLoad, tally, type Entry, type Outcome, type Person } from "./helpers.ts";

before(() => requireService());
/** Four people who pay each other. The sum of their money never changes. */
async function circle(): Promise<{ people: Person[]; pay: () => ReturnType<Person["pay"]>; close: (t: TestContext, results: Outcome[]) => Promise<void> }> {
  const people = await newPeople(4);
  for (const p of people) await deposit(p, 100_000);
  return {
    people,
    pay: () => { const i = Math.floor(Math.random() * 4); return people[i]!.pay(people[(i + 1) % 4]!, 1); },
    close: async (t, results) => {
      t.diagnostic(JSON.stringify(tally(results)));
      const checks = await Promise.all(people.map(check));
      assert.equal(checks.reduce((sum, c) => sum + c.from_events, 0), 400_000, "money was lost, or made");
      const [booked, confirmed] = [new Set((await Promise.all(people.map((p) => p.all<Entry>("/wallet/entries?limit=100")))).flat().map((e) => e.transfer_id)), results.filter((r) => r.status === "201").map((r) => r.body.id)];
      assert.deepEqual(confirmed.filter((id) => !booked.has(id)).slice(0, 3), [], "a payment that was confirmed is not in the books");
      await books();
    },
  };
}
const revision = async () => ok(await api.get<{ revision: string }>("/version", { headers: { connection: "close" } })).revision;
/** Asks many times, and counts which version answers. */
async function versions(ms: number): Promise<Record<string, number>> {
  const load = steadyLoad(20, () => api.get("/version"));
  await sleep(ms);
  return tally((await load.stop()).map((r) => ({ status: r.body?.revision ?? r.status })));
}

describe("a journey", () => {
  it("leads from the bank into a wallet, to a friend, and the books agree", async (t) => {
    const { pay, close } = await circle();
    const results: Outcome[] = [];
    for (let i = 0; i < 20; i++) { const r = await pay(); results.push({ status: String(r.status), ms: r.ms, body: r.body }); }
    await close(t, results);
  });
});

describe("a canary", () => {
  it("gets a tenth of the people first, and then everybody", async (t) => {
    const cmd = command("CANARY_GOOD_CMD");
    if (!cmd) return t.skip("CANARY_GOOD_CMD is not set");
    const [old, world] = [await revision(), await circle()];
    const load = steadyLoad(30, world.pay);
    let results: Outcome[] = [];
    try {
      await runCommand(cmd);
      await waitFor(async () => Object.keys(await versions(1_000)).length === 2, { timeoutMs: 120_000, intervalMs: 500, what: "two versions to answer" });
      const seen = await versions(5_000);
      const fresh = Object.entries(seen).filter(([r]) => r !== old).reduce((sum, [, n]) => sum + n, 0) / Object.values(seen).reduce((a, b) => a + b, 0);
      t.diagnostic(`the new version got ${Math.round(fresh * 100)}% of the requests`);
      assert.ok(fresh > 0.01 && fresh < 0.3, `the first step is 10%, and not ${Math.round(fresh * 100)}%`);
      await waitFor(async () => { const v = await versions(1_500); return Object.keys(v).length === 1 && !(old in v); }, { timeoutMs: 600_000, intervalMs: 3_000, what: "only the new version to answer" });
    } finally { results = await load.stop(); }
    assert.deepEqual(tally(results), { "201": results.length }, "a release must not cost a single payment");
    await world.close(t, results);
  });

  it("that is broken goes away by itself", async (t) => {
    const cmd = command("CANARY_BAD_CMD");
    if (!cmd) return t.skip("CANARY_BAD_CMD is not set");
    const [old, world] = [await revision(), await circle()];
    const load = steadyLoad(30, world.pay);
    let results: Outcome[] = [];
    const started = performance.now();
    try {
      await runCommand(cmd);
      await waitFor(async () => Object.keys(await versions(1_000)).length === 2, { timeoutMs: 120_000, intervalMs: 500, what: "the bad version to answer some people" });
      await waitFor(async () => { const v = await versions(1_500); return Object.keys(v).length === 1 && old in v; }, { timeoutMs: 300_000, intervalMs: 3_000, what: "the old version to be alone again, without help from anybody" });
      t.diagnostic(`it was gone after ${Math.round((performance.now() - started) / 1000)} s`);
      await sleep(3_000);
    } finally { results = await load.stop(); }
    const failed = results.filter((r) => r.status !== "201").length;
    assert.ok(failed > 0, "CANARY_BAD_CMD must bring a version that answers payments with 500. Otherwise this test shows nothing");
    assert.ok(failed < results.length * 0.15, `${failed} of ${results.length} payments failed. Only a tenth of the people should ever meet a canary`);
    await world.close(t, results);
  });
});

describe("a ledger that dies", () => {
  it("loses nothing that was confirmed", async (t) => {
    const kill = command("LEDGER_KILL_CMD");
    if (!kill) return t.skip("LEDGER_KILL_CMD is not set");
    const world = await circle();
    const load = steadyLoad(30, world.pay);
    await sleep(2_000);
    await runCommand(kill);
    await waitFor(async () => (await world.pay()).status === 201, { timeoutMs: 120_000, intervalMs: 500, what: "payments to work again" });
    await sleep(3_000);
    await world.close(t, await load.stop());
  });
});

describe("a database that is lost", () => {
  it("comes back as it was at one exact moment", async (t) => {
    const cmd = command("RESTORE_CMD");
    if (!cmd) return t.skip("RESTORE_CMD is not set");
    const world = await circle();
    for (let i = 0; i < 40; i++) assert.equal((await world.pay()).status, 201);
    const good = await Promise.all(world.people.map(async (p) => (await check(p)).from_events));
    const position = (await books()).position;
    await sleep(2_000);
    const time = new Date().toISOString();
    await sleep(2_000);
    // Everything from here on is the accident.
    for (let i = 0; i < 20; i++) await world.pay();
    const started = performance.now();
    await runCommand(cmd, 3_600_000, { RESTORE_TIME: time });
    await waitFor(async () => (await api.get("/readyz").catch(() => undefined))?.status === 200, { timeoutMs: 300_000, intervalMs: 2_000, what: "PayWave to be ready again" });
    const back = await books();
    const rto = (performance.now() - started) / 60_000;
    t.diagnostic(`RTO ${rto.toFixed(1)} min. Position ${position} before, ${back.position} after`);
    assert.ok(back.position >= position, "payments from before the moment are missing");
    // Sessions may be gone, too. So everybody signs in again.
    for (const p of world.people) { await p.login(); p.position = 0; }
    const now = await Promise.all(world.people.map(async (p) => (await check(p)).from_events));
    assert.deepEqual(now, good, "the wallets are not what they were at that moment. The read side must follow, too: it was newer than the truth");
    for (const [i, p] of world.people.entries()) assert.equal(await p.balance(), good[i]);
    assert.equal((await world.pay()).status, 201);
    assert.ok(rto <= Number(env("RTO_MINUTES", "30")), `the target is ${env("RTO_MINUTES", "30")} minutes`);
  });
});
