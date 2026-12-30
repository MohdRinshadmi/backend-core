/** Milestone M2, and M3 for the tests with money: a stolen password is not enough. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { env, expectInvalid, expectProblem, expectStatus, requireService, totp, waitFor } from "../../tools/acceptance-kit.ts";
import { answer, answers, deposit, expectFields, newIban, newPeople, newPerson, ok, Passkey, PASSWORD, richPerson, sleep, STEP_UP, type Me, type Person, type Transfer } from "./helpers.ts";

const LOCK_MS = Number(env("MFA_LOCK_SECONDS", "5")) * 1000;
const WAIT_MS = Number(env("CONFIRMATION_SECONDS", "10")) * 1000;
before(() => requireService());
/** Something that needs a code and no money. */
const useCode = (p: Person, code: string) => p.put<Me>("/me/bank-account", { iban: newIban(), code });
const mfa = async (p: Person) => ok(await p.get<Me>("/me")).mfa;

describe("an authenticator app", () => {
  it("is active after the first right code", async () => {
    const p = await newPerson();
    expectProblem(await useCode(p, "123456"), 409, "mfa_not_set_up");
    expectProblem(await p.post("/me/totp/confirm", { code: "123456" }), 409, "mfa_not_started");
    expectProblem(await p.post("/me/totp", { password: "not the password" }), 401, "invalid_credentials");
    const start = ok(await p.post("/me/totp", { password: PASSWORD }));
    expectFields(start, "secret otpauth_uri");
    assert.match(start.otpauth_uri, new RegExp(`^otpauth://totp/.*secret=${start.secret}`));
    assert.equal((await mfa(p)).totp, false);
    const right = totp(start.secret);
    expectProblem(await p.post("/me/totp/confirm", { code: right === "000000" ? "000001" : "000000" }), 401, "invalid_code");
    const codes = ok(await p.post<{ recovery_codes: string[] }>("/me/totp/confirm", { code: right })).recovery_codes;
    assert.equal(new Set(codes).size, 10);
    assert.deepEqual(await mfa(p), { totp: true, passkeys: 0, recovery_codes_left: 10 });
    expectProblem(await p.post("/me/totp", { password: PASSWORD }), 409, "mfa_already_enrolled");
  });

  it("gives codes that work once, also if they come at the same moment", async () => {
    const p = await (await newPerson()).enroll();
    // The code of the next 30 seconds is accepted, too. The one of now was used to enroll.
    const code = totp(p.secret, { atMs: Date.now() + 30_000 });
    const all = await Promise.all(Array.from({ length: 4 }, () => useCode(p, code)));
    assert.deepEqual(answers(all), { "200": 1, "401 invalid_code": 3 });
    expectProblem(await useCode(p, totp(p.secret, { atMs: Date.now() - 300_000 })), 401, "invalid_code");
  });

  it("has recovery codes that work once", async () => {
    const p = await (await newPerson()).enroll();
    const code = p.code();
    expectStatus(await useCode(p, code), 200);
    expectProblem(await useCode(p, code), 401, "invalid_code");
    assert.equal((await mfa(p)).recovery_codes_left, 9);
    expectStatus(await p.post("/me/totp/removal", { password: PASSWORD, code: p.code() }), 204);
    assert.deepEqual(await mfa(p), { totp: false, passkeys: 0, recovery_codes_left: 0 });
  });

  it("cannot be guessed, also not by twenty guesses at once", async () => {
    const p = await (await newPerson()).enroll();
    const key = await p.addPasskey();
    const guesses = await Promise.all(Array.from({ length: 20 }, (_, i) => useCode(p, `wrong-code-${i}`)));
    assert.deepEqual(answers(guesses), { "401 invalid_code": 5, "429 mfa_locked": 15 });
    const locked = await useCode(p, p.code());
    expectProblem(locked, 429, "mfa_locked");
    assert.ok(Number(locked.headers.get("retry-after")) >= 1);
    // The lock is for codes. Otherwise, a thief could lock the owner out.
    assert.ok(key);
    expectStatus(await p.get("/me"), 200);
    await sleep(LOCK_MS + 500);
    expectStatus(await useCode(p, p.code()), 200);
  });
});

