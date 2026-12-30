/** Milestone M4: messages about money that may be forged, repeated, late, early or lost. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { burst, expectProblem, expectStatus, newWebhookSecret, nowSec, requireService, signWebhook, sleep, statusCounts, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import {
  eventBody, invoices, newGym, newMember, newPlan, RECONCILE_MS, sendEvent, startProvider, subscribe, subscription, subscriptionBecomes, WEBHOOK_SECRETS,
  type Gym, type Member, type Plan, type Provider, type Subscription,
} from "./helpers.ts";

let provider: Provider;
let g: Gym;
let plan: Plan;
before(async () => { await requireService(); provider = await startProvider(); g = await newGym(); plan = await newPlan(g); });
after(() => provider?.close());

/** A subscription whose first payment is not decided yet. The test sends the events itself. */
async function undecided() {
  const m = await newMember(g);
  const card = provider.card("silent");
  const s = await subscribe(m, plan, card);
  const payment = await waitFor(() => provider.payments(card)[0], { what: "the payment at the provider" });
  return { m, s, card, payment };
}
const invoiceStatus = async (m: Member, s: Subscription) => (await invoices(m.browser, s.id)).map((i) => i.status);
/** Handles one more valid event from start to end. Then everything sent before has been handled, too. */
async function settled(): Promise<void> {
  const x = await undecided();
  expectStatus(await sendEvent(eventBody("payment.succeeded", x.payment)), 200);
  await subscriptionBecomes(x.m.browser, x.s.id, "active");
  await sleep(300);
}

describe("events", () => {
  it("M4: count once, however often they arrive", async () => {
    const { m, s, payment } = await undecided();
    const body = eventBody("payment.succeeded", payment);
    const id = uniq("msg");
    assert.deepEqual(statusCounts(await burst(10, () => sendEvent(body, { id }))), { "200": 10 });
    assert.deepEqual(statusCounts(await burst(5, () => sendEvent(body))), { "200": 5 }); // new IDs, the same news
    await settled();
    assert.equal((await subscription(m.browser, s.id)).status, "active");
    const list = await invoices(m.browser, s.id);
    assert.deepEqual(list.map((i) => [i.status, i.attempts.length]), [["paid", 1]]);
  });

  it("M4: may contradict each other, and the first decision counts", async () => {
    const [a, b] = await Promise.all([undecided(), undecided()]);
    for (const type of ["payment.succeeded", "payment.failed"]) expectStatus(await sendEvent(eventBody(type, a.payment)), 200);
    for (const type of ["payment.failed", "payment.succeeded"]) expectStatus(await sendEvent(eventBody(type, b.payment)), 200);
    await settled();
    assert.equal((await subscription(a.m.browser, a.s.id)).status, "active");
    assert.equal((await subscription(b.m.browser, b.s.id)).status, "cancelled");
    assert.deepEqual([await invoiceStatus(a.m, a.s), await invoiceStatus(b.m, b.s)], [["paid"], ["uncollectible"]]);
  });

  it("M4: a refund ends the membership, also if it arrives before the payment", async () => {
    for (const types of [["payment.succeeded", "payment.refunded"], ["payment.refunded", "payment.succeeded"]]) {
      const { m, s, payment } = await undecided();
      for (const type of types) expectStatus(await sendEvent(eventBody(type, payment)), 200);
      await settled();
      const now = await subscription(m.browser, s.id);
      assert.deepEqual([now.status, now.cancelled_reason, await invoiceStatus(m, s)], ["cancelled", "refunded", ["refunded"]], types.join(", then "));
    }
  });

  it("M4: may arrive before the provider has answered our own request", async () => {
    const m = await newMember(g);
    const started = Date.now();
    const s = await subscribe(m, plan, provider.card("early"));
    assert.ok(Date.now() - started < 5000, "the event was refused or blocked while the subscription was being created. Do you hold a lock during the call?");
    await subscriptionBecomes(m.browser, s.id, "active");
  });

  it("M4: change nothing if they are strange, although they are signed", async () => {
    const { m, s, payment } = await undecided();
    for (const body of [
      eventBody("payment.succeeded", payment, { amount_minor: payment.amount_minor - 1 }),
      eventBody("payment.succeeded", payment, { currency: "USD" }),
      eventBody("payment.succeeded", payment, { reference: "somebody-elses-reference" }),
      eventBody("customer.birthday", payment),
    ]) expectStatus(await sendEvent(body), 200);
    await settled();
    assert.equal((await subscription(m.browser, s.id)).status, "pending");
  });

  it("M4: are not needed: a lost one is found by asking the provider", { timeout: RECONCILE_MS + 60_000 }, async () => {
    const { m, s, payment } = await undecided();
    payment.status = "succeeded"; // the money is there, but the webhook never arrives
    await subscriptionBecomes(m.browser, s.id, "active", RECONCILE_MS + 25_000);
  });
});

describe("signatures", () => {
  it("M4: are checked before anything else", async () => {
    const { m, s, payment } = await undecided();
    const body = eventBody("payment.succeeded", payment);
    const refused = async (what: string, res: Awaited<ReturnType<typeof sendEvent>>) => { assert.equal(res.status, 401, what); expectProblem(res, 401, "invalid_signature"); };
    await refused("a foreign secret", await sendEvent(body, { secret: newWebhookSecret() }));
    await refused("a changed body", await sendEvent(body.replace("succeeded", "refunded"), { headers: { "webhook-id": "msg", "webhook-signature": signWebhook(WEBHOOK_SECRETS[0]!, "msg", nowSec(), body) } }));
    await refused("a changed ID", await sendEvent(body, { headers: { "webhook-id": uniq("other") } }));
    await refused("an old event", await sendEvent(body, { timestamp: nowSec() - 310 }));
    await refused("an event from the future", await sendEvent(body, { timestamp: nowSec() + 310 }));
    await refused("no signature", await sendEvent(body, { headers: { "webhook-signature": "" } }));
    await refused("nonsense", await sendEvent(body, { headers: { "webhook-signature": "v1,not-base64 v2,abc x" } }));
    await refused("broken JSON without a valid signature", await sendEvent("{", { secret: newWebhookSecret() }));
    expectProblem(await sendEvent("{"), 400, "malformed_json");
    await settled();
    assert.equal((await subscription(m.browser, s.id)).status, "pending");
  });

  it("M4: cover the raw bytes, not the parsed JSON", async () => {
    const { m, s, payment } = await undecided();
    const data = JSON.stringify({ reference: payment.reference, payment_id: payment.id, currency: "EUR", note: "caf\\u00e9 é", amount_minor: payment.amount_minor }, null, 3);
    expectStatus(await sendEvent(`{ "data" : ${data},\n "type":"payment.succeeded", "timestamp":"2027-01-01T00:00:00Z" }`), 200);
    await subscriptionBecomes(m.browser, s.id, "active");
  });

  it("M4: may use the old or the new secret while it is being replaced", async (t) => {
    if (WEBHOOK_SECRETS.length < 2) return t.skip("PAYMENT_WEBHOOK_SECRETS has only one secret");
    const { m, s, payment } = await undecided();
    expectStatus(await sendEvent(eventBody("payment.succeeded", payment), { secret: WEBHOOK_SECRETS[1]! }), 200);
    await subscriptionBecomes(m.browser, s.id, "active");
  });
});
