/**
 * Milestone M7: messages to the merchant. The worker must be running.
 *
 * The test's own web server has a private address, so your service must know it:
 * WEBHOOK_PRIVATE_ALLOWLIST=<RECEIVER_HOST>:18101,<RECEIVER_HOST>:18102,<RECEIVER_HOST>:18103,<RECEIVER_HOST>:18104
 */
import assert from "node:assert/strict";
import { exec } from "node:child_process";
import { after, before, describe, it } from "node:test";
import { promisify } from "node:util";
import { api, env, expectInvalid, expectProblem, expectStatus, requireService, sleep, waitFor, type ReceivedRequest } from "../../tools/acceptance-kit.ts";
import {
  ALL_ATTEMPTS_MS, ATTEMPTS, deliveries, delivery, deliveryBecomes, DELIVERY_FIELDS, endpoint, ENDPOINT_FIELDS, expectFields, expectSigned, newEndpoint, newMerchant, newShipment, quietTime, report,
  RETRY_DELAYS, scanOf, startReceiver, TOO_SLOW, tryEndpoint, type Receiver,
} from "./helpers.ts";

let shop: Receiver;
before(async () => { await requireService(); shop = await startReceiver(Number(env("WEBHOOK_RECEIVER_PORT", "18101"))); });
after(() => shop?.close());
const idOf = (r: ReceivedRequest) => r.headers["webhook-id"] as string;

describe("deliveries", () => {
  it("reuse connections: 500 messages need at most 10", async () => { // first, while no other connection is open
    const m = await newMerchant();
    const inboxes = Array.from({ length: 10 }, () => shop.inbox());
    for (const inbox of inboxes) await newEndpoint(m, inbox, ["shipment.created"]);
    const before = shop.connections();
    await Promise.all(Array.from({ length: 50 }, () => newShipment(m)));
    for (const inbox of inboxes) await inbox.waitFor(50, 30_000);
    const used = shop.connections() - before;
    assert.ok(used <= 10, `500 deliveries opened ${used} connections`);
  });

  it("tell the shop about each change of the status, signed", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox();
    const e = await newEndpoint(m, inbox);
    expectFields(e, `${ENDPOINT_FIELDS} secret`);
    assert.match(e.secret, /^whsec_[A-Za-z0-9+/]+=*$/);
    const s = await newShipment(m);
    await inbox.waitFor(1);
    await report(scanOf(s, "picked_up", 60));
    await inbox.waitFor(2);
    await report(scanOf(s, "arrived_at_depot", 50)); // still in_transit
    await report(scanOf(s, "delivered", 10));
    await inbox.waitFor(3);
    await report(scanOf(s, "out_for_delivery", 30)); // late, so no change
    await quietTime();
    const got = inbox.requests();
    assert.equal(got.length, 3, `expected 3 messages, got ${got.map((r) => `${r.json.type} ${r.json.data.status}`).join(", ")}`);
    for (const r of got) {
      expectSigned(e.secret, r);
      assert.equal(r.method, "POST");
      assert.match(String(r.headers["content-type"]), /^application\/json\b/);
      expectFields(r.json, "type timestamp data");
      expectFields(r.json.data, "shipment_id tracking_number reference status previous_status occurred_at");
      assert.deepEqual([r.json.data.shipment_id, r.json.data.tracking_number, r.json.data.reference], [s.id, s.tracking_number, s.reference]);
      assert.ok(!r.rawBody.includes(s.recipient.name), "the message contains the name of the recipient");
    }
    assert.deepEqual(got.map((r) => [r.json.type, r.json.data.previous_status, r.json.data.status]), [
      ["shipment.created", null, "created"], ["shipment.status_changed", "created", "in_transit"], ["shipment.status_changed", "in_transit", "delivered"],
    ]);
    assert.equal(new Set(got.map(idOf)).size, 3);
    const d = await deliveryBecomes(m, idOf(got[0]!), "delivered");
    expectFields(d, DELIVERY_FIELDS);
    assert.deepEqual([d.endpoint_id, d.attempts.length, d.attempts[0]!.response_status, d.attempts[0]!.error, d.next_attempt_at], [e.id, 1, 200, null, null]);
    assert.deepEqual(d.payload, got[0]!.json);
  });

  it("go only to endpoints that want them, and only to the own merchant", async () => {
    const [m, other] = [await newMerchant(), await newMerchant()];
    const [created, changed, foreign] = [shop.inbox(), shop.inbox(), shop.inbox()];
    await newEndpoint(m, created, ["shipment.created"]);
    await newEndpoint(m, changed, ["shipment.status_changed"]);
    await newEndpoint(other, foreign);
    const s = await newShipment(m);
    await report(scanOf(s, "picked_up", 5));
    await Promise.all([created.waitFor(1), changed.waitFor(1)]);
    await quietTime();
    assert.deepEqual([created, changed, foreign].map((i) => i.requests().map((r) => r.json.type)), [["shipment.created"], ["shipment.status_changed"], []]);
    assert.deepEqual(await deliveries(other), []);
    expectProblem(await api.get(`/v2/webhook-deliveries/${idOf(created.requests()[0]!)}`, { apiKey: other.key }), 404, "not_found");
  });
});

