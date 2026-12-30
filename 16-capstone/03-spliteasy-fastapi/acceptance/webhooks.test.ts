/** Milestone M5: messages that may be forged, repeated, late, early or lost. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { burst, expectProblem, expectStatus, newWebhookSecret, nowSec, requireService, signWebhook, sleep, statusCounts, uniq } from "../../tools/acceptance-kit.ts";
import {
  balancesOf, debt, eventBody, ledgerOf, sendEvent, settle, settlement, settlementBecomes, startProvider, trySettle, uniqAmount, WEBHOOK_SECRETS,
  type Provider, type Session, type Settlement,
} from "./helpers.ts";

let provider: Provider;
before(async () => { await requireService(); provider = await startProvider(); });
after(() => provider?.close());

async function pendingPayment() {
  const amount = uniqAmount();
  const { id, lender, debtor } = await debt(amount);
  const s = await settle(debtor, lender, id, amount, "card");
  return { id, lender, debtor, amount, s, payment: provider.payment(s.id) };
}
const types = async (who: Session, id: string) => (await ledgerOf(who, id)).map((e) => e.type);

/** Sends a valid event for another payment and waits for its effect. Then everything sent before has been handled, too. */
async function settled(): Promise<void> {
  const p = await pendingPayment();
  expectStatus(await sendEvent(eventBody("payment.succeeded", p.payment)), 200);
  await settlementBecomes(p.debtor, p.s, "succeeded");
  await sleep(300);
}
async function unchanged(who: Session, s: Settlement, status: Settlement["status"], entries: string[]): Promise<void> {
  await settled();
  assert.equal((await settlement(who, s)).status, status);
  assert.deepEqual(await types(who, s.group_id), entries);
}

describe("events", () => {
  it("settle the debt after a payment", async () => {
    const { id, debtor, s, payment } = await pendingPayment();
    expectStatus(await sendEvent(eventBody("payment.succeeded", payment)), 200);
    await settlementBecomes(debtor, s, "succeeded");
    assert.equal((await balancesOf(debtor, id)).of(debtor), 0);
    assert.deepEqual(await types(debtor, id), ["expense", "settlement"]);
  });

  it("leave the debt after a failed payment", async () => {
    const { id, debtor, amount, s, payment } = await pendingPayment();
    expectStatus(await sendEvent(eventBody("payment.failed", payment)), 200);
    await settlementBecomes(debtor, s, "failed");
    assert.equal((await balancesOf(debtor, id)).of(debtor), -amount);
    assert.deepEqual(await types(debtor, id), ["expense"]);
  });

  it("bring the debt back after a refund", async () => {
    const { id, debtor, amount, s, payment } = await pendingPayment();
    expectStatus(await sendEvent(eventBody("payment.succeeded", payment)), 200);
    await settlementBecomes(debtor, s, "succeeded");
    expectStatus(await sendEvent(eventBody("payment.refunded", payment)), 200);
    await settlementBecomes(debtor, s, "refunded");
    assert.equal((await balancesOf(debtor, id)).of(debtor), -amount);
    assert.deepEqual(await types(debtor, id), ["expense", "settlement", "settlement_refund"]);
  });
});

describe("repeated and disordered events", () => {
  it("count once, however often they arrive", async () => {
    const { id, debtor, s, payment } = await pendingPayment();
    const body = eventBody("payment.succeeded", payment);
    const eventId = uniq("msg");
    assert.deepEqual(statusCounts(await burst(10, () => sendEvent(body, { id: eventId }))), { "200": 10 });
    assert.deepEqual(statusCounts(await burst(5, () => sendEvent(body))), { "200": 5 }); // new IDs, the same news
    await settlementBecomes(debtor, s, "succeeded");
    await unchanged(debtor, s, "succeeded", ["expense", "settlement"]);
    assert.equal((await balancesOf(debtor, id)).of(debtor), 0);
  });

  it("may arrive in the wrong order", async () => {
    const { id, debtor, amount, s, payment } = await pendingPayment();
    expectStatus(await sendEvent(eventBody("payment.refunded", payment)), 200);
    await settlementBecomes(debtor, s, "refunded");
    expectStatus(await sendEvent(eventBody("payment.succeeded", payment)), 200);
    await unchanged(debtor, s, "refunded", ["expense"]);
    assert.equal((await balancesOf(debtor, id)).of(debtor), -amount);
  });

  it("may arrive before the provider has answered our own request", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    let early = 0;
    provider.on(amount, async (payment) => { early = (await sendEvent(eventBody("payment.succeeded", payment))).status; return undefined; });
    const res = await trySettle(debtor, lender, id, amount, "card");
    expectStatus(res, 201);
    assert.equal(early, 200, "the event arrived while the settlement was being created. Do you hold a lock during the call?");
    await settlementBecomes(debtor, res.body, "succeeded");
    assert.deepEqual(await types(debtor, id), ["expense", "settlement"]);
  });
});

