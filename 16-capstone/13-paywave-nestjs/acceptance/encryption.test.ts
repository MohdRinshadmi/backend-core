/** Milestone M7: a stolen backup is worth nothing, and a person can leave. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { accountInput, answers, books, check, command, FakeBank, newIban, newPerson, ok, PASSWORD, richPerson, runCommand, steadyLoad, tally, type Entry, type Me, type Person, type Transfer } from "./helpers.ts";

let bank: FakeBank;
before(async () => { await requireService(); bank = await FakeBank.start(); });
after(() => bank?.close());
async function withIban(p: Person): Promise<string> { const iban = newIban(); expectStatus(await p.put("/me/bank-account", { iban, code: p.code() }), 200); return iban; }
/** The bank must get the whole IBAN. This proves that PayWave can still read it. */
async function expectPayout(p: Person, iban: string): Promise<void> {
  const t = ok(await p.pay({ type: "bank_account" }, 100), 201);
  expectStatus(await p.confirm(t.id, { code: p.code() }), 200);
  await waitFor(async () => ok(await p.get<Transfer>(`/transfers/${t.id}`)).status === "completed", { timeoutMs: 20_000, what: "the payout" });
  assert.equal([...bank.payouts.values()].find((x) => x.reference === t.id)?.iban, iban);
}

describe("an IBAN", () => {
  it("is checked, and shown only in part", async () => {
    const p = await (await newPerson()).enroll();
    expectInvalid(await p.put("/me/bank-account", { iban: "DE00500105175407324931", code: "123456" }), "iban");
    const iban = await withIban(p);
    const me = ok(await p.get<Me>("/me"));
    assert.match(me.iban_masked!, /^DE\*+\d{4}$/);
    assert.ok(me.iban_masked!.endsWith(iban.slice(-4)) && !me.iban_masked!.includes(iban.slice(4, -4)));
  });
});

describe("a stolen copy of the database", () => {
  it("contains no IBAN and no phone number", async (t) => {
    const dump = command("DB_DUMP_CMD");
    if (!dump) return t.skip("DB_DUMP_CMD is not set");
    const p = await (await richPerson(10_000)).enroll();
    const iban = await withIban(p);
    const text = await runCommand(dump);
    assert.ok(text.includes(p.me.id), "DB_DUMP_CMD must print all data of the database of the API");
    for (const [what, secret] of Object.entries({ IBAN: iban, "end of the IBAN": iban.slice(-12), phone: p.input.phone, "phone without +": p.input.phone.slice(1), "secret of the app": p.secret, "recovery code": p.recovery[0]!, session: p.token })) assert.ok(!text.includes(secret), `the dump contains the ${what}`);
    assert.match(text, /vault:v\d+:/);
    await expectPayout(p, iban);
  });

  it("of the ledger does not say who anybody is", async (t) => {
    const dump = command("LEDGER_DUMP_CMD");
    if (!dump) return t.skip("LEDGER_DUMP_CMD is not set");
    const [name, note] = [uniq("Name"), uniq("for the present of")];
    const [p, other] = [await richPerson(1_000, { display_name: name }), await newPerson()];
    expectStatus(await p.pay(other, 10, { note }), 201);
    const text = await runCommand(dump);
    assert.ok(text.includes(p.me.wallet_id), "LEDGER_DUMP_CMD must print all data of the database of the ledger");
    for (const secret of [name, note, p.input.email, p.input.phone]) assert.ok(!text.includes(secret), `an event can never be changed, so it must not contain "${secret}"`);
  });
});

