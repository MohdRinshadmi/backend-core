/** Milestone M5: renewals that happen exactly once. The plans here have the interval `day`, and a "day" lasts BILLING_DAY_SECONDS. */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { after, before, describe, it } from "node:test";
import { promisify } from "node:util";
import { expectProblem, expectStatus, requireService, sleep, waitFor } from "../../tools/acceptance-kit.ts";
import {
  booking, DAY_MS, DUNNING_MS, expectNoGaps, invoices, membership, mustBook, newClass, newGym, newMember, newPlan, passMembers, startProvider, subscribe, subscription,
  subscriptionBecomes, book, type Gym, type Invoice, type Outcome, type Plan, type Provider,
} from "./helpers.ts";

const run = promisify(exec);
let provider: Provider;
let g: Gym;
let daily: Plan;
before(async () => { await requireService(); provider = await startProvider(); g = await newGym(); daily = await newPlan(g, "day", 500); });
after(() => provider?.close());

const SLACK = 20_000;
/** A member with an active daily plan. The first payment works, and then come the outcomes for the renewals. */
async function activeMember(...renewals: Outcome[]) {
  const m = await newMember(g);
  const card = provider.card("ok", ...renewals);
  const { id } = await subscribe(m, daily, card);
  await subscriptionBecomes(m.browser, id, "active");
  const list = () => invoices(m.browser, id);
  const invoiceNo = (n: number, status: Invoice["status"], timeoutMs = n * DAY_MS + SLACK) =>
    waitFor(async () => { const inv = (await list())[n - 1]; return inv?.status === status && inv; }, { timeoutMs, intervalMs: 200, what: `invoice ${n} to be ${status}. Are the scheduler and the worker running?` });
  return { m, card, id, list, invoiceNo };
}

describe("renewals", () => {
  it("M5: charge each period once, without a gap", { timeout: 120_000 }, async () => {
    const people = await Promise.all(Array.from({ length: 8 }, () => activeMember("ok")));
    await Promise.all(people.map((p) => p.invoiceNo(4, "paid")));
    for (const p of people) {
      expectStatus(await p.m.browser.post(`/subscriptions/${p.id}/cancel`), 200);
      const list = await p.list();
      expectNoGaps(list);
      for (const inv of list) assert.equal(Date.parse(inv.period_end) - Date.parse(inv.period_start), DAY_MS, "each period of a daily plan has the same length");
      const paid = list.filter((i) => i.status === "paid");
      assert.ok(provider.payments(p.card).length >= paid.length && provider.payments(p.card).length <= list.length + 1, `${list.length} invoices, but ${provider.payments(p.card).length} payments`);
      for (const inv of paid) assert.equal(inv.attempts.length, 1);
      const ids = list.flatMap((i) => i.attempts.map((a) => a.payment_id)).filter((x) => x !== null);
      assert.equal(new Set(ids).size, ids.length, "one payment belongs to two attempts");
    }
  });

  it("M5: stop after a cancellation, and the paid time is not lost", { timeout: 60_000 }, async () => {
    const { m, card, id, list } = await activeMember("ok");
    const res = await m.browser.post(`/subscriptions/${id}/cancel`);
    expectStatus(res, 200);
    const end = Date.parse(res.body.current_period_end);
    const s = await subscriptionBecomes(m.browser, id, "cancelled", DAY_MS + SLACK);
    assert.equal(s.cancelled_reason, "requested");
    assert.ok(Date.parse(s.cancelled_at!) >= end, "the subscription ended before the paid period was over");
    await sleep(DAY_MS + 1000);
    assert.equal(provider.payments(card).length, (await list()).length);
    assert.ok((await list()).every((i) => i.status === "paid"));
    expectProblem(await m.browser.post(`/subscriptions/${id}/resume`), 409, "subscription_cancelled");
  });

  it("M5: catch up after all workers were off", { timeout: 180_000 }, async (t) => {
    const [stop, start] = [process.env.WORKERS_STOP_CMD, process.env.WORKERS_START_CMD];
    if (!stop || !start) return t.skip("WORKERS_STOP_CMD and WORKERS_START_CMD are not set");
    const { m, card, id, list } = await activeMember("ok");
    await run(stop, { timeout: 60_000 });
    try { await sleep(3 * DAY_MS); } finally { await run(start, { timeout: 60_000 }); }
    const caughtUp = await waitFor(async () => {
      const l = await list();
      return l.length >= 4 && l.at(-1)!.status === "paid" && Date.parse(l.at(-1)!.period_end) > Date.now() && l;
    }, { timeoutMs: 60_000, intervalMs: 300, what: "the missed periods to be charged" });
    expectStatus(await m.browser.post(`/subscriptions/${id}/cancel`), 200);
    expectNoGaps(caughtUp);
    assert.ok(caughtUp.every((i) => i.status === "paid" && i.attempts.length === 1));
    assert.ok(provider.payments(card).length <= (await list()).length + 1);
  });
});

