/** Milestone M6: a full class, many people, and a fair order. The members have passes, so no payment provider is needed. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { expectInvalid, expectProblem, expectStatus, requireService, sleep } from "../../tools/acceptance-kit.ts";
import {
  book, booking, BOOKING_FIELDS, cancelBooking, classInput, CLASS_FIELDS, expectFields, getClass, givePass, mustBook, newClass, newGym, newMember, passMembers, roster, statuses,
  together, type Booking, type Gym, type GymClass, type Member,
} from "./helpers.ts";

let g: Gym;
let pool: Member[];
before(async () => { await requireService(); g = await newGym(); pool = await passMembers(g, 24); });

describe("classes", () => {
  it("M6: are planned by staff, in the time of the gym", async () => {
    const summer = `${new Date().getUTCFullYear() + 1}-07-01`;
    const c = await newClass(g, 12, { starts_at: `${summer}T16:30:00Z` });
    expectFields(c, CLASS_FIELDS);
    assert.deepEqual([c.local_start, c.time_zone, c.booked_count, c.offered_count, c.waitlist_count, c.status], [`${summer}T18:30:00`, "Europe/Berlin", 0, 0, 0, "scheduled"]);
    expectProblem(await pool[0]!.browser.post("/classes", classInput(5)), 403, "insufficient_role");
    expectInvalid(await g.staff.post("/classes", classInput(0, { starts_at: "2020-01-01T10:00:00Z", duration_minutes: 1 })), "capacity", "starts_at", "duration_minutes");
    const res = await pool[0]!.browser.get(`/classes?from=${summer}T00:00:00Z&to=${summer}T23:59:59Z`);
    expectStatus(res, 200);
    assert.deepEqual(res.body.data.map((x: GymClass) => x.id), [c.id]);
  });

  it("M6: are invisible for other gyms", async () => {
    const other = await newGym();
    const [stranger] = await passMembers(other, 1);
    const c = await newClass(g, 5);
    expectProblem(await stranger!.browser.get(`/classes/${c.id}`), 404, "not_found");
    expectProblem(await book(stranger!, c.id), 404, "not_found");
    expectProblem(await other.staff.patch(`/classes/${c.id}`, { capacity: 6 }), 404, "not_found");
  });
});

describe("booking", () => {
  it("M6: needs a membership that lasts until the class", async () => {
    const m = await newMember(g);
    const c = await newClass(g, 5); // in 48 hours
    expectProblem(await book(m, c.id), 403, "membership_required");
    await givePass(g, m, 24);
    expectProblem(await book(m, c.id), 403, "membership_required");
    await givePass(g, m, 72);
    const b = await mustBook(m, c.id, "booked");
    expectFields(b, BOOKING_FIELDS);
    assert.deepEqual([b.position, b.promotion, b.offer_expires_at, b.member], [null, null, null, { id: m.user.id, display_name: m.user.display_name }]);
    expectProblem(await book(m, c.id), 409, "already_booked");
  });

  it("M6: never sells a place twice, and gives everybody else a position", async () => {
    const c = await newClass(g, 8);
    const answers = await together(24, (i) => book(pool[i]!, c.id));
    for (const a of answers) expectStatus(a, 201);
    assert.equal(answers.filter((a) => a.body.status === "booked").length, 8);
    const list = await roster(g, c.id);
    const waiting = list.filter((b) => b.status === "waitlisted");
    assert.deepEqual(waiting.map((b) => b.position), Array.from({ length: 16 }, (_, i) => i + 1));
    assert.ok(waiting.every((b) => b.promotion === "auto"), "promotion tells what happens when it is their turn");
  });

  it("M6: counts one person once, also after a double click", async () => {
    const c = await newClass(g, 5);
    assert.deepEqual(statuses(await together(10, () => book(pool[0]!, c.id))), { 201: 1, 409: 9 });
    assert.equal((await roster(g, c.id)).length, 1);
  });
});

describe("the waitlist", () => {
  it("M6: moves up in order when many people cancel at once", async () => {
    const c = await newClass(g, 6);
    const people = pool.slice(0, 18);
    const bookings: Booking[] = [];
    for (const m of people) bookings.push(await mustBook(m, c.id, bookings.length < 6 ? "booked" : "waitlisted"));
    // Five booked people, and two who wait at positions 2 and 4, leave together.
    const leaving = [0, 1, 2, 3, 4, 7, 9];
    for (const a of await together(leaving.length, (i) => cancelBooking(people[leaving[i]!]!.browser, bookings[leaving[i]!]!.id))) expectStatus(a, 204);
    const list = await roster(g, c.id);
    const staying = people.filter((_, i) => !leaving.includes(i)).map((m) => m.user.id);
    assert.deepEqual(list.map((b) => b.member.id), staying, "the order of the list changed");
    assert.deepEqual(list.map((b) => b.status), staying.map((_, i) => (i < 6 ? "booked" : "waitlisted")), "the places did not go to those who waited longest");
    assert.deepEqual(list.slice(6).map((b) => b.position), staying.slice(6).map((_, i) => i + 1));
  });

  it("M6: cannot be overtaken by a new request", async () => {
    for (let round = 0; round < 10; round++) {
      const c = await newClass(g, 1);
      const [a, b, late] = [pool[0]!, pool[1]!, pool[2]!];
      const first = await mustBook(a, c.id, "booked");
      const waiting = await mustBook(b, c.id, "waitlisted");
      const [gone, fresh] = await Promise.all([cancelBooking(a.browser, first.id), book(late, c.id)]);
      expectStatus(gone, 204);
      expectStatus(fresh, 201);
      assert.equal((await booking(b.browser, waiting.id)).status, "booked", `round ${round + 1}: the person who waited did not get the place`);
      assert.equal((await booking(late.browser, fresh.body.id)).status, "waitlisted");
      await roster(g, c.id);
    }
  });

  it("M6: frees a place once, although the cancellation is repeated", async () => {
    const c = await newClass(g, 1);
    const first = await mustBook(pool[0]!, c.id, "booked");
    for (const m of pool.slice(1, 5)) await mustBook(m, c.id, "waitlisted");
    for (const a of await together(10, () => cancelBooking(pool[0]!.browser, first.id))) expectStatus(a, 204);
    assert.deepEqual((await roster(g, c.id)).map((b) => b.status), ["booked", "waitlisted", "waitlisted", "waitlisted"]);
    const again = await mustBook(pool[0]!, c.id, "waitlisted");
    assert.equal(again.position, 4, "who comes back goes to the end");
  });

  it("M6: gets new places when the room is larger", async () => {
    const c = await newClass(g, 2);
    for (let i = 0; i < 7; i++) await book(pool[i]!, c.id);
    const res = await g.staff.patch<GymClass>(`/classes/${c.id}`, { capacity: 5 });
    expectStatus(res, 200);
    assert.deepEqual([res.body.booked_count, res.body.waitlist_count], [5, 2]);
    await roster(g, c.id);
    expectProblem(await g.staff.patch(`/classes/${c.id}`, { capacity: 4 }), 409, "capacity_too_small");
  });
});

describe("the end", () => {
  it("M6: a cancelled class cancels its bookings", async () => {
    const c = await newClass(g, 1);
    const [seat, waiting] = [await mustBook(pool[0]!, c.id, "booked"), await mustBook(pool[1]!, c.id, "waitlisted")];
    const res = await g.staff.post(`/classes/${c.id}/cancel`);
    expectStatus(res, 200);
    assert.equal(res.body.status, "cancelled");
    for (const [m, b] of [[pool[0]!, seat], [pool[1]!, waiting]] as const) assert.equal((await booking(m.browser, b.id)).status, "cancelled");
    expectProblem(await book(pool[2]!, c.id), 409, "class_cancelled");
  });

  it("M6: after the start, nothing changes any more", async () => {
    const c = await newClass(g, 1, { starts_at: new Date(Date.now() + 3000).toISOString() });
    const seat = await mustBook(pool[0]!, c.id, "booked");
    await sleep(3500);
    expectProblem(await book(pool[1]!, c.id), 409, "class_started");
    expectProblem(await cancelBooking(pool[0]!.browser, seat.id), 409, "class_started");
    assert.equal((await getClass(g.staff, c.id)).booked_count, 1);
  });

  it("M6: belongs to the member and to the staff", async () => {
    const c = await newClass(g, 2);
    const b = await mustBook(pool[0]!, c.id, "booked");
    expectProblem(await pool[1]!.browser.get(`/bookings/${b.id}`), 404, "not_found");
    expectProblem(await cancelBooking(pool[1]!.browser, b.id), 404, "not_found");
    expectProblem(await pool[1]!.browser.get(`/classes/${c.id}/bookings`), 403, "insufficient_role");
    const mine = await pool[0]!.browser.get("/me/bookings?limit=1");
    assert.equal(mine.body.data[0].id, b.id);
    expectStatus(await cancelBooking(g.staff, b.id), 204);
    assert.equal((await booking(pool[0]!.browser, b.id)).status, "cancelled");
  });
});
