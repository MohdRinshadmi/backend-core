/** Milestone M3: plans, dates and the first payment. The tests marked M4 and M5 need later parts. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  expectFields, INVOICE_FIELDS, invoices, membership, newGym, newMember, newPlan, PAYMENT_API_KEY, planInput, startProvider, statuses, subscribe, subscription,
  subscriptionBecomes, SUBSCRIPTION_FIELDS, together, trySubscribe, type Gym, type Plan, type Provider,
} from "./helpers.ts";

let provider: Provider;
let g: Gym;
let monthly: Plan;
before(async () => { await requireService(); provider = await startProvider(); g = await newGym(); monthly = await newPlan(g); });
after(() => provider?.close());

/** All payments with this card, a moment after the first one. The service may call the provider shortly after its answer. */
const charged = async (card: string) => { await waitFor(() => provider.payments(card).length > 0, { what: "a payment at the provider" }); await sleep(500); return provider.payments(card); };
const dates = async (planId: string, query: string) => api.get<{ time_zone: string; data: { due_on: string; due_at: string }[] }>(`/plans/${planId}/billing-dates?${query}`);

describe("plans", () => {
  it("M3: are made by staff, seen by everybody, and archived without a loss", async () => {
    const own = await newGym();
    const plan = await newPlan(own, "month", 1999);
    expectFields(plan, "id gym_id name price interval created_at");
    assert.deepEqual(plan.price, { amount_minor: 1999, currency: "EUR" });
    const listed = () => collectPages<Plan>(`/gyms/${own.gym.id}/plans`).then((l) => l.map((p) => p.id));
    assert.deepEqual(await listed(), [plan.id]);
    const member = await newMember(own);
    expectProblem(await member.browser.post("/plans", planInput()), 403, "insufficient_role");
    expectProblem(await g.staff.delete(`/plans/${plan.id}`), 404, "not_found");
    expectStatus(await own.staff.delete(`/plans/${plan.id}`), 204);
    assert.deepEqual(await listed(), []);
    expectProblem(await trySubscribe(member, plan.id, provider.card("ok")), 409, "plan_archived");
  });

  it("M3: have exact prices", async () => {
    const bad = (price: object) => g.staff.post("/plans", { ...planInput(), price });
    expectInvalid(await bad({ amount_minor: 19.99, currency: "EUR" }), "price.amount_minor");
    expectInvalid(await bad({ amount_minor: 0, currency: "euro" }), "price.amount_minor", "price.currency");
  });
});

describe("billing dates", () => {
  it("M3: go back to the original day after a short month", async () => {
    const res = await dates(monthly.id, "start_on=2028-01-31&count=4");
    expectStatus(res, 200);
    assert.equal(res.body.time_zone, "Europe/Berlin");
    assert.deepEqual(res.body.data.map((d) => d.due_on), ["2028-02-29", "2028-03-31", "2028-04-30", "2028-05-31"]);
    assert.deepEqual((await dates(monthly.id, "start_on=2027-01-30&count=2")).body.data.map((d) => d.due_on), ["2027-02-28", "2027-03-30"]);
    assert.equal((await dates(monthly.id, "start_on=2027-01-15")).body.data.length, 12);
  });

  it("M3: are at six in the morning, where the gym is, in summer and in winter", async () => {
    const cases: [zone: string, start: string, due: string[]][] = [
      ["Europe/Berlin", "2028-01-31", ["2028-02-29T05:00:00Z", "2028-03-31T04:00:00Z"]],
      ["America/New_York", "2027-02-14", ["2027-03-14T10:00:00Z"]], // the clocks change in this night
      ["America/New_York", "2027-10-07", ["2027-11-07T11:00:00Z"]], // and in this one
      ["Pacific/Auckland", "2027-03-04", ["2027-04-03T18:00:00Z"]], // the day before, in UTC
      ["Asia/Kathmandu", "2027-12-31", ["2028-01-31T00:15:00Z", "2028-02-29T00:15:00Z"]],
    ];
    await Promise.all(cases.map(async ([zone, start, due]) => {
      const plan = await newPlan(await newGym(zone));
      const res = await dates(plan.id, `start_on=${start}&count=${due.length}`);
      expectStatus(res, 200);
      assert.deepEqual(res.body.data.map((d) => Date.parse(d.due_at)), due.map((d) => Date.parse(d)), `${zone} from ${start}: ${JSON.stringify(res.body.data)}`);
    }));
  });

  it("M3: check the input", async () => {
    expectInvalid(await dates(monthly.id, "start_on=2027-02-30&count=37"), "start_on", "count");
    expectProblem(await dates((await newPlan(g, "day")).id, "start_on=2027-01-01"), 409, "wrong_interval");
    expectProblem(await dates("no-such-plan", "start_on=2027-01-01"), 404, "not_found");
  });
});

