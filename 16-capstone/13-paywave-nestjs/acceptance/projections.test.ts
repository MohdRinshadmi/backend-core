/** Milestone M4: reading is a copy, and the copy is honest about its age. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { expectInvalid, expectProblem, expectStatus, requireService, waitFor } from "../../tools/acceptance-kit.ts";
import { answers, books, check, command, deposit, inGroups, newPeople, newPerson, ok, operator, percentile, richPerson, runCommand, sleep, steadyLoad, tally, type Entry, type Projection, type Wallet } from "./helpers.ts";

before(() => requireService());
const projections = async () => ok(await operator.get<{ data: Projection[] }>("/projections")).data;
const live = (name: string) => waitFor(async () => (await projections()).find((p) => p.name === name)?.status === "live", { timeoutMs: 120_000, intervalMs: 500, what: `the projection ${name} to be live again` });

describe("somebody who has just paid", () => {
  it("sees it, every time", async () => {
    const [ann, bob] = [await richPerson(10_000), await newPerson()];
    for (let i = 1; i <= 40; i++) {
      expectStatus(await ann.pay(bob, 10), 201);
      const w = await ann.read<Wallet>("/wallet");
      assert.equal(w.balance.amount_minor, 10_000 - i * 10, `after payment ${i}`);
      assert.ok(w.position >= ann.position);
      const list = await ann.read<{ data: Entry[] }>("/wallet/entries?limit=1");
      assert.equal(list.data[0]!.balance_after.amount_minor, 10_000 - i * 10);
    }
  });

  it("hears the truth if the copy is not ready", async () => {
    const p = await newPerson();
    const started = performance.now();
    const res = await p.send("GET", "/wallet", { headers: { "min-ledger-position": String((await books()).position + 1_000_000) } });
    expectProblem(res, 503, "projection_behind");
    assert.ok(Number(res.headers.get("retry-after")) >= 1);
    const ms = performance.now() - started;
    assert.ok(ms > 1_000 && ms < 4_000, `it should wait for about 2 seconds, and not for ${Math.round(ms)} ms`);
    expectInvalid(await p.send("GET", "/wallet", { headers: { "min-ledger-position": "soon" } }), "Min-Ledger-Position");
  });

  it("does not have to wait long", async (t) => {
    const [ann, bob] = [await richPerson(100_000), await newPerson()];
    const times: number[] = [];
    for (let i = 1; i <= 30; i++) {
      const from = performance.now();
      ok(await ann.pay(bob, 1), 201);
      await waitFor(async () => ok(await bob.get<Wallet>("/wallet")).balance.amount_minor >= i, { timeoutMs: 5_000, intervalMs: 20, what: `payment ${i} on the other side` });
      times.push(performance.now() - from);
    }
    const p95 = percentile(times, 95);
    t.diagnostic(`p95 from sending to seeing: ${Math.round(p95)} ms`);
    assert.ok(p95 < 1_000, `p95 is ${Math.round(p95)} ms`);
  });
});

describe("a statement", () => {
  it("keeps its pages while new entries arrive", async () => {
    const p = await newPerson();
    await inGroups(Array.from({ length: 30 }), 10, (_, i) => deposit(p, i + 1));
    const first = await p.read<{ data: Entry[]; next_cursor: string }>("/wallet/entries?limit=10");
    await inGroups(Array.from({ length: 10 }), 10, () => deposit(p, 1_000));
    const rest: Entry[] = [];
    for (let cursor: string | null = first.next_cursor; cursor; ) {
      const page: { data: Entry[]; next_cursor: string | null } = await p.read(`/wallet/entries?limit=10&cursor=${encodeURIComponent(cursor)}`);
      rest.push(...page.data);
      cursor = page.next_cursor;
    }
    const all = [...first.data, ...rest];
    assert.equal(all.length, 30);
    assert.equal(new Set(all.map((e) => e.id)).size, 30);
    assert.ok(all.every((e) => e.amount.amount_minor <= 30), "a page after the first one must not contain newer entries");
  });
});

describe("a projection", () => {
  it("is built again while people read, and nobody notices", async (t) => {
    const people = await newPeople(4);
    for (const p of people) await deposit(p, 1_000_000);
    let wrong = "";
    // Money goes in a circle, and everybody looks at their balance all the time.
    const load = steadyLoad(20, async () => {
      const i = Math.floor(Math.random() * 4);
      const [from, to] = [people[i]!, people[(i + 1) % 4]!];
      const r = await from.pay(to, 1);
      const w = await from.send<Wallet>("GET", "/wallet", { headers: { "min-ledger-position": String(from.position) } });
      if (w.status === 200 && (w.body.balance.amount_minor < 990_000 || w.body.balance.amount_minor > 1_010_000)) wrong ||= JSON.stringify(w.body);
      return w.status === 200 ? r : w;
    });
    try {
      await sleep(1_000);
      for (const name of ["balances", "entries"]) {
        expectStatus(await operator.post(`/projections/${name}/rebuild`), 202);
        const second = await operator.post(`/projections/${name}/rebuild`);
        if (second.status !== 202) expectProblem(second, 409, "rebuild_running");
        await live(name);
      }
    } finally {
      const results = await load.stop();
      t.diagnostic(`${results.length} payments during two rebuilds`);
      assert.deepEqual(tally(results), { "201": results.length });
    }
    assert.equal(wrong, "", "somebody saw a balance that never existed");
    for (const p of people) await check(p);
    expectProblem(await operator.post("/projections/unknown/rebuild"), 404, "not_found");
  });

  it("may be away for a while", async (t) => {
    const [stop, start] = [command("PROJECTOR_STOP_CMD"), command("PROJECTOR_START_CMD")];
    if (!stop || !start) return t.skip("PROJECTOR_STOP_CMD and PROJECTOR_START_CMD are not set");
    const [ann, bob] = [await richPerson(1_000), await newPerson()];
    assert.equal(await ann.balance(), 1_000);
    try {
      await runCommand(stop);
      const all = await Promise.all(Array.from({ length: 12 }, () => ann.pay(bob, 100)));
      assert.deepEqual(answers(all), { "201": 10, "409 insufficient_funds": 2 }, "the write side must not trust the copy");
      assert.equal(ok(await ann.get<Wallet>("/wallet")).balance.amount_minor, 1_000, "an old balance with an old position is honest");
      expectProblem(await ann.send("GET", "/wallet", { headers: { "min-ledger-position": String(ann.position) } }), 503, "projection_behind");
    } finally { await runCommand(start); }
    bob.position = ann.position;
    await waitFor(async () => ok(await bob.get<Wallet>("/wallet")).position >= ann.position, { timeoutMs: 60_000, intervalMs: 500, what: "the projections to catch up" });
    assert.deepEqual([await ann.balance(), await bob.balance()], [0, 1_000]);
    assert.equal((await bob.all<Entry>("/wallet/entries")).length, 10, "every event counts once, also after a restart");
  });
});