describe("the key", () => {
  it("is changed while people work, and everything old can still be read", async (t) => {
    const rotate = command("KEY_ROTATE_CMD");
    if (!rotate) return t.skip("KEY_ROTATE_CMD is not set");
    const old = await (await richPerson(10_000)).enroll();
    const iban = await withIban(old);
    const load = steadyLoad(10, () => api.get("/me", { token: old.token }));
    await runCommand(rotate);
    const fresh = await (await richPerson(10_000)).enroll();
    const second = await withIban(fresh);
    const results = await load.stop();
    assert.deepEqual(tally(results), { "200": results.length });
    await expectPayout(old, iban);
    await expectPayout(fresh, second);
    assert.equal(ok(await fresh.pay({ type: "phone", phone: old.input.phone }, 5), 201).status, "completed", "the search by phone number must still work after a change of the key");

    const [rewrap, dump] = [command("REWRAP_CMD"), command("DB_DUMP_CMD")];
    if (!rewrap || !dump) return t.diagnostic("Set REWRAP_CMD and DB_DUMP_CMD to check that nothing is left under the old key");
    await runCommand(rewrap);
    const versions = new Set([...(await runCommand(dump)).matchAll(/vault:v(\d+):/g)].map((m) => m[1]));
    assert.equal(versions.size, 1, `after REWRAP_CMD, everything belongs to the newest key, and not to the versions ${[...versions].join(", ")}`);
    await expectPayout(old, iban);
  });

  it("may be out of reach, and small payments still work", async (t) => {
    const [stop, start] = [command("VAULT_STOP_CMD"), command("VAULT_START_CMD")];
    if (!stop || !start) return t.skip("VAULT_STOP_CMD and VAULT_START_CMD are not set");
    const [ann, bob] = [await richPerson(10_000), await newPerson()];
    try {
      await runCommand(stop);
      const all = await Promise.all(Array.from({ length: 10 }, () => ann.pay(bob, 10)));
      assert.deepEqual(answers(all), { "201": 10 }, "who sends money to a wallet needs no phone number and no IBAN");
      expectStatus(await ann.get("/wallet"), 200);
    } finally { await runCommand(start); }
    await waitFor(async () => (await api.post("/accounts", { json: accountInput(), timeoutMs: 20_000 })).status === 201, { timeoutMs: 90_000, intervalMs: 1_000, what: "new accounts to be possible again" });
  });
});

describe("somebody who leaves", () => {
  it("is forgotten, and the books still agree", async (t) => {
    const name = uniq("Leaving");
    const [ann, bob] = [await richPerson(1_000, { display_name: name }), await newPerson()];
    expectStatus(await ann.pay(bob, 400), 201);
    expectProblem(await ann.post("/me/closure", { password: "not the password" }), 401, "invalid_credentials");
    expectProblem(await ann.post("/me/closure", { password: PASSWORD }), 409, "wallet_not_empty");
    expectStatus(await ann.pay(bob, 600), 201);
    bob.position = ann.position;
    assert.equal((await bob.all<Entry>("/wallet/entries"))[0]!.other_party.display_name, name);
    expectStatus(await ann.post("/me/closure", { password: PASSWORD }), 204);

    expectProblem(await ann.get("/me"), 401, "unauthenticated");
    expectProblem(await api.post("/auth/login", { json: { email: ann.input.email, password: PASSWORD }, timeoutMs: 20_000 }), 401, "invalid_credentials");
    const list = await waitFor(async () => { const l = await bob.all<Entry>("/wallet/entries"); return l.every((e) => e.other_party.display_name === null) && l; }, { timeoutMs: 5_000, what: "the name to disappear from the statements of others" });
    assert.deepEqual(list.map((e) => e.amount.amount_minor), [600, 400]);
    expectProblem(await bob.pay(ann, 1), 404, "recipient_not_found");
    assert.equal((await check(bob)).from_events, 1_000);
    await books();
    // Email and phone are free again. Nothing remembers them.
    expectStatus(await api.post("/accounts", { json: accountInput({ email: ann.input.email, phone: ann.input.phone }), timeoutMs: 20_000 }), 201);
    const dump = command("DB_DUMP_CMD");
    if (dump) assert.ok(!(await runCommand(dump)).includes(name), "the name is still in the database");
    else t.diagnostic("Set DB_DUMP_CMD to check that the name has really gone");
  });
});
