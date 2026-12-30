/** Milestone M3: parcels, scans that arrive late, and pages that stay correct while new events come in. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, collectPages, env, expectInvalid, expectProblem, expectStatus, requireService, uniq, type ApiResponse } from "../../tools/acceptance-kit.ts";
import {
  allOk, expectFields, newMerchant, newShipment, report, scanOf, shipment, SHIPMENT_FIELDS, shipmentInput, trackPath, tryReport, tryShipment,
  type EventType, type Merchant, type Shipment, type Status, type TrackingEvent,
} from "./helpers.ts";

before(() => requireService());
const eventsOf = (m: Merchant, id: string, limit = 100) => collectPages<TrackingEvent>(`/v2/shipments/${id}/events?limit=${limit}`, { apiKey: m.key });

describe("shipments", () => {
  it("are created with a tracking number and a public link", async () => {
    const m = await newMerchant();
    const res = await tryShipment(m, shipmentInput({ reference: "Order 7" }));
    expectStatus(res, 201);
    expectFields(res.body, SHIPMENT_FIELDS);
    assert.ok(res.headers.get("location")?.endsWith(`/v2/shipments/${res.body.id}`));
    assert.match(res.body.tracking_number, /^PT\d{12}$/);
    assert.deepEqual([res.body.status, res.body.reference, res.body.delivered_at, res.body.recipient.address.line2], ["created", "Order 7", null, null]);
    assert.deepEqual(await shipment(m, res.body.id), res.body);
    const events = await eventsOf(m, res.body.id);
    assert.deepEqual(events.map((e) => [e.type, e.location]), [["created", null]]);
    expectFields(events[0], "id shipment_id type occurred_at recorded_at location");
  });

  it("are created once per idempotency key", async () => {
    const m = await newMerchant();
    const json = shipmentInput();
    const idempotencyKey = uniq("key");
    const same = await burst(10, () => tryShipment(m, json, { idempotencyKey }));
    const ids = new Set<string>();
    for (const r of same) {
      assert.equal(r.status, "fulfilled");
      const res = (r as PromiseFulfilledResult<ApiResponse<Shipment>>).value;
      if (res.status === 201) ids.add(res.body.id);
      else expectProblem(res, 409, "idempotency_request_in_progress");
    }
    assert.equal(ids.size, 1);
    const again = await tryShipment(m, json, { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    expectProblem(await tryShipment(m, shipmentInput(), { idempotencyKey }), 422, "idempotency_key_reused");
    expectStatus(await tryShipment(await newMerchant(), json, { idempotencyKey }), 201); // the key belongs to the merchant
    assert.equal((await collectPages(`/v2/shipments?reference=${json.reference}`, { apiKey: m.key })).length, 1);
  });

  it("can be filtered and sorted, but only by listed fields", async () => {
    const m = await newMerchant();
    const all: Shipment[] = [];
    for (let i = 0; i < 5; i++) all.push(await newShipment(m));
    await report(scanOf(all[1]!, "picked_up"), scanOf(all[3]!, "picked_up"));
    const ids = async (query: string) => (await collectPages<Shipment>(`/v2/shipments?limit=2${query}`, { apiKey: m.key })).map((s) => s.id);
    const oldestFirst = all.map((s) => s.id);
    assert.deepEqual(await ids(""), [...oldestFirst].reverse());
    assert.deepEqual(await ids("&sort=created_at"), oldestFirst);
    assert.deepEqual(await ids("&status=in_transit"), [all[3]!.id, all[1]!.id]);
    assert.deepEqual(await ids(`&tracking_number=${all[2]!.tracking_number}`), [all[2]!.id]);
    const get = (query: string) => api.get(`/v2/shipments?${query}`, { apiKey: m.key });
    for (const sort of ["reference", "created_at;DROP TABLE shipments", "-created_at,id", "recipient.name"]) expectProblem(await get(`sort=${encodeURIComponent(sort)}`), 422, "unsupported_sort");
    for (const query of ["recipient_name=Ada", "merchant_id=1", "status[$ne]=created"]) expectProblem(await get(query), 422, "unsupported_filter");
    expectInvalid(await get("status=lost&limit=101"), "status", "limit");
    for (const reference of ["' OR 1=1 --", "%", "_", "\\"]) assert.deepEqual(await ids(`&reference=${encodeURIComponent(reference)}`), [], "a filter compares exactly");
  });

  it("refuse cursors that do not belong to the request", async () => {
    const m = await newMerchant();
    for (let i = 0; i < 3; i++) await newShipment(m);
    const get = (query: string) => api.get(`/v2/shipments?limit=1&${query}`, { apiKey: m.key });
    const cursor: string = (await get("")).body.next_cursor;
    expectStatus(await get(`cursor=${encodeURIComponent(cursor)}`), 200);
    const middle = Math.floor(cursor.length / 2);
    const changed = cursor.slice(0, middle) + (cursor[middle] === "A" ? "B" : "A") + cursor.slice(middle + 1);
    for (const bad of ["1", changed, `${cursor}&sort=created_at`, `${cursor}&status=created`]) expectProblem(await get(`cursor=${bad}`), 422, "invalid_cursor");
  });
});

describe("scans", () => {
  it("move the parcel through its states", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    const steps: [EventType, Status][] = [
      ["picked_up", "in_transit"], ["arrived_at_depot", "in_transit"], ["out_for_delivery", "out_for_delivery"], ["delivery_failed", "delivery_failed"], ["out_for_delivery", "out_for_delivery"], ["delivered", "delivered"],
    ];
    let secondsAgo = 100;
    for (const [type, status] of steps) {
      await report(scanOf(s, type, secondsAgo--));
      assert.equal((await shipment(m, s.id)).status, status);
    }
    const [end, events] = [await shipment(m, s.id), await eventsOf(m, s.id)];
    assert.deepEqual(events.map((e) => e.type), ["created", ...steps.map(([type]) => type)]);
    assert.equal(Date.parse(end.delivered_at!), Date.parse(events.at(-1)!.occurred_at));
    assert.equal(Date.parse(end.updated_at), Date.parse(events.at(-1)!.recorded_at));
  });

  it("may arrive late without turning back the status", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    await report(scanOf(s, "delivered", 10));
    await report(scanOf(s, "out_for_delivery", 60), scanOf(s, "picked_up", 300));
    const now = await shipment(m, s.id);
    assert.equal(now.status, "delivered");
    assert.notEqual(now.delivered_at, null);
    assert.deepEqual((await eventsOf(m, s.id)).map((e) => e.type), ["created", "delivered", "out_for_delivery", "picked_up"], "the history is in the order of recording");
    await report(scanOf(s, "returned", 5));
    assert.deepEqual([(await shipment(m, s.id)).status, (await shipment(m, s.id)).delivered_at], ["returned", null]);
  });

  it("count once, also when a scanner sends them again", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    const scan = scanOf(s, "picked_up", 5);
    const results = await burst(10, () => tryReport([scan]));
    allOk(results, 200);
    const got = results.map((r) => (r as PromiseFulfilledResult<ApiResponse>).value.body.results[0]);
    assert.equal(got.filter((r) => r.result === "recorded").length, 1);
    assert.equal(new Set(got.map((r) => r.event_id)).size, 1, "a duplicate names the first event");
    const twice = scanOf(s, "arrived_at_depot", 4);
    assert.deepEqual((await tryReport([twice, twice])).body.results.map((r) => r.result), ["recorded", "duplicate"]);
    assert.equal((await eventsOf(m, s.id)).length, 3);
  });

  it("report unknown parcels without losing the others, but refuse nonsense completely", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    const good = scanOf(s, "picked_up", 5);
    const unknown = { ...scanOf(s, "picked_up", 5), tracking_number: "PT000000000000" };
    const res = await tryReport([unknown, good]);
    expectStatus(res, 200);
    assert.deepEqual(res.body.results.map((r) => r.result), ["unknown_shipment", "recorded"]);
    const bad = await tryReport([scanOf(s, "arrived_at_depot"), scanOf(s, "delivered", -600), { ...scanOf(s, "delivered"), type: "created" }, { ...scanOf(s, "delivered"), occurred_at: "yesterday" }]);
    expectInvalid(bad, "scans[1].occurred_at", "scans[2].type", "scans[3].occurred_at");
    expectInvalid(await tryReport([]), "scans");
    expectInvalid(await tryReport(Array.from({ length: 101 }, () => scanOf(s, "delivered"))), "scans");
    assert.equal((await eventsOf(m, s.id)).length, 2);
  });

  it("need a real time", async () => {
    const s = await newShipment(await newMerchant());
    for (const occurred_at of ["2026-02-30T10:00:00Z", "2026-03-01 10:00", "2026-03-01T10:00:00", 1_700_000_000]) expectInvalid(await tryReport([{ ...scanOf(s, "delivered"), occurred_at }]), "scans[0].occurred_at");
  });

  it("of the same parcels can be reported in parallel and in opposite order", async () => {
    const m = await newMerchant();
    const parcels = await Promise.all(Array.from({ length: 20 }, () => newShipment(m)));
    const results = await burst(30, (i) => tryReport((i % 2 ? parcels : [...parcels].reverse()).map((s) => scanOf(s, "arrived_at_depot", 100 - i))));
    allOk(results, 200); // a deadlock would show up as 500
    for (const s of parcels.slice(0, 3)) assert.equal((await eventsOf(m, s.id)).length, 31);
  });
});

describe("pages", () => {
  it("of one parcel have no gaps and no duplicates while events come in", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    for (let i = 0; i < 3; i++) await report(...Array.from({ length: 20 }, () => scanOf(s, "arrived_at_depot", 50)));
    const [walked] = await Promise.all([eventsOf(m, s.id, 5), burst(40, () => tryReport([scanOf(s, "arrived_at_depot", 40)])).then((r) => allOk(r, 200))]);
    const all = await eventsOf(m, s.id);
    assert.equal(all.length, 101);
    assert.ok(walked.length >= 61);
    assert.deepEqual(walked.map((e) => e.id), all.slice(0, walked.length).map((e) => e.id), "the walk must see the history from the start, without holes");
  });

  it("of all events show the newest first and stay stable", async () => {
    const m = await newMerchant();
    const parcels = await Promise.all(Array.from({ length: 4 }, () => newShipment(m)));
    for (let i = 0; i < 5; i++) await report(...parcels.map((s) => scanOf(s, "arrived_at_depot", 50)));
    const read = (query: string) => collectPages<TrackingEvent>(`/v2/events?${query}`, { apiKey: m.key });
    const before = await read("limit=100");
    assert.equal(before.length, 24);
    const [walked] = await Promise.all([read("limit=3"), burst(20, () => tryReport(parcels.map((s) => scanOf(s, "picked_up", 20)))).then((r) => allOk(r, 200))]);
    const ids = walked.map((e) => e.id);
    assert.equal(new Set(ids).size, ids.length, "an event appears on two pages");
    assert.deepEqual(ids.slice(-24), before.map((e) => e.id), "events that existed before the walk are missing");
    assert.equal((await read("type=created")).length, 4);
    expectProblem(await api.get("/v2/events?shipment=1", { apiKey: m.key }), 422, "unsupported_filter");
  });

  it("are as fast at the end as at the start, in 1,000,000 events", async (t) => {
    if (process.env.SEEDED !== "true") return t.skip("SEEDED is not true");
    const apiKey = env("SEED_API_KEY");
    const times: number[] = [];
    const seen = new Set<string>();
    let cursor = "";
    for (let page = 0; page < 300; page++) {
      const res = await api.get(`/v2/events?limit=100${cursor && `&cursor=${encodeURIComponent(cursor)}`}`, { apiKey });
      expectStatus(res, 200);
      for (const e of res.body.data) seen.add(e.id);
      times.push(res.ms);
      cursor = res.body.next_cursor;
      assert.ok(cursor, "the seed merchant needs 1,000,000 events");
    }
    assert.equal(seen.size, 30_000);
    const p95 = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * 0.95)]!;
    const [first, last] = [p95(times.slice(5, 105)), p95(times.slice(-100))];
    t.diagnostic(`p95 of pages 6 to 105: ${first.toFixed(1)} ms, of the last 100: ${last.toFixed(1)} ms`);
    assert.ok(last < 100 && last < first * 3 + 10, `p95 went from ${first.toFixed(1)} ms to ${last.toFixed(1)} ms`);
  });
});

describe("the public page", () => {
  it("shows the way of the parcel, but nothing about the recipient", async () => {
    const m = await newMerchant();
    const s = await newShipment(m, { reference: uniq("secret-order") });
    await report(scanOf(s, "delivered", 5, { location: { city: "Hamburg", country: "DE" } }), scanOf(s, "picked_up", 90));
    const res = await api.get(trackPath(s));
    expectStatus(res, 200);
    expectFields(res.body, "tracking_number merchant_name status delivered_at events");
    assert.deepEqual([res.body.merchant_name, res.body.status], [m.name, "delivered"]);
    const happened = res.body.events.filter((e: TrackingEvent) => e.type !== "created");
    assert.deepEqual(happened.map((e: TrackingEvent) => e.type), ["picked_up", "delivered"], "in the order in which things happened");
    for (const e of res.body.events) expectFields(e, "id type occurred_at location");
    for (const secret of [s.recipient.name, s.recipient.address.line1, s.reference!]) assert.ok(!res.text.includes(secret), `the page contains "${secret}"`);
  });

  it("needs the token, and the tracking number is not enough", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    for (const token of [s.tracking_number, s.id, "a".repeat(22)]) expectProblem(await api.get(`/track/${token}`), 404, "not_found");
  });

  it("can be read by every website, while the API with keys cannot", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    const origin = "https://shop.example";
    const open = await api.get(trackPath(s), { headers: { origin } });
    assert.equal(open.headers.get("access-control-allow-origin"), "*");
    assert.equal(open.headers.get("access-control-allow-credentials"), null);
    const preflight = await api.options("/v2/shipments", { headers: { origin, "access-control-request-method": "GET", "access-control-request-headers": "x-api-key" } });
    assert.equal(preflight.headers.get("access-control-allow-origin"), null, "an API key does not belong into a browser");
  });
});
