/** Milestone M1: the parts every service needs before its first feature. The tests marked M2, M3 and M8 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv, uniq,
} from "../../tools/acceptance-kit.ts";
import { newMerchant, newShipment, operatorKey, shipment, tryShipment, whoAmI } from "./helpers.ts";

before(() => requireService());

describe("operations", () => {
  it("M1: reports health, readiness and version", async () => {
    const [health, ready, version] = await Promise.all([api.get("/healthz"), api.get("/readyz"), api.get("/version")]);
    expectStatus(health, 200);
    assert.deepEqual(health.body, { status: "ok" });
    expectStatus(ready, 200);
    expectStatus(version, 200);
    assert.ok(version.body.version && version.body.revision, "version and revision must not be empty");
  });

  it("M1: echoes a valid request ID and replaces an invalid one", async () => {
    const id = uniq("req");
    assert.equal((await api.get("/healthz", { headers: { "x-request-id": id } })).headers.get("x-request-id"), id);
    const got = (await api.get("/healthz", { headers: { "x-request-id": "has space" } })).headers.get("x-request-id");
    assert.match(got ?? "", /^[A-Za-z0-9._-]{1,128}$/);
  });

  it("M1: sends the baseline headers on success and on errors", async () => {
    expectBaselineHeaders(await api.get("/healthz"));
    expectBaselineHeaders(await api.get("/no-such-page"));
  });

  it("M1: refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const secret = uniq("do-not-print");
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, DB_POOL_MAX: "2O", CURSOR_SIGNING_KEY: secret });
    assert.equal(res.timedOut, false, "the service kept running without DATABASE_URL");
    assert.notEqual(res.exitCode, 0);
    assert.match(res.output, /DATABASE_URL/i);
    assert.match(res.output, /DB_POOL_MAX/i, "report all problems together, not only the first");
    assert.ok(!res.output.includes(secret), "the output contains a secret");
  });
});

describe("errors", () => {
  it("M1: uses problem details for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    const res = await api.delete("/healthz");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bGET\b/);
  });

  it("M1: refuses a large body before it looks at the key", async () => {
    const id = uniq("req");
    const res = await api.post("/v2/shipments", { json: { reference: "x".repeat(2_000_000) }, headers: { "x-request-id": id } });
    expectProblem(res, 413, "payload_too_large");
    assert.equal(res.headers.get("x-request-id"), id);
  });

  it("M2: tells broken JSON and a missing or wrong media type apart", async () => {
    const send = (body: string | Uint8Array<ArrayBuffer>, headers: Record<string, string>) => api.post("/v2/api-keys", { apiKey: operatorKey(), body, headers });
    expectProblem(await send('{"name": ', { "content-type": "application/json" }), 400, "malformed_json");
    expectProblem(await send("name=a", { "content-type": "application/x-www-form-urlencoded" }), 415, "unsupported_media_type");
    expectProblem(await send(new TextEncoder().encode('{"name": "a"}'), {}), 415, "unsupported_media_type"); // no Content-Type at all
  });

  it("M3: reports every invalid field at once and refuses unknown ones", async () => {
    const m = await newMerchant();
    const res = await tryShipment(m, { reference: "", recipient: { name: 5, address: { line1: "A 1", postal_code: "1", city: "\u0000", country: "Germany" } }, status: "delivered" });
    expectInvalid(res, "reference", "recipient.name", "recipient.address.city", "recipient.address.country", "status");
  });
});

describe("logs and metrics", () => {
  it("M2: logs the request ID but never the API key", async (t) => {
    const m = await newMerchant();
    const id = uniq("req");
    expectStatus(await api.get("/v2/api-keys/current", { apiKey: m.key, headers: { "x-request-id": id } }), 200);
    await expectNotLogged(t, id, [m.key, m.key.split("_").at(-1)!]);
  });

  it("M8: counts requests per route, without IDs and unknown paths", async () => {
    const m = await newMerchant();
    const s = await newShipment(m);
    await shipment(m, s.id);
    await api.get("/scan-by-a-bot-1");
    expectStatus(await whoAmI(m.key), 200);
    const samples = await scrapeMetrics();
    // Express calls it ":shipment_id". Both spellings are fine, as long as it is the template.
    for (const sample of samples) if (sample.labels.route) sample.labels.route = sample.labels.route.replace(/:(\w+)/g, "{$1}");
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/v2/shipments/{shipment_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    const labels = samples.flatMap((x) => Object.values(x.labels));
    const parts = labels.flatMap((v) => v.split("/")); // compare whole parts: a short ID such as "5" is also inside "0.5"
    assert.ok(!parts.some((v) => [s.id, m.id, "scan-by-a-bot-1"].includes(v)), "a label contains an ID or an unknown path");
  });
});
