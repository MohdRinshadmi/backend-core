/** Milestone M1: the parts every service needs before its first feature. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, requireService, startWithEnv, uniq, uniqEmail,
} from "../../tools/acceptance-kit.ts";
import { PASSWORD } from "./helpers.ts";

before(() => requireService());
const register = (json: unknown, headers: Record<string, string> = {}) => api.post("/auth/register", { json, headers });

describe("operations", () => {
  it("reports health, readiness and version", async () => {
    const [health, ready, version] = await Promise.all([api.get("/healthz"), api.get("/readyz"), api.get("/version")]);
    expectStatus(health, 200);
    assert.deepEqual(health.body, { status: "ok" });
    expectStatus(ready, 200);
    expectStatus(version, 200);
    assert.ok(version.body.version && version.body.revision, "version and revision must not be empty");
  });

  it("echoes a valid request ID and replaces an invalid one", async () => {
    const id = uniq("req");
    assert.equal((await api.get("/healthz", { headers: { "x-request-id": id } })).headers.get("x-request-id"), id);
    for (const bad of ["has space", "x".repeat(129), 'quote"']) {
      const got = (await api.get("/healthz", { headers: { "x-request-id": bad } })).headers.get("x-request-id");
      assert.match(got ?? "", /^[A-Za-z0-9._-]{1,128}$/);
      assert.notEqual(got, bad);
    }
  });

  it("sends the baseline headers on success and on errors", async () => {
    expectBaselineHeaders(await api.get("/healthz"));
    expectBaselineHeaders(await api.get("/no-such-page"));
  });
});

describe("errors", () => {
  it("uses problem details for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    const res = await api.delete("/auth/login");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bPOST\b/);
  });

  it("tells broken JSON, a wrong media type and a large body apart", async () => {
    const send = (body: string, type: string) => api.post("/auth/register", { body, headers: { "content-type": type } });
    expectProblem(await send('{"email": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("email=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
    expectProblem(await send(JSON.stringify({ email: "x".repeat(70_000) }), "application/json"), 413, "payload_too_large");
  });

  it("reports every invalid field at once", async () => {
    const p = expectInvalid(await register({ email: "not-an-email", password: "short" }), "email", "password", "full_name");
    for (const e of p.errors!) assert.ok(e.code && e.message, "each error needs a code and a message");
    assert.equal(p.code, "validation_failed");
  });

  it("refuses unknown fields, so nobody can register as admin", async () => {
    expectInvalid(await register({ email: uniqEmail(), password: PASSWORD, full_name: "Eve", role: "admin" }), "role");
  });

  it("does not repeat the password in a validation error", async () => {
    const secret = "short-pw"; // too short, so it is invalid
    const res = await register({ email: uniqEmail(), password: secret, full_name: "Ada" });
    expectInvalid(res, "password");
    assert.ok(!res.text.includes(secret), "the error body repeats the password");
  });
});

describe("logging and configuration", () => {
  it("logs the request ID but never the password", async (t) => {
    const id = uniq("req");
    const password = `${uniq("secret")}-long-enough`;
    expectStatus(await register({ email: uniqEmail(), password, full_name: "Ada" }, { "x-request-id": id }), 201);
    await expectNotLogged(t, id, [password]);
  });

  it("refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const secret = uniq("do-not-print");
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, DB_POOL_MAX: "2O", ADMIN_PASSWORD: secret });
    assert.equal(res.timedOut, false, "the service kept running without DATABASE_URL");
    assert.notEqual(res.exitCode, 0);
    assert.match(res.output, /DATABASE_URL/i);
    assert.match(res.output, /DB_POOL_MAX/i, "report all problems together, not only the first");
    assert.ok(!res.output.includes(secret), "the output contains a secret");
  });
});