describe("a passkey", () => {
  it("can only be added by somebody who has a code", async () => {
    const p = await (await newPerson()).enroll();
    expectProblem(await p.post("/me/passkeys/options", { password: PASSWORD, code: "wrong-code" }), 401, "invalid_code");
    expectInvalid(await p.post("/me/passkeys/options", { password: PASSWORD }), "code");
    await p.addPasskey();
    assert.equal((await mfa(p)).passkeys, 1);
    const [mine] = await p.all<{ id: string; name: string }>("/me/passkeys");
    expectFields(mine, "id name created_at last_used_at");
    expectProblem(await (await newPerson()).send("DELETE", `/me/passkeys/${mine!.id}`), 404, "not_found");
    expectStatus(await p.send("DELETE", `/me/passkeys/${mine!.id}`), 204);
    assert.equal((await mfa(p)).passkeys, 0);
  });

  it("must come from this page, for this question, and only once", async () => {
    const p = await (await newPerson()).enroll();
    const options = async () => ok(await p.post("/me/passkeys/options", { password: PASSWORD, code: p.code() }));
    const add = (credential: object) => p.post("/me/passkeys", { name: "Key", credential });
    expectProblem(await add(new Passkey("https://paywave.evil.test").create(await options())), 401, "invalid_passkey");
    expectProblem(await add(new Passkey(undefined, "evil.test").create(await options())), 401, "invalid_passkey");
    expectProblem(await add(new Passkey().create({ challenge: Buffer.from("my own challenge").toString("base64url") })), 401, "invalid_passkey");
    const o = await options();
    expectStatus(await add(new Passkey().create(o)), 201);
    expectProblem(await add(new Passkey().create(o)), 401, "invalid_passkey");
  });
});

