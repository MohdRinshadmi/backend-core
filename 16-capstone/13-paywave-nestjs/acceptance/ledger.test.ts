/** Milestone M3: every cent has a history, and the history adds up. */
import assert from "node:assert/strict";
import { randomInt, randomUUID } from "node:crypto";
import { before, describe, it } from "node:test";
import { env, expectInvalid, expectProblem, expectStatus, requireService } from "../../tools/acceptance-kit.ts";
import { answer, answers, books, check, deposit, depositInput, ENTRY_FIELDS, EUR, expectFields, inGroups, newPeople, newPerson, newPhone, ok, richPerson, sendDeposit, sleep, TRANSFER_FIELDS, type Entry, type Person, type Transfer, type Wallet } from "./helpers.ts";

before(() => requireService());
const entries = (p: Person) => p.all<Entry>("/wallet/entries?limit=100");
/** Reads the statement like an accountant: each line must follow from the one before. */
async function expectChain(p: Person): Promise<Entry[]> {
  const list = (await entries(p)).reverse();
  let balance = 0;
  for (const e of list) {
    balance += e.direction === "in" ? e.amount.amount_minor : -e.amount.amount_minor;
    assert.equal(e.balance_after.amount_minor, balance, `entry ${e.id} does not follow from the one before`);
    assert.ok(balance >= 0);
  }
  assert.equal(await p.balance(), balance);
  return list;
}

describe("a deposit", () => {
  it("is booked once, although the bank repeats it", async () => {
    const p = await newPerson();
    const input = depositInput(p, 5_000);
    const all = await Promise.all(Array.from({ length: 8 }, () => sendDeposit(input)));
    assert.deepEqual(answers(all), { "200": 7, "201": 1 });
    assert.equal(new Set(all.map((r) => r.body.id)).size, 1);
    expectProblem(await sendDeposit({ ...input, amount: EUR(6_000) }), 409, "reference_reused");
    expectProblem(await sendDeposit({ ...input, bank_reference: randomUUID(), wallet_id: "unknown" }), 404, "not_found");
    p.position = Number(all[0]!.headers.get("ledger-position"));
    assert.equal(await p.balance(), 5_000);
    const [e] = await entries(p);
    assert.deepEqual([e!.direction, e!.transfer_id, e!.other_party], ["in", null, { type: "bank", display_name: null }]);
  });
});

describe("a transfer", () => {
  it("takes from one side and gives to the other", async () => {
    const [ann, bob] = [await richPerson(10_000, { display_name: "Ann Author" }), await newPerson({ display_name: "Bob Reader" })];
    const res = await ann.pay({ type: "phone", phone: bob.input.phone }, 2_500, { note: "Pizza" });
    const t = ok(res, 201);
    expectFields(t, TRANSFER_FIELDS);
    assert.deepEqual([t.status, t.note, t.recipient, t.confirmation], ["completed", "Pizza", { type: "wallet", display_name: "Bob Reader" }, null]);
    assert.ok(Number(res.headers.get("ledger-position")) > 0);
    bob.position = ann.position;
    assert.deepEqual([await ann.balance(), await bob.balance()], [7_500, 2_500]);
    const [[out], [into]] = [await entries(ann), await entries(bob)];
    expectFields(out, ENTRY_FIELDS);
    assert.deepEqual([out!.direction, out!.other_party.display_name, out!.note, out!.transfer_id], ["out", "Bob Reader", "Pizza", t.id]);
    assert.deepEqual([into!.direction, into!.other_party.display_name, into!.balance_after], ["in", "Ann Author", EUR(2_500)]);
    expectProblem(await bob.get(`/transfers/${t.id}`), 404, "not_found");
    await books();
  });

  it("happens once for one key", async () => {
    const [ann, bob, key] = [await richPerson(10_000), await newPerson(), randomUUID()];
    const all = await Promise.all(Array.from({ length: 10 }, () => ann.pay(bob, 1_000, { key })));
    for (const r of all) if (r.status !== 201) expectProblem(r, 409, "idempotency_request_in_progress");
    const again = await ann.pay(bob, 1_000, { key });
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.equal(ok(again, 201).id, all.find((r) => r.status === 201)!.body.id);
    expectProblem(await ann.pay(bob, 1_001, { key }), 422, "idempotency_key_reused");
    expectProblem(await ann.post("/transfers", { recipient: { type: "wallet", wallet_id: bob.me.wallet_id }, amount: EUR(1) }), 400, "idempotency_key_required");
    assert.equal(await ann.balance(), 9_000);
  });

  it("is checked before anything moves", async () => {
    const [ann, bob] = [await richPerson(1_000), await newPerson()];
    expectProblem(await ann.pay(bob, 1_001), 409, "insufficient_funds");
    expectProblem(await ann.pay(ann, 1), 409, "same_wallet");
    expectProblem(await ann.pay({ type: "wallet", wallet_id: "unknown" }, 1), 404, "recipient_not_found");
    const send = (json: object) => ann.post("/transfers", json, { idempotencyKey: randomUUID() });
    expectInvalid(await send({ recipient: { type: "wallet", wallet_id: bob.me.wallet_id }, amount: { amount_minor: -5, currency: "USD" }, note: "x".repeat(141), fee: 0 }), "amount.amount_minor", "amount.currency", "note", "fee");
    expectInvalid(await send({ recipient: { type: "wallet", wallet_id: bob.me.wallet_id }, amount: { amount_minor: "100", currency: "EUR" } }), "amount.amount_minor");
    assert.equal(await ann.balance(), 1_000);
  });

  it("does not help anybody to try out phone numbers", async () => {
    const [eve, misses] = [await richPerson(1_000), Number(env("RECIPIENT_MISSES_PER_HOUR", "10"))];
    for (let i = 0; i < misses; i++) expectProblem(await eve.pay({ type: "phone", phone: newPhone() }, 1), 404, "recipient_not_found");
    expectProblem(await eve.pay({ type: "phone", phone: newPhone() }, 1), 429, "rate_limited");
  });
});