describe("a shop with problems", () => {
  it("gets the message again after errors and timeouts, with growing pauses", async () => {
    const m = await newMerchant();
    const replies = [{ status: 500 }, { destroy: true }, { delayMs: TOO_SLOW }, { status: 204 }];
    const inbox = shop.inbox((n) => replies[n - 1] ?? { status: 204 });
    const e = await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const expected = Math.min(replies.length, ATTEMPTS);
    const got = await inbox.waitFor(expected, ALL_ATTEMPTS_MS);
    assert.equal(new Set(got.map(idOf)).size, 1, "every attempt needs the same webhook-id");
    assert.equal(new Set(got.map((r) => r.rawBody)).size, 1);
    for (const r of got) expectSigned(e.secret, r);
    const d = await deliveryBecomes(m, idOf(got[0]!), "delivered");
    assert.deepEqual(d.attempts.map((a) => [a.response_status, a.error]), [[500, null], [null, "connection_failed"], [null, "timeout"], [204, null]]);
    got.slice(1).forEach((r, i) => {
      const pause = r.receivedAt - got[i]!.receivedAt;
      assert.ok(pause >= RETRY_DELAYS[i]! * 0.98, `attempt ${i + 2} came after ${pause} ms, before the ${RETRY_DELAYS[i]} ms were over`);
    });
  });

  it("finds messages that could not be delivered, and can ask for them again", async () => {
    const m = await newMerchant();
    let broken = true;
    const inbox = shop.inbox(() => ({ status: broken ? 404 : 200 })); // a wrong path in the shop is also a temporary problem
    const e = await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const first = (await inbox.waitFor(ATTEMPTS, ALL_ATTEMPTS_MS))[0]!;
    const dead = await deliveryBecomes(m, idOf(first), "dead");
    assert.equal(dead.attempts.length, ATTEMPTS);
    assert.equal(dead.next_attempt_at, null);
    await quietTime();
    assert.equal(inbox.requests().length, ATTEMPTS, "a dead delivery was sent again by itself");
    assert.deepEqual((await deliveries(m, `&status=dead&endpoint_id=${e.id}`)).map((d) => d.id), [dead.id]);
    broken = false;
    const replay = () => api.post(`/v2/webhook-deliveries/${dead.id}/replay`, { apiKey: m.key });
    const res = await replay();
    expectStatus(res, 202);
    assert.equal(res.body.status, "pending");
    const again = (await inbox.waitFor(ATTEMPTS + 1)).at(-1)!;
    assert.deepEqual([idOf(again), again.rawBody], [idOf(first), first.rawBody]);
    expectSigned(e.secret, again);
    assert.equal((await deliveryBecomes(m, dead.id, "delivered")).attempts.length, ATTEMPTS + 1);
    expectProblem(await replay(), 409, "delivery_not_dead");
  });

  it("does not slow down the others", async () => {
    const [slow, healthy] = [await newMerchant(), await newMerchant()];
    const hanging = await startReceiver(Number(env("SLOW_RECEIVER_PORT", "18104"))); // another host, so it has its own connections
    try {
      const stuck = hanging.inbox(() => ({ delayMs: TOO_SLOW }));
      await newEndpoint(slow, stuck, ["shipment.created"]);
      const inbox = shop.inbox();
      await newEndpoint(healthy, inbox, ["shipment.created"]);
      await Promise.all(Array.from({ length: 300 }, () => newShipment(slow)));
      await stuck.waitFor(1);
      const start = Date.now();
      await newShipment(healthy);
      const [got] = await inbox.waitFor(1, 60_000);
      assert.ok(got!.receivedAt - start < 3000, `the healthy shop waited ${((got!.receivedAt - start) / 1000).toFixed(1)} s behind a hanging one`);
    } finally {
      await hanging.close(); // from now on, the rest fails quickly
    }
  });

  it("can say 410, and then hears nothing more", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox(() => ({ status: 410 }));
    const e = await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const [first] = await inbox.waitFor(1);
    await deliveryBecomes(m, idOf(first!), "dead");
    const now = await endpoint(m, e.id);
    assert.deepEqual([now.enabled, now.disabled_reason], [false, "gone"]);
    await newShipment(m);
    await quietTime();
    assert.equal(inbox.requests().length, 1);
    expectProblem(await api.post(`/v2/webhook-deliveries/${idOf(first!)}/replay`, { apiKey: m.key }), 409, "endpoint_disabled");
  });

  it("gets everything, even if our worker is killed", async (t) => {
    const cmd = process.env.WORKER_KILL_CMD;
    if (!cmd) return t.skip("WORKER_KILL_CMD is not set");
    const m = await newMerchant();
    const inbox = shop.inbox(async () => { await sleep(200); return { status: 200 }; });
    await newEndpoint(m, inbox, ["shipment.created"]);
    const parcels = await Promise.all(Array.from({ length: 100 }, () => newShipment(m)));
    await inbox.waitFor(5);
    await promisify(exec)(cmd, { timeout: 60_000 });
    const arrived = () => new Set(inbox.requests().map((r) => r.json.data.shipment_id));
    await waitFor(() => arrived().size === parcels.length, { timeoutMs: 120_000, intervalMs: 500, what: "all 100 messages after the worker was killed" });
    t.diagnostic(`${inbox.requests().length - parcels.length} messages arrived twice`);
  });
});