describe("buying", () => {
  it("M3: charges the card once and shows what it is waiting for", async () => {
    const m = await newMember(g);
    const card = provider.card("silent");
    const s = await subscribe(m, monthly, card);
    expectFields(s, SUBSCRIPTION_FIELDS);
    assert.deepEqual([s.status, s.member_id, s.cancel_at_period_end, s.cancelled_reason, s.plan.id], ["pending", m.user.id, false, null, monthly.id]);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: g.gym.time_zone }).format(new Date(s.current_period_start));
    assert.equal(Date.parse(s.current_period_end), Date.parse((await dates(monthly.id, `start_on=${today}&count=1`)).body.data[0]!.due_at));

    await charged(card);
    const [invoice, ...more] = await invoices(m.browser, s.id);
    assert.equal(more.length, 0);
    expectFields(invoice, INVOICE_FIELDS);
    assert.deepEqual([invoice!.status, invoice!.amount, invoice!.attempts.length, invoice!.paid_at], ["open", monthly.price, 1, null]);
    const posts = provider.posts(card);
    assert.equal(posts.length, 1);
    assert.equal(posts[0]!.headers.authorization, `Bearer ${PAYMENT_API_KEY}`);
    assert.deepEqual([posts[0]!.json.amount_minor, posts[0]!.json.currency], [2990, "EUR"]);
    assert.deepEqual([(await membership(m)).can_enter, (await membership(m)).can_book], [false, false]);
    expectProblem(await m.browser.post(`/subscriptions/${s.id}/cancel`), 409, "payment_pending");
  });

  it("M3: allows one membership for each person, also after a double click", async () => {
    const m = await newMember(g);
    const card = provider.card("silent");
    const answers = await together(10, () => trySubscribe(m, monthly.id, card));
    assert.deepEqual(statuses(answers), { 201: 1, 409: 9 });
    for (const a of answers) if (a.status === 409) expectProblem(a, 409, "already_subscribed");
    assert.equal((await charged(card)).length, 1, "the member was charged more than once");
  });

  it("M3: can be repeated with the same key", async () => {
    const m = await newMember(g);
    const card = provider.card("silent");
    expectProblem(await m.browser.post("/subscriptions", { plan_id: monthly.id, payment_method_token: card }), 400, "idempotency_key_required");
    const idempotencyKey = uniq("key");
    const first = await trySubscribe(m, monthly.id, card, { idempotencyKey });
    expectStatus(first, 201);
    const again = await trySubscribe(m, monthly.id, card, { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, first.body);
    expectProblem(await trySubscribe(m, monthly.id, provider.card("silent"), { idempotencyKey }), 422, "idempotency_key_reused");
    assert.equal((await charged(card)).length, 1);
  });

  it("M3: ends at once if the provider refuses the card", async () => {
    const m = await newMember(g);
    const res = await trySubscribe(m, monthly.id, provider.card("refused"));
    expectStatus(res, 201);
    const s = await subscriptionBecomes(m.browser, res.body.id, "cancelled");
    assert.equal(s.cancelled_reason, "payment_failed");
    const [invoice] = await invoices(m.browser, s.id);
    assert.deepEqual([invoice!.status, invoice!.attempts[0]!.failure_code], ["uncollectible", "card_declined"]);
    expectStatus(await trySubscribe(m, monthly.id, provider.card("silent")), 201); // and the member can try another card
  });

  it("M4: becomes active with the payment, and cancelled without it", async () => {
    const [rich, poor] = await Promise.all([newMember(g), newMember(g)]);
    const [a, b] = await Promise.all([subscribe(rich, monthly, provider.card("ok")), subscribe(poor, monthly, provider.card("declined"))]);
    await subscriptionBecomes(rich.browser, a.id, "active");
    assert.deepEqual(await membership(rich).then((x) => [x.can_enter, x.can_book, x.subscription?.id]), [true, true, a.id]);
    const [paid] = await invoices(rich.browser, a.id);
    assert.ok(paid!.status === "paid" && paid!.paid_at !== null);
    const ended = await subscriptionBecomes(poor.browser, b.id, "cancelled");
    assert.equal(ended.cancelled_reason, "payment_failed");
    assert.deepEqual(await membership(poor).then((x) => [x.can_enter, x.subscription]), [false, null]);
  });

  it("M4: pays once, although the answer of the provider got lost", async () => {
    const m = await newMember(g);
    const card = provider.card("lost");
    const s = await subscribe(m, monthly, card);
    await subscriptionBecomes(m.browser, s.id, "active", 30_000);
    assert.equal(provider.payments(card).length, 1);
    const keys = provider.posts(card).map((r) => r.headers["idempotency-key"]);
    assert.ok(keys.length >= 2 && new Set(keys).size === 1, `an unknown result must be repeated with the same key, got ${keys.join(", ")}`);
  });
});

