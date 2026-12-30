/** Milestone M7: a code on a phone opens a door, once, for one person. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, env, expectProblem, expectStatus, requireService, sleep, uniq } from "../../tools/acceptance-kit.ts";
import { checkIn, checkInCode, expectFields, givePass, newDevice, newGym, newMember, passMembers, secondReplica, statuses, together, type Device, type Gym } from "./helpers.ts";

const TTL = Number(env("CHECK_IN_CODE_TTL_SECONDS", "3")) * 1000;
const COOLDOWN = Number(env("CHECK_IN_COOLDOWN_SECONDS", "3")) * 1000;
let g: Gym;
let door: Device;
before(async () => { await requireService(); g = await newGym(); door = await newDevice(g); });
const member = async () => (await passMembers(g, 1))[0]!;

describe("door devices", () => {
  it("M7: have a key of their own that can be revoked", async () => {
    const d = await newDevice(g);
    expectFields(d, "id name prefix created_at last_seen_at revoked_at key");
    assert.match(d.key, /^gfd_[A-Za-z0-9]+_[A-Za-z0-9]{32,}$/);
    const list = await g.staff.get("/devices?limit=100");
    expectStatus(list, 200);
    assert.ok(!list.text.includes(d.key.split("_").at(-1)!), "the list shows a key");
    expectStatus(await checkIn(d, await checkInCode(await member())), 201);
    for (let i = 0; i < 2; i++) expectStatus(await g.staff.delete(`/devices/${d.id}`), 204);
    expectProblem(await checkIn(d, await checkInCode(await member())), 401, "unauthenticated");
  });

  it("M7: cannot do anything else, and nobody else can open a door", async () => {
    const m = await member();
    const code = await checkInCode(m);
    expectProblem(await api.post("/check-ins", { json: { code }, idempotencyKey: uniq() }), 401, "unauthenticated");
    expectProblem(await checkIn({ id: "", key: `${door.key.slice(0, -1)}${door.key.endsWith("A") ? "B" : "A"}` }, code), 401, "unauthenticated");
    expectProblem(await m.browser.post("/check-ins", { code }, { idempotencyKey: uniq() }), 401, "unauthenticated"); // a session is not a door
    expectProblem(await api.get("/check-ins", { apiKey: door.key }), 401, "unauthenticated");
    expectProblem(await api.put("/flags/x", { apiKey: door.key, json: {} }), 401, "unauthenticated");
    expectProblem(await m.browser.post("/devices", { name: "My door" }), 403, "insufficient_role");
  });
});

describe("codes", () => {
  it("M7: open the door once", async () => {
    const m = await member();
    const res = await m.browser.post("/me/check-in-code");
    expectStatus(res, 200);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    assert.ok(res.body.code.length <= 200, "a long code makes a QR code that is hard to scan");
    assert.ok(Date.parse(res.body.expires_at) - Date.now() <= TTL + 1000);
    assert.ok(!res.body.code.includes(m.user.email));
    const opened = await checkIn(door, res.body.code);
    expectStatus(opened, 201);
    expectFields(opened.body, "id member device_id checked_in_at");
    assert.deepEqual([opened.body.member, opened.body.device_id], [{ id: m.user.id, display_name: m.user.display_name }, door.id]);
    expectProblem(await checkIn(door, res.body.code), 409, "code_used");
    const log = await g.staff.get("/check-ins?limit=100");
    assert.equal(log.body.data.filter((c: { member: { id: string } }) => c.member.id === m.user.id).length, 1);
  });

  it("M7: let one person in, although ten show the same photo at two doors", async () => {
    const code = await checkInCode(await member());
    const doors = [door, await newDevice(g)];
    const answers = await together(10, (i) => checkIn(doors[i % 2]!, code, undefined, i % 2 && secondReplica ? secondReplica : ""));
    assert.deepEqual(statuses(answers), { 201: 1, 409: 9 });
    for (const a of answers) if (a.status === 409) assert.ok(["code_used", "already_checked_in"].includes(a.body.code), a.body.code);
  });

  it("M7: open the door again only for the same request of the same device", async () => {
    const code = await checkInCode(await member());
    const key = uniq("scan");
    const first = await checkIn(door, code, key);
    expectStatus(first, 201);
    await sleep(TTL + 500); // the device had no network for a while, and the code has expired since
    const again = await checkIn(door, code, key);
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, first.body);
    expectProblem(await api.post("/check-ins", { apiKey: door.key, json: { code } }), 400, "idempotency_key_required");
  });

  it("M7: end soon, and cannot be changed", async () => {
    const m = await member();
    const code = await checkInCode(m);
    for (const at of [1, Math.floor(code.length / 2), code.length - 5]) {
      const changed = code.slice(0, at) + (code[at] === "A" ? "B" : "A") + code.slice(at + 1);
      expectProblem(await checkIn(door, changed), 422, "invalid_code");
    }
    expectProblem(await checkIn(door, "hello"), 422, "invalid_code");
    await sleep(TTL + 1000);
    expectProblem(await checkIn(door, code), 410, "code_expired");
  });

  it("M7: are worthless in another gym and without a membership", async () => {
    const other = await newGym();
    const [guest, visitor] = [await newMember(g), (await passMembers(other, 1))[0]!];
    expectProblem(await checkIn(door, await checkInCode(visitor)), 403, "wrong_gym");
    expectProblem(await checkIn(door, await checkInCode(guest)), 403, "membership_required");
    await givePass(g, guest);
    expectStatus(await checkIn(door, await checkInCode(guest)), 201);
  });

  it("M7: cannot be used to hand the phone to a friend behind", async () => {
    const m = await member();
    const [one, two] = [await checkInCode(m), await checkInCode(m)];
    expectStatus(await checkIn(door, one), 201);
    expectProblem(await checkIn(door, two), 409, "already_checked_in");
    await sleep(COOLDOWN + 500);
    expectStatus(await checkIn(door, await checkInCode(m)), 201);
  });
});
