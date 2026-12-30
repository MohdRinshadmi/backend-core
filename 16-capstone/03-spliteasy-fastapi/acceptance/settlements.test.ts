/** Milestone M4: paying once, although everything can go wrong between three computers. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { burst, collectPages, expectInvalid, expectProblem, expectStatus, requireService, statusCounts, uniq } from "../../tools/acceptance-kit.ts";
import {
  addExpense, balancesOf, debt, equally, expectFields, expenseInput, ledgerOf, newGroup, newUser, SETTLEMENT_FIELDS, settle, startProvider, tryExpense, trySettle,
  uniqAmount, type Provider, type Session, type Settlement,
} from "./helpers.ts";

let provider: Provider;
before(async () => { await requireService(); provider = await startProvider(); });
after(() => provider?.close());
const list = (who: Session, id: string) => collectPages<Settlement>(`/groups/${id}/settlements`, { token: who.token });

describe("cash", () => {
  it("counts at once", async () => {
    const { id, lender, debtor } = await debt(1000);
    const res = await trySettle(debtor, lender, id, 400, "cash");
    expectStatus(res, 201);
    expectFields(res.body, SETTLEMENT_FIELDS);
    assert.ok(res.headers.get("location")?.endsWith(`/groups/${id}/settlements/${res.body.id}`));
    assert.deepEqual([res.body.status, res.body.checkout_url], ["succeeded", null]);
    const balances = await balancesOf(debtor, id);
    assert.deepEqual([balances.of(lender), balances.of(debtor)], [600, -600]);
    assert.deepEqual((await ledgerOf(debtor, id)).map((e) => e.type), ["expense", "settlement"]);
  });

  it("is entered by one of the two people, and only for a real debt", async () => {
    const { id, people } = await newGroup(3);
    const [alex, ben, cleo] = people as [Session, Session, Session];
    await addExpense(alex, id, 1000, equally(ben));
    expectProblem(await trySettle(ben, alex, id, 100, "cash", { by: cleo }), 403, "forbidden");
    expectStatus(await trySettle(ben, alex, id, 100, "cash", { by: alex }), 201);
    expectProblem(await trySettle(ben, alex, id, 901, "cash"), 409, "amount_exceeds_debt");
    expectProblem(await trySettle(alex, ben, id, 1, "cash"), 409, "amount_exceeds_debt"); // the wrong direction
    expectProblem(await trySettle(ben, cleo, id, 100, "cash"), 409, "amount_exceeds_debt"); // Cleo is owed nothing
    expectInvalid(await trySettle(ben, ben, id, 100, "cash"), "to_user_id");
    expectInvalid(await trySettle(ben, await newUser(), id, 100, "cash"), "to_user_id");
    expectProblem(await trySettle(ben, alex, id, 100, "cash", { fields: { amount: { amount_minor: 100, currency: "USD" } } }), 422, "currency_mismatch");
  });

  it("cannot settle a debt twice at the same moment", async () => {
    const { id, lender, debtor } = await debt(1000);
    const results = await burst(20, (i) => trySettle(debtor, lender, id, 1000, "cash", { by: i % 2 ? lender : debtor }));
    assert.deepEqual(statusCounts(results), { "201": 1, "409": 19 });
    assert.equal((await balancesOf(debtor, id)).of(debtor), 0);
  });
});

describe("Idempotency-Key", () => {
  it("is required, belongs to one request and one person, and replays the answer", async () => {
    const { id, lender, debtor } = await debt(1000);
    expectProblem(await trySettle(debtor, lender, id, 100, "cash", { idempotencyKey: undefined }), 400, "idempotency_key_required");
    const idempotencyKey = uniq("key");
    const first = await trySettle(debtor, lender, id, 100, "cash", { idempotencyKey });
    expectStatus(first, 201);
    const again = await trySettle(debtor, lender, id, 100, "cash", { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, first.body);
    expectProblem(await trySettle(debtor, lender, id, 200, "cash", { idempotencyKey }), 422, "idempotency_key_reused");
    expectStatus(await trySettle(debtor, lender, id, 100, "cash", { idempotencyKey, by: lender }), 201); // another caller, another payment
    assert.equal((await list(debtor, id)).length, 2);
  });

  it("creates one settlement from 20 parallel requests", async () => {
    const { id, lender, debtor } = await debt(1000);
    const idempotencyKey = uniq("key");
    const results = await burst(20, () => trySettle(debtor, lender, id, 100, "cash", { idempotencyKey }));
    for (const r of results) {
      assert.equal(r.status, "fulfilled");
      if (r.value.status !== 201) expectProblem(r.value, 409, "idempotency_request_in_progress");
    }
    assert.equal((await list(debtor, id)).length, 1);
    assert.equal((await balancesOf(debtor, id)).of(debtor), -900);
  });

  it("works for expenses, too", async () => {
    const { id, people } = await newGroup(2);
    const [alex, ben] = people as [Session, Session];
    const opts = { idempotencyKey: uniq("key") };
    const input = expenseInput(alex, 1000, equally(alex, ben));
    const [first, again] = [await tryExpense(alex, id, input, opts), await tryExpense(alex, id, input, opts)];
    expectStatus(first, 201);
    assert.deepEqual([again.status, again.body, again.headers.get("idempotent-replayed")], [201, first.body, "true"]);
    assert.equal((await ledgerOf(alex, id)).length, 1);
  });
});

describe("card payments", () => {
  it("are created at the provider and change nothing yet", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    expectProblem(await trySettle(debtor, lender, id, amount, "card", { by: lender }), 403, "forbidden"); // nobody charges somebody else's card
    const s = await settle(debtor, lender, id, amount, "card");
    const payment = provider.payment(s.id);
    assert.deepEqual([s.status, s.checkout_url], ["pending", payment.checkout_url]);
    const [post, ...more] = provider.posts(amount);
    assert.equal(more.length, 0);
    assert.deepEqual([post!.json.amount_minor, post!.json.currency, post!.json.reference], [amount, "EUR", s.id]);
    assert.ok(post!.headers["idempotency-key"], "without a key, a retry could charge twice");
    assert.equal((await balancesOf(debtor, id)).of(debtor), -amount);
    assert.equal((await ledgerOf(debtor, id)).length, 1);
  });

  it("survive a short problem at the provider", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    provider.on(amount, (_, attempt) => (attempt === 1 ? { status: 500 } : attempt === 2 ? { destroy: true } : undefined));
    const s = await settle(debtor, lender, id, amount, "card");
    assert.equal(s.checkout_url, provider.payment(s.id).checkout_url);
    const keys = new Set(provider.posts(amount).map((r) => r.headers["idempotency-key"]));
    assert.equal(keys.size, 1, "every attempt must use the same key");
  });

  it("continue after a long problem when the client tries again", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    provider.on(amount, () => ({ status: 503 }));
    const idempotencyKey = uniq("key");
    const failed = await trySettle(debtor, lender, id, amount, "card", { idempotencyKey });
    expectProblem(failed, 503, "payment_provider_unavailable");
    assert.ok(failed.ms < 11_000);
    provider.on(amount, () => undefined);
    const res = await trySettle(debtor, lender, id, amount, "card", { idempotencyKey });
    expectStatus(res, 201);
    const sent = provider.posts(amount);
    assert.equal(new Set(sent.map((r) => r.headers["idempotency-key"])).size, 1, "the provider saw two different payments");
    assert.deepEqual([...new Set(sent.map((r) => r.json.reference))], [res.body.id]);
    assert.deepEqual((await list(debtor, id)).map((s) => s.id), [res.body.id]);
  });

  it("do not wait for ever", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    provider.on(amount, () => ({ status: 201, json: {}, delayMs: 15_000 }));
    const res = await trySettle(debtor, lender, id, amount, "card");
    expectProblem(res, 503, "payment_provider_unavailable");
    assert.ok(res.ms < 11_000, `took ${(res.ms / 1000).toFixed(1)} s, the limit is 10 s`);
  });

  it("are not repeated when the provider says no", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    provider.on(amount, () => ({ status: 422, json: { error: "currency not supported" } }));
    expectProblem(await trySettle(debtor, lender, id, amount, "card"), 422, "payment_rejected");
    assert.equal(provider.posts(amount).length, 1);
    assert.deepEqual((await list(debtor, id)).map((s) => s.status), ["failed"]);
  });

  it("are created once from 20 parallel requests", async () => {
    const amount = uniqAmount();
    const { id, lender, debtor } = await debt(amount);
    const idempotencyKey = uniq("key");
    const results = await burst(20, () => trySettle(debtor, lender, id, amount, "card", { idempotencyKey }));
    for (const r of results) {
      assert.equal(r.status, "fulfilled");
      if (r.value.status !== 201) expectProblem(r.value, 409, "idempotency_request_in_progress");
    }
    assert.equal(new Set(provider.posts(amount).map((r) => r.headers["idempotency-key"])).size, 1);
    assert.equal((await list(debtor, id)).length, 1);
  });
});