describe("signatures", () => {
  it("are checked before anything else", async () => {
    const { debtor, s, payment } = await pendingPayment();
    const body = eventBody("payment.succeeded", payment);
    const refused = async (what: string, res: Awaited<ReturnType<typeof sendEvent>>) => { assert.equal(res.status, 401, what); expectProblem(res, 401, "invalid_signature"); };
    await refused("a foreign secret", await sendEvent(body, { secret: newWebhookSecret() }));
    await refused("a changed body", await sendEvent(body.replace("succeeded", "refunded"), { headers: { "webhook-signature": signWebhook(WEBHOOK_SECRETS[0]!, "msg", nowSec(), body), "webhook-id": "msg" } }));
    await refused("a changed ID", await sendEvent(body, { headers: { "webhook-id": uniq("other") } }));
    await refused("an old event", await sendEvent(body, { timestamp: nowSec() - 310 }));
    await refused("an event from the future", await sendEvent(body, { timestamp: nowSec() + 310 }));
    await refused("no signature", await sendEvent(body, { headers: { "webhook-signature": "" } }));
    await refused("nonsense", await sendEvent(body, { headers: { "webhook-signature": "v1,not-base64 v2,abc x" } }));
    await refused("a timestamp that is no number", await sendEvent(body, { headers: { "webhook-timestamp": "now" } }));
    await refused("broken JSON without a valid signature", await sendEvent("{", { secret: newWebhookSecret() }));
    expectProblem(await sendEvent("{"), 400, "malformed_json");
    await unchanged(debtor, s, "pending", ["expense"]);
  });

  it("cover the raw bytes, not the parsed JSON", async () => {
    const { debtor, s, payment } = await pendingPayment();
    const body = `{ "data" : ${JSON.stringify({ reference: payment.reference, payment_id: payment.id, currency: "EUR", note: "caf\\u00e9 é", amount_minor: payment.amount_minor }, null, 3)},\n "type":"payment.succeeded", "timestamp":"2027-01-01T00:00:00Z" }`;
    expectStatus(await sendEvent(body), 200);
    await settlementBecomes(debtor, s, "succeeded");
  });

  it("may use the old or the new secret while it is being replaced", async (t) => {
    if (WEBHOOK_SECRETS.length < 2) return t.skip("PAYMENT_WEBHOOK_SECRETS has only one secret");
    const second = await pendingPayment();
    expectStatus(await sendEvent(eventBody("payment.succeeded", second.payment), { secret: WEBHOOK_SECRETS[1]! }), 200);
    await settlementBecomes(second.debtor, second.s, "succeeded");
    const both = await pendingPayment();
    const body = eventBody("payment.succeeded", both.payment);
    const [id, ts] = [uniq("msg"), nowSec()];
    const signature = [newWebhookSecret(), WEBHOOK_SECRETS[1]!].map((secret) => signWebhook(secret, id, ts, body)).join(" ");
    expectStatus(await sendEvent(body, { id, timestamp: ts, headers: { "webhook-signature": signature } }), 200);
    await settlementBecomes(both.debtor, both.s, "succeeded");
  });
});

describe("strange but signed events", () => {
  it("are accepted and change nothing", async () => {
    const { debtor, amount, s, payment } = await pendingPayment();
    for (const body of [
      eventBody("payment.succeeded", payment, { amount_minor: amount - 1 }),
      eventBody("payment.succeeded", payment, { currency: "USD" }),
      eventBody("payment.succeeded", payment, { reference: "somebody-elses-reference" }),
      eventBody("customer.birthday", payment),
    ]) expectStatus(await sendEvent(body), 200);
    await unchanged(debtor, s, "pending", ["expense"]);
  });
});

describe("a lost event", () => {
  it("is found by asking the provider", async (t) => {
    if (!process.env.RECONCILE_AFTER_SECONDS) return t.skip("RECONCILE_AFTER_SECONDS is not set. Use the same small value as for your service, for example 5");
    const { debtor, s, payment } = await pendingPayment();
    payment.status = "succeeded"; // the customer has paid, but the webhook never arrives
    await settlementBecomes(debtor, s, "succeeded", (Number(process.env.RECONCILE_AFTER_SECONDS) + 25) * 1000);
    assert.deepEqual(await types(debtor, s.group_id), ["expense", "settlement"]);
  });
});