describe("rights", () => {
  it("M3: belong to the member and to the staff of this gym", async () => {
    const [m, other, foreign] = await Promise.all([newMember(g), newMember(g), newGym()]);
    const s = await subscribe(m, monthly, provider.card("silent"));
    assert.equal((await subscription(g.staff, s.id)).id, s.id);
    for (const who of [other.browser, foreign.staff]) {
      for (const res of [await who.get(`/subscriptions/${s.id}`), await who.get(`/subscriptions/${s.id}/invoices`), await who.post(`/subscriptions/${s.id}/cancel`)]) expectProblem(res, 404, "not_found");
    }
    expectProblem(await g.staff.put(`/subscriptions/${s.id}/payment-method`, { payment_method_token: "pm_x" }), 403, "insufficient_role");
    expectProblem(await trySubscribe(m, "no-such-plan", "pm_x"), 404, "not_found");
    expectProblem(await g.staff.post("/subscriptions", { plan_id: monthly.id, payment_method_token: "pm_x" }, { idempotencyKey: uniq("key") }), 403, "insufficient_role");
    const list = await g.staff.get("/subscriptions?status=pending&limit=100");
    expectStatus(list, 200);
    assert.ok(list.body.data.some((x: { id: string }) => x.id === s.id));
    expectProblem(await m.browser.get("/subscriptions"), 403, "insufficient_role");
  });

  it("M4: allow to cancel at the end of the month, and to change one's mind", async () => {
    const m = await newMember(g);
    const s = await subscribe(m, monthly, provider.card("ok"));
    await subscriptionBecomes(m.browser, s.id, "active");
    for (let i = 0; i < 2; i++) {
      const res = await m.browser.post(`/subscriptions/${s.id}/cancel`);
      expectStatus(res, 200);
      assert.deepEqual([res.body.status, res.body.cancel_at_period_end], ["active", true]);
    }
    assert.equal((await membership(m)).can_book, true, "the month is paid, so it can be used until its end");
    const back = await m.browser.post(`/subscriptions/${s.id}/resume`);
    expectStatus(back, 200);
    assert.equal(back.body.cancel_at_period_end, false);
  });
});
