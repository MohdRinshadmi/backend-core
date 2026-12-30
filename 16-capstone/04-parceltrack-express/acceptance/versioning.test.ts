/** Milestone M4: /v1 keeps its promises while /v2 moves on. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService, uniq, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { expectFields, newMerchant, newShipment, report, scanOf, shipment, SHIPMENT_FIELDS, type EventType } from "./helpers.ts";

before(() => requireService());
const V1_FIELDS = "id tracking_number reference status recipient_name address_line1 address_line2 postal_code city country created_at updated_at";
const v1Input = (fields: object = {}) => ({ reference: uniq("order"), recipient_name: "Ada Example", address_line1: "Teststr. 1", postal_code: "10115", city: "Berlin", country: "DE", ...fields });

function expectDeprecated(res: ApiResponse): void {
  const since = res.headers.get("deprecation") ?? "";
  assert.match(since, /^@\d+$/, "Deprecation is @ and Unix seconds (RFC 9745)");
  const sunset = res.headers.get("sunset") ?? "";
  assert.match(sunset, /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun), \d{2} \w{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/, "Sunset is an HTTP date (RFC 8594)");
  assert.ok(Date.parse(sunset) > Date.now(), "the sunset date is in the past");
  assert.ok(Date.parse(sunset) / 1000 > Number(since.slice(1)), "the sunset comes before the deprecation");
  assert.match(res.headers.get("link") ?? "", /<[^>]+>;[^,]*rel="?deprecation"?/);
}

describe("v1", () => {
  it("creates and reads the same parcels in the old shape", async () => {
    const m = await newMerchant();
    const res = await api.post("/v1/shipments", { apiKey: m.key, json: v1Input({ address_line2: "3rd floor" }) });
    expectStatus(res, 201);
    expectFields(res.body, V1_FIELDS);
    assert.equal(res.body.status, "NEW");
    const v2 = await shipment(m, res.body.id);
    expectFields(v2, SHIPMENT_FIELDS);
    assert.deepEqual(v2.recipient, { name: "Ada Example", address: { line1: "Teststr. 1", line2: "3rd floor", postal_code: "10115", city: "Berlin", country: "DE" } });
    const other = await newShipment(m);
    const old = await api.get(`/v1/shipments/${other.id}`, { apiKey: m.key });
    expectStatus(old, 200);
    assert.deepEqual([old.body.tracking_number, old.body.recipient_name, old.body.address_line2], [other.tracking_number, "Ada Example", null]);
  });

  it("announces its end in every answer, and v2 does not", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    const get = (path: string) => api.get(path, { apiKey: m.key });
    for (const path of ["/v1/shipments", `/v1/shipments/${s.id}`, `/v1/shipments/${s.id}/events`, "/v1/shipments/unknown", "/v1/shipments?limit=0"]) expectDeprecated(await get(path));
    expectDeprecated(await api.post("/v1/shipments", { apiKey: m.key, json: {} }));
    for (const path of ["/v2/shipments", `/v2/shipments/${s.id}`]) {
      const res = await get(path);
      for (const name of ["deprecation", "sunset"]) assert.equal(res.headers.get(name), null, `${path} sends ${name}`);
    }
  });

  it("knows only the old names of the states", async () => {
    const m = await newMerchant();
    const cases: [EventType, string][] = [["picked_up", "IN_TRANSIT"], ["arrived_at_depot", "IN_TRANSIT"], ["out_for_delivery", "OUT_FOR_DELIVERY"], ["delivered", "DELIVERED"], ["delivery_failed", "PROBLEM"], ["returned", "PROBLEM"]];
    const made: { id: string; status: string }[] = [];
    for (const [type, status] of cases) {
      const s = await newShipment(m);
      await report(scanOf(s, type, 5));
      made.push({ id: s.id, status });
      const res = await api.get(`/v1/shipments/${s.id}/events`, { apiKey: m.key });
      expectStatus(res, 200);
      for (const e of res.body.data) expectFields(e, "id status timestamp city country");
      assert.deepEqual(res.body.data.map((e: { status: string; city: string | null }) => [e.status, e.city]), [["NEW", null], [status, "Leipzig"]]);
    }
    const list = (query: string) => collectPages<{ id: string; status: string }>(`/v1/shipments?limit=2${query}`, { apiKey: m.key });
    const newestFirst = [...made].reverse();
    assert.deepEqual((await list("")).map(({ id, status }) => ({ id, status })), newestFirst);
    for (const status of ["PROBLEM", "IN_TRANSIT", "NEW"]) assert.deepEqual((await list(`&status=${status}`)).map((s) => s.id), newestFirst.filter((s) => s.status === status).map((s) => s.id));
    expectInvalid(await api.get("/v1/shipments?status=returned", { apiKey: m.key }), "status");
    expectInvalid(await api.get("/v2/shipments?status=PROBLEM", { apiKey: m.key }), "status");
  });

  it("does not mix with v2", async () => {
    const m = await newMerchant();
    expectInvalid(await api.post("/v1/shipments", { apiKey: m.key, json: { recipient: {} } }), "recipient_name", "address_line1", "postal_code", "city", "country", "recipient");
    expectInvalid(await api.post("/v2/shipments", { apiKey: m.key, json: v1Input() }), "recipient", "recipient_name", "address_line1");
    expectProblem(await api.get("/v3/shipments", { apiKey: m.key }), 404, "not_found");
    expectProblem(await api.get("/shipments", { apiKey: m.key }), 404, "not_found");
  });
});
