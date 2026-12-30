/** Milestone M1: a service that knows its tenants, starts, fails and logs properly. The tests marked M2 and M9 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, burst, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv, statusCounts, uniq,
} from "../../tools/acceptance-kit.ts";
import { AGENT_FIELDS, backOffice, expectFields, getTicket, newTenant, newTicket, ok, tenantInput, TENANT_FIELDS, ticketInput, type TenantBody } from "./helpers.ts";

before(() => requireService());

describe("operations", () => {
  it("M1: reports health, readiness and version", async () => {
    const [health, ready, version] = await Promise.all([api.get("/healthz"), api.get("/readyz"), api.get("/version")]);
    assert.deepEqual(ok(health), { status: "ok" });
    expectStatus(ready, 200);
    assert.ok(ok(version).version && version.body.revision, "version and revision must not be empty");
  });

  it("M1: echoes a valid request ID and replaces an invalid one", async () => {
    const id = uniq("req");
    assert.equal((await api.get("/healthz", { headers: { "x-request-id": id } })).headers.get("x-request-id"), id);
    const got = (await api.get("/healthz", { headers: { "x-request-id": "has space" } })).headers.get("x-request-id");
    assert.match(got ?? "", /^[A-Za-z0-9._-]{1,128}$/);
  });

  it("M1: sends the baseline headers on success and on errors", async () => {
    for (const path of ["/healthz", "/tenants/nobody", "/no-such-page"]) expectBaselineHeaders(await api.get(path));
  });

  it("M1: refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, DB_POOL_MAX: "2O" });
    assert.equal(res.timedOut, false, "the service kept running without DATABASE_URL");
    assert.notEqual(res.exitCode, 0);
    assert.match(res.output, /DATABASE_URL/i);
    assert.match(res.output, /DB_POOL_MAX/i, "report all problems together, not only the first");
  });
});

describe("the back office", () => {
  it("M1: adds a tenant and reads it again", async () => {
    const input = tenantInput();
    const made = ok(await backOffice.post<TenantBody>("/tenants", input), 201);
    expectFields(made, TENANT_FIELDS);
    assert.deepEqual([made.slug, made.status, made.connection, made.limits], [input.slug, "active", input.connection, input.limits]);
    assert.deepEqual(ok(await backOffice.get(`/tenants/${input.slug}`)), made);
    const { limits: _, ...rest } = tenantInput();
    assert.deepEqual(ok(await backOffice.post<TenantBody>("/tenants", rest), 201).limits, { requests_per_second: 50, burst: 100, queued_tickets: 20_000 });
    expectProblem(await backOffice.get(`/tenants/${uniq("t")}`), 404, "not_found");
  });

  it("M1: needs the right key", async () => {
    for (const opts of [{}, { apiKey: "wrong" }, { token: "only-for-acceptance-tests" }]) {
      const res = await api.post("/tenants", { json: tenantInput(), ...opts });
      expectProblem(res, 401, "unauthenticated");
      assert.ok(res.headers.get("www-authenticate"));
    }
  });

  it("M1: keeps slugs and connections unique", async () => {
    const first = tenantInput();
    expectStatus(await backOffice.post("/tenants", first), 201);
    expectProblem(await backOffice.post("/tenants", tenantInput({ slug: first.slug })), 409, "slug_taken");
    // The same issuer is fine, for two companies of one group. The same issuer and audience would mix them up.
    expectProblem(await backOffice.post("/tenants", tenantInput({ connection: first.connection })), 409, "connection_in_use");
    expectStatus(await backOffice.post("/tenants", tenantInput({ connection: { ...first.connection, audience: uniq("other") } })), 201);
  });
});

describe("errors", () => {
  it("M1: uses problem details for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    const res = await api.delete("/healthz");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bGET\b/);
  });

  it("M1: tells large bodies, broken JSON and wrong media types apart", async () => {
    const send = (body: string, type: string) => backOffice.post("/tenants", undefined, { body, headers: { "content-type": type } });
    expectProblem(await send(JSON.stringify(tenantInput({ name: "x".repeat(80_000) })), "application/json"), 413, "payload_too_large");
    expectProblem(await send('{"slug": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("slug=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
  });

  it("M1: reports every invalid field at once, also inside of objects", async () => {
    expectInvalid(
      await backOffice.post("/tenants", tenantInput({
        slug: "Not A Slug", name: "a\u0000", time_zone: "Europe/Atlantis", connection: { issuer: "ftp://x", audience: "", just_in_time: "yes" }, limits: { requests_per_second: 0, burst: 1.5, queued_tickets: 1 }, plan: "gold",
      })),
      "slug", "name", "time_zone", "connection.issuer", "connection.audience", "connection.just_in_time", "limits.requests_per_second", "limits.burst", "plan",
    );
    const { connection: _, first_admin: __, ...rest } = tenantInput();
    expectInvalid(await backOffice.post("/tenants", rest), "connection", "first_admin"); // the classic gap in Nest
    expectProblem(await backOffice.post("/tenants", [tenantInput()]), 422, "validation_failed");
  });
});

describe("the idempotency interceptor", () => {
  it("M1: creates one tenant, and repeats the first answer", async () => {
    const input = tenantInput();
    const idempotencyKey = uniq("key");
    const results = await burst(10, () => backOffice.post<TenantBody>("/tenants", input, { idempotencyKey }));
    const counts = statusCounts(results);
    assert.equal((counts["201"] ?? 0) + (counts["409"] ?? 0), 10, JSON.stringify(counts));
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "idempotency_request_in_progress"); // never slug_taken
    const again = await backOffice.post<TenantBody>("/tenants", input, { idempotencyKey });
    assert.deepEqual(ok(again, 201).slug, input.slug);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.deepEqual(again.body, ok(await backOffice.get(`/tenants/${input.slug}`)));
  });

  it("M1: refuses a key that is used for something else", async () => {
    const idempotencyKey = uniq("key");
    expectStatus(await backOffice.post("/tenants", tenantInput(), { idempotencyKey }), 201);
    expectProblem(await backOffice.post("/tenants", tenantInput(), { idempotencyKey }), 422, "idempotency_key_reused");
  });
});

describe("tickets", () => {
  it("M2: checks the query and the body", async () => {
    const { admin } = await newTenant();
    expectFields(await admin.me(), AGENT_FIELDS);
    for (const limit of ["0", "101", "ten", "1.5", ""]) expectInvalid(await admin.get(`/tickets?limit=${limit}`), "limit");
    expectInvalid(await admin.get("/tickets?status=closed"), "status");
    expectProblem(await admin.get("/tickets?color=red"), 422, "unsupported_filter");
    expectProblem(await admin.get("/tickets?cursor=made-up"), 422, "invalid_cursor");
    expectInvalid(await admin.post("/tickets", ticketInput({ subject: "", requester: { name: "R", email: "nobody" }, priority: "asap", number: 7 })), "subject", "requester.email", "priority", "number");
    expectProblem(await admin.patch(`/tickets/${(await newTicket(admin)).id}`, {}), 422, "validation_failed");
  });

  it("M2: come page by page, newest first, each one once", async () => {
    const { admin } = await newTenant();
    const made = [];
    for (let i = 0; i < 7; i++) made.push(await newTicket(admin, { subject: `Ticket ${i}`, priority: i % 2 ? "high" : "low" }));
    assert.deepEqual((await admin.all<{ id: string }>("/tickets?limit=3")).map((t) => t.id), made.map((t) => t.id).reverse());
    assert.equal((await admin.all("/tickets?priority=high&limit=2")).length, 3);
    assert.deepEqual(await getTicket(admin, made[0]!.id), made[0]);
  });
});

describe("logs and metrics", () => {
  it("M2: never logs a token, an email address or the text of a ticket", async (t) => {
    const { admin } = await newTenant();
    const id = uniq("req");
    const secret = uniq("private");
    expectStatus(await admin.post("/tickets", ticketInput({ subject: secret }), { headers: { "x-request-id": id } }), 201);
    await expectNotLogged(t, id, [await admin.token(), admin.email, secret]);
  });

  it("M9: counts requests per route, without tenants, IDs and unknown paths", async () => {
    const { admin, slug } = await newTenant();
    const ticket = await newTicket(admin);
    await getTicket(admin, ticket.id);
    await api.get("/scan-by-a-bot-1");
    const samples = await scrapeMetrics();
    // Nest calls it ":ticket_id". Both spellings are fine, as long as it is the template.
    for (const s of samples) if (s.labels.route) s.labels.route = s.labels.route.replace(/:(\w+)/g, "{$1}");
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/t/{tenant}/tickets/{ticket_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    const parts = samples.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/"));
    assert.ok(!parts.some((v) => [slug, ticket.id, "scan-by-a-bot-1"].includes(v)), "a label contains a tenant, an ID or an unknown path");
  });
});
