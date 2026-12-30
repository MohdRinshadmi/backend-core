/** Milestone M1: the parts every service needs before its first feature. The tests marked M9 need the metrics. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv,
  tamperJwt, uniq, uniqEmail, unsignedJwt,
} from "../../tools/acceptance-kit.ts";
import { addExpense, equally, expectFields, newGroup, newUser, PASSWORD } from "./helpers.ts";

before(() => requireService());
const register = (json: unknown, headers: Record<string, string> = {}) => api.post("/auth/register", { json, headers });

describe("M1: operations", () => {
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
});

describe("M1: errors", () => {
  it("M1: uses problem details for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    const res = await api.delete("/auth/login");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bPOST\b/);
  });

  it("M1: tells broken JSON, a wrong media type and a large body apart", async () => {
    const send = (body: string, type: string) => api.post("/auth/register", { body, headers: { "content-type": type } });
    expectProblem(await send('{"email": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("email=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
    expectProblem(await send(JSON.stringify({ email: "x".repeat(70_000) }), "application/json"), 413, "payload_too_large");
  });

  it("M1: reports every invalid field at once and refuses unknown ones", async () => {
    expectInvalid(await register({ email: "not-an-email", password: "short", is_admin: true }), "email", "password", "display_name", "is_admin");
  });
});

describe("M1: accounts", () => {
  it("M1: register, sign in and read the own account", async () => {
    const alex = await newUser();
    const me = await api.get("/me", { token: alex.token });
    expectStatus(me, 200);
    expectFields(me.body, "id email display_name created_at");
    assert.equal(me.body.id, alex.user.id);
    expectProblem(await register({ email: alex.user.email.toUpperCase(), password: PASSWORD, display_name: "Copy" }), 409, "email_taken");
  });

  it("M1: give the same answer for an unknown email and a wrong password", async () => {
    const { user } = await newUser();
    const attempt = (email: string) => api.post("/auth/login", { json: { email, password: "wrong horse battery" } });
    const wrong = expectProblem(await attempt(user.email), 401, "invalid_credentials");
    const unknown = expectProblem(await attempt(uniqEmail()), 401, "invalid_credentials");
    assert.equal(wrong.detail, unknown.detail);
  });

  it("M1: refuse missing, unsigned and changed tokens", async () => {
    const { token } = await newUser();
    expectProblem(await api.get("/me"), 401, "unauthenticated");
    for (const bad of ["nonsense", unsignedJwt(token), tamperJwt(token, { sub: "somebody-else" })]) expectProblem(await api.get("/me", { token: bad }), 401, "unauthenticated");
  });
});

describe("M1: logging and configuration", () => {
  it("M1: logs the request ID but never the password", async (t) => {
    const id = uniq("req");
    const password = `${uniq("secret")}-long-enough`;
    expectStatus(await register({ email: uniqEmail(), password, display_name: "Ada" }, { "x-request-id": id }), 201);
    await expectNotLogged(t, id, [password]);
  });

  it("M1: refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const secret = uniq("do-not-print");
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, DB_POOL_MAX: "2O", PAYMENT_API_KEY: secret });
    assert.equal(res.timedOut, false, "the service kept running without DATABASE_URL");
    assert.notEqual(res.exitCode, 0);
    assert.match(res.output, /DATABASE_URL/i);
    assert.match(res.output, /DB_POOL_MAX/i, "report all problems together, not only the first");
    assert.ok(!res.output.includes(secret), "the output contains a secret");
  });
});

describe("M9: metrics", () => {
  it("M9: count requests per route, without IDs and unknown paths", async () => {
    const { id, people } = await newGroup(2);
    const expense = await addExpense(people[0]!, id, 1000, equally(...people));
    expectStatus(await api.get(`/groups/${id}/expenses/${expense.id}`, { token: people[0]!.token }), 200);
    await api.get("/scan-by-a-bot-1");
    const samples = await scrapeMetrics();
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/groups/{group_id}/expenses/{expense_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    assert.ok(metricSum(samples, "ledger_entries_total", { type: "expense" }) > 0);
    const parts = samples.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/")); // compare whole parts: a short ID such as "5" is also inside "0.5"
    assert.ok(!parts.some((v) => v === id || v === expense.id || v.startsWith("scan-by-a-bot")), "a label contains an ID or an unknown path");
  });
});
