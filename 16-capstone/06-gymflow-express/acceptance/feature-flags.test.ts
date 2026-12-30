/** Milestone M8: turning things on for some people, and off for everybody. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { api, collectPages, env, expectInvalid, expectProblem, expectStatus, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  booking, cancelBooking, expectFields, getClass, mustBook, newAccount, newClass, newGym, newMember, operatorKey, passMembers, roster, secondReplica, signIn, type Booking, type Browser, type Gym, type Member,
} from "./helpers.ts";

const OFFER_MS = Number(env("OFFER_TTL_SECONDS", "3")) * 1000;
const LIMIT_MS = 10_000; // every instance must know a change after this time
const made = new Set<string>();
before(() => requireService());
after(async () => { for (const key of made) await api.delete(`/flags/${key}`, { apiKey: operatorKey() }).catch(() => undefined); });

const flagInput = (fields: object = {}) => ({ description: "A test", kind: "ops", owner: "team-tests", expires_on: null, enabled: true, percentage: 0, gym_ids: [], client_visible: true, ...fields });
async function putFlag(key: string, fields: object = {}): Promise<void> {
  made.add(key);
  expectStatus(await api.put(`/flags/${key}`, { apiKey: operatorKey(), json: flagInput(fields) }), 200);
}
const isOn = async (b: Browser, key: string, base = ""): Promise<boolean | undefined> => {
  const res = await b.get<{ flags: Record<string, boolean> }>(`${base}/me/flags`);
  expectStatus(res, 200);
  return res.body.flags[key];
};
const becomes = async (b: Browser, key: string, value: boolean): Promise<void> => {
  for (const base of ["", ...(secondReplica ? [secondReplica] : [])]) {
    await waitFor(async () => (await isOn(b, key, base)) === value, { timeoutMs: LIMIT_MS, intervalMs: 200, what: `${key} to be ${value} on ${base || "the first instance"} within 10 s` });
  }
};
const bucket = (key: string, userId: string) => createHash("sha256").update(`${key}:${userId}`).digest().readUInt32BE(0) % 10_000;

describe("rules", () => {
  it("M8: give each person a stable answer, and keep it when the percentage grows", { timeout: 120_000 }, async () => {
    const g = await newGym();
    const people = await Promise.all(Array.from({ length: 24 }, async () => { const user = await newAccount(g.gym.id); return { user, browser: await signIn(user.email) }; }));
    const key = uniq("rollout");
    for (const percentage of [30, 65.5, 100]) {
      await putFlag(key, { percentage });
      const expected = people.map((p) => bucket(key, p.user.id) < percentage * 100);
      // Wait until the new rules are known. Then nobody may change any more.
      await waitFor(async () => JSON.stringify(await Promise.all(people.map((p) => isOn(p.browser, key)))) === JSON.stringify(expected), { timeoutMs: LIMIT_MS, intervalMs: 300, what: `the right people to have ${percentage}%` });
      for (let i = 0; i < 3; i++) assert.deepEqual(await Promise.all(people.map((p) => isOn(p.browser, key))), expected);
    }
  });

  it("M8: can turn a flag on for one gym", async () => {
    const [one, two] = await Promise.all([newGym(), newGym()]);
    const [a, b] = await Promise.all([newMember(one), newMember(two)]);
    const key = uniq("pilot");
    await putFlag(key, { gym_ids: [one.gym.id] });
    await becomes(a.browser, key, true);
    await becomes(b.browser, key, false);
  });

  it("M8: have a kill switch that is stronger than everything else", async () => {
    const g = await newGym();
    const m = await newMember(g);
    const key = uniq("kill");
    await putFlag(key, { percentage: 100, gym_ids: [g.gym.id] });
    await becomes(m.browser, key, true);
    await putFlag(key, { percentage: 100, gym_ids: [g.gym.id], enabled: false });
    await becomes(m.browser, key, false);
  });

  it("M8: stay secret, and hidden flags stay hidden", async () => {
    const m = await newMember(await newGym());
    const [open, hidden] = [uniq("open"), uniq("hidden")];
    await putFlag(open, { percentage: 100, description: "secret plan for spring" });
    await putFlag(hidden, { percentage: 100, client_visible: false });
    await becomes(m.browser, open, true);
    await sleep(500);
    const res = await m.browser.get("/me/flags");
    assert.ok(!(hidden in res.body.flags));
    assert.doesNotMatch(res.text, /secret plan|percentage|gym_ids/);
  });
});

describe("management", () => {
  it("M8: is for the operator, and every change is recorded", async () => {
    const g = await newGym();
    const key = uniq("audit");
    expectProblem(await api.put(`/flags/${key}`, { json: flagInput() }), 401, "unauthenticated");
    expectProblem(await g.staff.put(`/flags/${key}`, flagInput()), 401, "unauthenticated");
    await putFlag(key, { percentage: 5 });
    await putFlag(key, { percentage: 50 });
    const changes = await collectPages(`/flags/${key}/changes`, { apiKey: operatorKey() });
    for (const c of changes) expectFields(c, "at before after");
    assert.deepEqual(changes.map((c) => [c.before?.percentage ?? null, c.after?.percentage ?? null]), [[5, 50], [null, 5]]);
  });

  it("M8: refuses a release flag without an end", async () => {
    const put = (fields: object) => api.put(`/flags/${uniq("bad")}`, { apiKey: operatorKey(), json: flagInput(fields) });
    expectInvalid(await put({ kind: "release" }), "expires_on");
    expectInvalid(await put({ percentage: 100.5, owner: "", kind: "forever" }), "percentage", "owner", "kind");
  });
});

describe("waitlist-offers", () => {
  // The flag is on only for the gym of each test, so other test files are not disturbed. The tests here run one after the other.
  const KEY = "waitlist-offers";
  const release = (fields: object) => putFlag(KEY, { kind: "release", expires_on: "2099-12-31", ...fields });
  /** A full class. One person has a place, and three wait with the flag turned on. */
  async function fullClass() {
    const g: Gym = await newGym();
    const [seat, ...queue] = await passMembers(g, 4);
    await release({ gym_ids: [g.gym.id] });
    await becomes(seat!.browser, KEY, true);
    const c = await newClass(g, 1);
    const first = await mustBook(seat!, c.id, "booked");
    const waiting: { m: Member; b: Booking }[] = [];
    for (const m of queue) waiting.push({ m, b: await mustBook(m, c.id, "waitlisted") });
    assert.deepEqual(waiting.map((w) => w.b.promotion), ["offer", "offer", "offer"]);
    const leave = async () => expectStatus(await cancelBooking(seat!.browser, first.id), 204);
    const state = async () => (await Promise.all(waiting.map((w) => booking(w.m.browser, w.b.id)))).map((b) => b.status);
    return { g, c, waiting, leave, state };
  }

  it("M8: asks before it books", async () => {
    const x = await fullClass();
    expectProblem(await x.waiting[0]!.m.browser.post(`/bookings/${x.waiting[0]!.b.id}/accept`), 409, "no_offer");
    await x.leave();
    assert.deepEqual(await x.state(), ["offered", "waitlisted", "waitlisted"]);
    assert.deepEqual(await getClass(x.g.staff, x.c.id).then((c) => [c.booked_count, c.offered_count, c.waitlist_count]), [0, 1, 2]);
    const { m, b } = x.waiting[0]!;
    assert.ok(Date.parse((await booking(m.browser, b.id)).offer_expires_at!) > Date.now());
    for (let i = 0; i < 2; i++) {
      const res = await m.browser.post(`/bookings/${b.id}/accept`);
      expectStatus(res, 200);
      assert.equal(res.body.status, "booked");
    }
    await sleep(OFFER_MS + 1500);
    assert.deepEqual(await x.state(), ["booked", "waitlisted", "waitlisted"], "an accepted offer must not expire");
  });

  it("M8: goes to the next person after a no, and after silence", { timeout: 60_000 }, async () => {
    const x = await fullClass();
    await x.leave();
    expectStatus(await cancelBooking(x.waiting[0]!.m.browser, x.waiting[0]!.b.id), 204);
    assert.deepEqual(await x.state(), ["cancelled", "offered", "waitlisted"]);
    await waitFor(async () => (await x.state())[2] === "offered", { timeoutMs: OFFER_MS + 10_000, what: "the offer to go to the next person" });
    assert.equal((await x.state())[1], "expired");
    expectProblem(await x.waiting[1]!.m.browser.post(`/bookings/${x.waiting[1]!.b.id}/accept`), 410, "offer_expired");
    await roster(x.g, x.c.id);
  });

  it("M8: does not change the rules for people who already wait", async () => {
    const x = await fullClass();
    await release({ gym_ids: [x.g.gym.id], enabled: false });
    await becomes(x.waiting[0]!.m.browser, KEY, false);
    const [late] = await passMembers(x.g, 1);
    assert.equal((await mustBook(late!, x.c.id, "waitlisted")).promotion, "auto");
    await x.leave();
    assert.equal((await x.state())[0], "offered", "the way was fixed when this person joined the waitlist");
  });
});