describe("endpoints", () => {
  it("can be turned off and on", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox();
    const e = await newEndpoint(m, inbox, ["shipment.created"]);
    const patch = (json: object) => api.patch(`/v2/webhook-endpoints/${e.id}`, { apiKey: m.key, json });
    const off = await patch({ enabled: false });
    expectStatus(off, 200);
    expectFields(off.body, ENDPOINT_FIELDS);
    assert.deepEqual([off.body.enabled, off.body.disabled_reason], [false, "manual"]);
    await newShipment(m);
    await quietTime();
    const on = await patch({ enabled: true });
    assert.deepEqual([on.body.enabled, on.body.disabled_reason], [true, null]);
    const s = await newShipment(m);
    assert.deepEqual((await inbox.waitFor(1)).map((r) => r.json.data.shipment_id), [s.id]);
    expectInvalid(await patch({ event_types: ["shipment.lost"] }), "event_types[0]");
    expectInvalid(await patch({ url: inbox.url }), "url");
    expectStatus(await patch({}), 422);
  });

  it("are deleted together with what is still waiting", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox(() => ({ status: 500 }));
    const e = await newEndpoint(m, inbox, ["shipment.created"]);
    await newShipment(m);
    const [first] = await inbox.waitFor(1);
    expectStatus(await api.delete(`/v2/webhook-endpoints/${e.id}`, { apiKey: m.key }), 204);
    await sleep(500); // an attempt may be on its way
    const count = inbox.requests().length;
    await sleep(ALL_ATTEMPTS_MS - 15_000);
    assert.equal(inbox.requests().length, count);
    expectProblem(await api.get(`/v2/webhook-deliveries/${idOf(first!)}`, { apiKey: m.key }), 404, "not_found");
  });

  it("change their secret without losing a message", async () => {
    const m = await newMerchant();
    const inbox = shop.inbox();
    const e = await newEndpoint(m, inbox, ["shipment.created"]);
    const res = await api.post(`/v2/webhook-endpoints/${e.id}/rotate-secret`, { apiKey: m.key });
    expectStatus(res, 200);
    assert.notEqual(res.body.secret, e.secret);
    await newShipment(m);
    const [during] = await inbox.waitFor(1);
    expectSigned(e.secret, during!);
    expectSigned(res.body.secret, during!);
    await sleep(Number(env("WEBHOOK_SECRET_OVERLAP_SECONDS", "3")) * 1000 + 500);
    await newShipment(m);
    const after = (await inbox.waitFor(2))[1]!;
    expectSigned(res.body.secret, after);
    assert.throws(() => expectSigned(e.secret, after), "the old secret is still in use");
    const shown = await api.get(`/v2/webhook-endpoints/${e.id}`, { apiKey: m.key });
    assert.ok(!shown.text.includes(res.body.secret) && !shown.text.includes("whsec_"), "the secret is shown again");
  });

  it("are limited to 10 per merchant", async () => {
    const m = await newMerchant();
    const results = await Promise.all(Array.from({ length: 13 }, () => tryEndpoint(m, shop.inbox().url)));
    assert.equal(results.filter((r) => r.status === 201).length, 10);
    for (const r of results.filter((x) => x.status !== 201)) expectProblem(r, 409, "too_many_endpoints");
  });

  it("know deliveries only by their own filters", async () => {
    const m = await newMerchant();
    expectInvalid(await api.get("/v2/webhook-deliveries?status=lost", { apiKey: m.key }), "status");
    expectProblem(await api.get("/v2/webhook-deliveries?payload=x", { apiKey: m.key }), 422, "unsupported_filter");
    expectProblem(await api.get("/v2/webhook-deliveries/unknown", { apiKey: m.key }), 404, "not_found");
    assert.deepEqual(await deliveries(m), []);
    await assert.rejects(delivery(m, "unknown"));
  });
});