describe("failed renewals", () => {
  it("M5: are tried again after a pause", { timeout: 90_000 }, async () => {
    const { m, id, invoiceNo } = await activeMember("declined", "ok");
    const late = await subscriptionBecomes(m.browser, id, "past_due", DAY_MS + SLACK);
    assert.ok(late.next_payment_attempt_at, "next_payment_attempt_at should show when it is tried again");
    assert.deepEqual(await membership(m).then((x) => [x.can_enter, x.can_book]), [true, false]);
    const c = await newClass(g, 5);
    expectProblem(await book(m, c.id), 403, "membership_past_due");
    const paid = await invoiceNo(2, "paid");
    expectStatus(await m.browser.post(`/subscriptions/${id}/cancel`), 200);
    assert.deepEqual(paid.attempts.map((a) => [a.status, a.failure_code]), [["failed", "insufficient_funds"], ["succeeded", null]]);
    assert.ok(Date.parse(paid.attempts[1]!.at) - Date.parse(paid.attempts[0]!.at) >= DUNNING_MS[0]! - 500, "the second attempt came too early");
    assert.equal(Date.parse(paid.period_end) - Date.parse(paid.period_start), DAY_MS, "a late payment must not move the periods");
  });

  it("M5: end the membership after the last attempt", { timeout: 120_000 }, async () => {
    const { m, card, id, list } = await activeMember("declined");
    const total = DUNNING_MS.reduce((a, b) => a + b, 0);
    const s = await subscriptionBecomes(m.browser, id, "cancelled", DAY_MS + total + SLACK);
    assert.deepEqual([s.cancelled_reason, s.next_payment_attempt_at], ["payment_failed", null]);
    const invoicesNow = await list();
    assert.deepEqual(invoicesNow.map((i) => i.status), ["paid", "uncollectible"], "no new invoice while one is open");
    assert.equal(invoicesNow[1]!.attempts.length, 1 + DUNNING_MS.length);
    await sleep(DAY_MS + 1000);
    assert.equal(provider.posts(card).length, 2 + DUNNING_MS.length, "somebody without a membership was charged");
    assert.equal((await membership(m)).can_enter, false);
  });

  it("M5: are paid at once with a new card", { timeout: 90_000 }, async () => {
    const { m, id, list } = await activeMember("declined");
    await subscriptionBecomes(m.browser, id, "past_due", DAY_MS + SLACK);
    const card = provider.card("ok");
    // 409: exactly now, a payment with the old card is not decided.
    const res = await waitFor(async () => { const r = await m.browser.put(`/subscriptions/${id}/payment-method`, { payment_method_token: card }); if (r.status !== 409) return r; expectProblem(r, 409, "payment_pending"); return false; }, { intervalMs: 50 });
    expectStatus(res, 200);
    await subscriptionBecomes(m.browser, id, "active");
    expectStatus(await m.browser.post(`/subscriptions/${id}/cancel`), 200);
    assert.equal((await list())[1]!.status, "paid");
    assert.ok(provider.payments(card).length >= 1);
  });

  it("M5: are not tried again if the member cancels", { timeout: 90_000 }, async () => {
    const { m, card, id } = await activeMember("declined");
    await subscriptionBecomes(m.browser, id, "past_due", DAY_MS + SLACK);
    const res = await m.browser.post(`/subscriptions/${id}/cancel`);
    expectStatus(res, 200);
    assert.deepEqual([res.body.status, res.body.cancelled_reason], ["cancelled", "requested"]);
    await sleep(500); // an attempt that had already started may still arrive
    const count = provider.posts(card).length;
    await sleep(DAY_MS + DUNNING_MS[0]!);
    assert.equal(provider.posts(card).length, count);
  });

  it("M5: never start a second payment while the first is undecided", { timeout: 120_000 }, async () => {
    const { m, card, id, list, invoiceNo } = await activeMember("silent", "ok");
    await waitFor(() => provider.payments(card).length === 2, { timeoutMs: DAY_MS + SLACK, what: "the renewal" });
    await sleep(Math.max(2 * DAY_MS, 2 * DUNNING_MS[0]!) + 2000);
    assert.equal(provider.payments(card).length, 2, "both payments could succeed, and the member pays twice");
    assert.equal((await list()).length, 2);
    provider.payments(card)[1]!.status = "succeeded"; // the service asks the provider and finds it
    await invoiceNo(2, "paid", 60_000);
    await waitFor(async () => (await list()).length >= 3, { timeoutMs: 30_000, what: "the next period" });
    expectStatus(await m.browser.post(`/subscriptions/${id}/cancel`), 200);
    expectNoGaps(await list());
  });

  it("M6: give the places of a lost member to the people who wait", { timeout: 120_000 }, async () => {
    const { m, id } = await activeMember("declined");
    const [next] = await passMembers(g, 1);
    const c = await newClass(g, 1);
    const seat = await mustBook(m, c.id, "booked");
    const waiting = await mustBook(next!, c.id, "waitlisted");
    await subscriptionBecomes(m.browser, id, "cancelled", DAY_MS + DUNNING_MS.reduce((a, b) => a + b, 0) + SLACK);
    await waitFor(async () => (await booking(next!.browser, waiting.id)).status === "booked", { what: "the place to be free after the membership ended" });
    assert.equal((await booking(m.browser, seat.id)).status, "cancelled");
    assert.equal((await subscription(m.browser, id)).cancelled_reason, "payment_failed");
  });
});