describe("a large transfer (M3)", () => {
  it("waits for a confirmation, and no money moves before", async () => {
    const [ann, bob] = [await (await richPerson(200_000)).enroll(), await newPerson()];
    assert.equal(ok(await ann.pay(bob, 100), 201).status, "completed");
    const t = ok(await ann.pay(bob, STEP_UP + 1), 201);
    assert.deepEqual([t.status, t.completed_at, t.confirmation?.methods], ["needs_confirmation", null, ["code"]]);
    assert.ok(Math.abs(Date.parse(t.confirmation!.expires_at) - Date.now() - WAIT_MS) < 3_000);
    assert.equal(await ann.balance(), 199_900);
    const done = ok(await ann.confirm(t.id, { code: ann.code() }));
    assert.deepEqual([done.status, done.confirmation], ["completed", null]);
    assert.equal(await ann.balance(), 199_900 - STEP_UP - 1);
    expectProblem(await ann.confirm(t.id, { code: ann.code() }), 409, "not_waiting");
  });

  it("is impossible without a second factor", async () => {
    const [ann, bob] = [await richPerson(200_000), await newPerson()];
    expectProblem(await ann.pay(bob, STEP_UP + 1), 409, "mfa_not_set_up");
    assert.equal(ok(await ann.pay(bob, STEP_UP), 201).status, "completed");
  });

  it("cannot be cut into small slices, also not at the same moment", async () => {
    const [ann, bob] = [await (await richPerson(1_000_000)).enroll(), await newPerson()];
    const slice = Math.floor(STEP_UP * 0.4);
    const all = await Promise.all(Array.from({ length: 6 }, () => ann.pay(bob, slice)));
    const seen = all.map((r) => ok(r, 201).status).sort();
    assert.deepEqual(seen, ["completed", "completed", "needs_confirmation", "needs_confirmation", "needs_confirmation", "needs_confirmation"], "two slices of 40% fit under the limit, and the third one does not");
    // A confirmed transfer does not count. The limit is for unconfirmed ones.
    expectStatus(await ann.confirm(all.find((r) => r.body.status === "needs_confirmation")!.body.id, { code: ann.code() }), 200);
    assert.equal(ok(await ann.pay(bob, Math.floor(STEP_UP * 0.1)), 201).status, "completed");
  });

  it("is confirmed by a passkey for exactly this transfer", async () => {
    const [ann, bob, eve] = [await (await richPerson(500_000)).enroll(), await newPerson(), await newPerson()];
    const early = ok(await ann.pay(bob, STEP_UP + 1), 201);
    expectProblem(await ann.post(`/transfers/${early.id}/passkey-options`), 409, "no_passkey");
    const key = await ann.addPasskey();
    const [good, bad] = [ok(await ann.pay(bob, STEP_UP + 100), 201), ok(await ann.pay(eve, STEP_UP + 200), 201)];
    assert.deepEqual([...good.confirmation!.methods].sort(), ["code", "passkey"]);
    const options = ok(await ann.post(`/transfers/${good.id}/passkey-options`));
    assert.equal(options.userVerification, "required");
    ok(await ann.post(`/transfers/${bad.id}/passkey-options`));
    expectProblem(await ann.confirm(bad.id, { passkey: key.get(options) }), 401, "invalid_passkey");
    expectProblem(await ann.confirm(good.id, { passkey: key.get(options, { verified: false }) }), 401, "invalid_passkey");
    const again = ok(await ann.post(`/transfers/${good.id}/passkey-options`));
    expectProblem(await ann.confirm(good.id, { passkey: new Passkey().get(again) }), 401, "invalid_passkey");
    const last = ok(await ann.post(`/transfers/${good.id}/passkey-options`));
    assert.equal(ok(await ann.confirm(good.id, { passkey: key.get(last) })).status, "completed");
    assert.equal(await eve.balance(), 0);
  });

  it("moves the money once, although two confirmations come", async () => {
    const [ann, bob] = [await (await richPerson(500_000)).enroll(), await newPerson()];
    const t = ok(await ann.pay(bob, 100_000), 201);
    const all = await Promise.all([1, 2, 3].map(() => ann.confirm(t.id, { code: ann.code() })));
    assert.deepEqual(answers(all), { "200": 1, "409 not_waiting": 2 });
    assert.equal(await ann.balance(), 400_000);
  });

  it("belongs to its sender, and ends", async () => {
    const [ann, bob] = [await (await richPerson(120_000)).enroll(), await (await newPerson()).enroll()];
    const [slow, poor] = [ok(await ann.pay(bob, 100_000), 201), ok(await ann.pay(bob, 110_000), 201)];
    expectProblem(await bob.confirm(slow.id, { code: bob.code() }), 404, "not_found");
    expectInvalid(await ann.confirm(slow.id, { code: "123456", passkey: {} }));
    expectStatus(await ann.confirm(poor.id, { code: ann.code() }), 200);
    const late = await ann.confirm(slow.id, { code: ann.code() });
    assert.equal(answer(late), "409 insufficient_funds");
    assert.equal(ok(await ann.get<Transfer>(`/transfers/${slow.id}`)).status, "cancelled");
    await deposit(ann, 200_000);
    const third = ok(await ann.pay(bob, 100_000), 201);
    await waitFor(async () => ok(await ann.get<Transfer>(`/transfers/${third.id}`)).status === "cancelled", { timeoutMs: WAIT_MS + 5_000, what: "the transfer to be cancelled, because nobody has confirmed it" });
    expectProblem(await ann.confirm(third.id, { code: ann.code() }), 409, "not_waiting");
  });

  it("can be confirmed with a passkey while codes are locked", async () => {
    const [ann, [bob]] = [await (await richPerson(200_000)).enroll(), await newPeople(1)];
    const key = await ann.addPasskey();
    const t = ok(await ann.pay(bob!, STEP_UP + 1), 201);
    for (let i = 0; i < 5; i++) expectProblem(await ann.confirm(t.id, { code: `wrong-code-${i}` }), 401, "invalid_code");
    expectProblem(await ann.confirm(t.id, { code: ann.code() }), 429, "mfa_locked");
    const options = ok(await ann.post(`/transfers/${t.id}/passkey-options`));
    assert.equal(ok(await ann.confirm(t.id, { passkey: key.get(options) })).status, "completed");
  });
});
