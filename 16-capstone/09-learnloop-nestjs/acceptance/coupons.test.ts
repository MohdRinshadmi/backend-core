/** Milestone M7: fifty people get the discount, and not fifty-one. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { burst, expectInvalid, expectProblem, expectStatus, requireService, sleep, statusCounts, uniq, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { COUPON_FIELDS, crowd, enroll, ENROLLMENT_FIELDS, expectFields, newCourse, newPerson, newPublished, ok, REFUND, type Coupon, type Enrollment, type Published } from "./helpers.ts";

let p: Published;
before(async () => { await requireService(); p = await newPublished("silent", { price: { amount_minor: 999, currency: "EUR" } }); });
const input = (fields: object = {}) => ({ code: uniq("SALE").slice(0, 16), percent_off: 50, max_redemptions: 100, ...fields });
const newCoupon = async (fields: object = {}, at = p): Promise<Coupon> => ok(await at.teacher.post<Coupon>(`/courses/${at.course.id}/coupons`, input(fields)), 201);
const read = async (c: Coupon, at = p): Promise<Coupon> => (await at.teacher.all<Coupon>(`/courses/${at.course.id}/coupons`)).find((x) => x.id === c.id)!;

describe("coupons", () => {
  it("M7: belong to the instructor", async () => {
    const c = await newCoupon();
    expectFields(c, COUPON_FIELDS);
    assert.deepEqual([c.redeemed, c.active, c.expires_at], [0, true, null]);
    expectProblem(await p.teacher.post(`/courses/${p.course.id}/coupons`, input({ code: c.code.toLowerCase() })), 409, "code_taken");
    expectInvalid(await p.teacher.post(`/courses/${p.course.id}/coupons`, { code: "a b", percent_off: 101, max_redemptions: 0, expires_at: "tomorrow" }), "code", "percent_off", "max_redemptions", "expires_at");
    const stranger = await newPerson();
    expectProblem(await stranger.get(`/courses/${p.course.id}/coupons`), 403, "not_instructor");
    expectProblem(await stranger.patch(`/coupons/${c.id}`, { max_redemptions: 1_000_000 }), 404, "not_found");
    expectProblem(await stranger.post(`/courses/${(await newCourse(p.teacher)).id}/coupons`, input()), 404, "not_found");
  });

  it("M7: give a price that adds up", async () => {
    // 33% of 9.99 are 3.2967. The discount is rounded down, so the price is 6.70.
    for (const [percent_off, price] of [[33, 670], [50, 500], [1, 990], [100, 0]] as const) {
      const c = await newCoupon({ percent_off });
      const e = ok(await enroll(await newPerson(), p.course.id, c.code.toLowerCase()), 201);
      expectFields(e, ENROLLMENT_FIELDS);
      assert.deepEqual([e.list_price, e.price, e.coupon_code, e.status], [{ amount_minor: 999, currency: "EUR" }, { amount_minor: price, currency: "EUR" }, c.code, "active"]);
    }
    const full = ok(await enroll(await newPerson(), p.course.id), 201);
    assert.deepEqual([full.price.amount_minor, full.coupon_code], [999, null]);
  });

  it("M7: do not work if they are over, switched off or unknown, and then nobody is enrolled", async () => {
    const who = await newPerson();
    const other = await newPublished();
    const soon = await newCoupon({ expires_at: new Date(Date.now() + 1500).toISOString() });
    const off = await newCoupon();
    assert.equal(ok(await p.teacher.patch<Coupon>(`/coupons/${off.id}`, { active: false })).active, false);
    await sleep(2000);
    expectProblem(await enroll(who, p.course.id, soon.code), 409, "coupon_expired");
    expectProblem(await enroll(who, p.course.id, off.code), 409, "coupon_inactive");
    expectInvalid(await enroll(who, p.course.id, "NO-SUCH-CODE"), "coupon_code");
    expectInvalid(await enroll(who, p.course.id, (await newCoupon({}, other)).code), "coupon_code");
    assert.deepEqual(await who.all("/me/enrollments"), []);
    expectProblem(await enroll(p.teacher, p.course.id), 409, "own_course");
    expectProblem(await enroll(who, (await newCourse(p.teacher)).id), 404, "not_found");
  });
});

describe("the rush", () => {
  it("M7: 200 people and 50 coupons give exactly 50 discounts", { timeout: 240_000 }, async () => {
    const c = await newCoupon({ max_redemptions: 50 });
    const people = await crowd(200);
    const results = await burst(200, (i) => people[i]!.post<Enrollment>("/enrollments", { course_id: p.course.id, coupon_code: c.code }, { timeoutMs: 30_000 }));
    assert.deepEqual(statusCounts(results), { "201": 50, "409": 150 });
    const answers = results.map((r) => (r as PromiseFulfilledResult<ApiResponse>).value);
    for (const res of answers) if (res.status === 409) expectProblem(res, 409, "coupon_exhausted");
    assert.equal((await read(c)).redeemed, 50);
    const loser = people[answers.findIndex((r) => r.status === 409)]!;
    assert.deepEqual(await loser.all("/me/enrollments"), [], "no discount, but enrolled for the full price without being asked");
    const slowest = Math.max(...answers.map((r) => r.ms));
    assert.ok(slowest < 5000, `the slowest of 200 waited ${Math.round(slowest)} ms`);
  });

  it("M7: one person who clicks 20 times is enrolled once, and uses one coupon", async () => {
    const [c, who] = [await newCoupon({ max_redemptions: 5 }), await newPerson()];
    const results = await burst(20, () => enroll(who, p.course.id, c.code));
    assert.deepEqual(statusCounts(results), { "201": 1, "409": 19 });
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "already_enrolled");
    assert.equal((await who.all("/me/enrollments")).length, 1);
    assert.equal((await read(c)).redeemed, 1, "a click that failed used up a coupon");
  });

  it("M7: whoever cancels gives one use back, and not ten", async () => {
    const c = await newCoupon({ max_redemptions: 2 });
    const [a, b, next, last] = await crowd(4);
    const mine = ok(await enroll(a!, p.course.id, c.code), 201);
    ok(await enroll(b!, p.course.id, c.code), 201);
    expectProblem(await enroll(next!, p.course.id, c.code), 409, "coupon_exhausted");
    expectStatus(await b!.delete(`/enrollments/${mine.id}`), 404);
    assert.deepEqual(statusCounts(await burst(10, () => a!.delete(`/enrollments/${mine.id}`))), { "204": 10 });
    assert.equal((await read(c)).redeemed, 1);
    ok(await enroll(next!, p.course.id, c.code), 201);
    expectProblem(await enroll(last!, p.course.id, c.code), 409, "coupon_exhausted");
    const [old] = await a!.all<Enrollment>("/me/enrollments");
    assert.deepEqual([old!.status, Boolean(old!.cancelled_at)], ["cancelled", true]);
    ok(await enroll(a!, p.course.id), 201); // and they may come back, for the full price
    assert.equal((await a!.all("/me/enrollments")).length, 2);
  });

  it("M7: the limit holds while the instructor changes it", async () => {
    const c = await newCoupon({ max_redemptions: 30 });
    const people = await crowd(24);
    const [results, changes] = await Promise.all([
      burst(24, (i) => enroll(people[i]!, p.course.id, c.code)),
      burst(10, () => p.teacher.patch<Coupon>(`/coupons/${c.id}`, { max_redemptions: 10 })),
    ]);
    const end = await read(c);
    const winners = statusCounts(results)["201"] ?? 0;
    assert.equal(end.redeemed, winners);
    assert.ok(end.redeemed <= end.max_redemptions, `${end.redeemed} of ${end.max_redemptions}`);
    for (const r of changes) if (r.status === "fulfilled" && r.value.status !== 200) expectProblem(r.value, 409, "limit_below_redeemed");
    if (winners > 1) expectProblem(await p.teacher.patch(`/coupons/${c.id}`, { max_redemptions: winners - 1 }), 409, "limit_below_redeemed");
    assert.equal(ok(await p.teacher.patch<Coupon>(`/coupons/${c.id}`, { max_redemptions: winners + 1 })).max_redemptions, winners + 1);
    ok(await enroll(await newPerson(), p.course.id, c.code), 201);
  });
});

describe("cancelling", () => {
  it("M7: ends with the refund period", { timeout: (REFUND + 40) * 1000 }, async () => {
    const who = await newPerson();
    const e = ok(await enroll(who, p.course.id), 201);
    assert.ok(Math.abs(Date.parse(e.refundable_until) - Date.parse(e.created_at) - REFUND * 1000) < 1500);
    await sleep((REFUND + 1) * 1000);
    expectProblem(await who.delete(`/enrollments/${e.id}`), 409, "refund_period_over");
  });
});