describe("many transfers at once", () => {
  it("never spend the same cent twice", async () => {
    const [ann, bob] = [await richPerson(100), await newPerson()];
    const all = await Promise.all(Array.from({ length: 20 }, () => ann.pay(bob, 30)));
    assert.deepEqual(answers(all), { "201": 3, "409 insufficient_funds": 17 });
    assert.equal(await ann.balance(), 10);
    await check(ann);
  });

  it("can go in circles without waiting for each other for ever", async () => {
    const [ann, bob] = [await richPerson(10_000), await richPerson(10_000)];
    const all = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 ? ann.pay(bob, 7) : bob.pay(ann, 5))));
    assert.deepEqual(answers(all), { "201": 30 });
    bob.position = ann.position = Math.max(ann.position, bob.position);
    assert.deepEqual([await ann.balance(), await bob.balance()], [10_000 - 105 + 75, 10_000 - 75 + 105]);
  });

  it("agree with a simple model", async () => {
    const people = await newPeople(6);
    const model = new Map(people.map((p) => [p, 0]));
    for (const p of people) { const n = randomInt(500, 5_000); await deposit(p, n); model.set(p, n); }
    const before = await books();
    const plan = Array.from({ length: 150 }, () => { const from = people[randomInt(6)]!; const others = people.filter((p) => p !== from); return { from, to: others[randomInt(5)]!, amount: randomInt(1, 900) }; });
    await inGroups(plan, 10, async ({ from, to, amount }, i) => {
      const r = await from.pay(to, amount);
      if (r.status === 201) { model.set(from, model.get(from)! - amount); model.set(to, model.get(to)! + amount); } else assert.equal(answer(r), "409 insufficient_funds");
      if (i % 25 === 0) await books();
    });
    const last = Math.max(...people.map((p) => p.position));
    for (const p of people) {
      p.position = last;
      assert.equal(await p.balance(), model.get(p));
      const c = await check(p);
      assert.equal(c.from_events, model.get(p));
      await expectChain(p);
    }
    assert.ok((await books()).position > before.position);
  });
});

describe("the history", () => {
  it("has snapshots, and they say the same as all events", async () => {
    const p = await newPerson();
    await inGroups(Array.from({ length: 230 }), 10, () => deposit(p, 1));
    const c = await check(p);
    assert.ok(c.events >= 230 && c.snapshots >= 2, `230 events need at least 2 snapshots: ${JSON.stringify(c)}`);
    assert.equal(c.from_events, 230);
    assert.equal((await expectChain(p)).length, 230);
  });

  it("knows every balance of the past", async () => {
    const p = await newPerson();
    const at = async (time: string) => (await p.read<Wallet>(`/wallet?at=${encodeURIComponent(time)}`)).balance.amount_minor;
    const start = new Date().toISOString();
    await sleep(1_100);
    await deposit(p, 1_000);
    await sleep(1_100);
    const middle = new Date().toISOString();
    await sleep(1_100);
    await deposit(p, 500);
    assert.deepEqual([await at(start), await at(middle), await p.balance()], [0, 1_000, 1_500]);
    expectInvalid(await p.get(`/wallet?at=${encodeURIComponent(new Date(Date.now() + 60_000).toISOString())}`), "at");
    expectStatus(await p.get<Transfer>("/transfers/unknown"), 404);
  });
});
