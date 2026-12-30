/** Milestone M1: the base, gyms and accounts. The tests marked M2 and M9 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv, uniq,
} from "../../tools/acceptance-kit.ts";
import { expectFields, gymInput, newAccount, newClass, newGym, newMember, PASSWORD, signIn, together, statuses, USER_FIELDS, bareGym, getClass } from "./helpers.ts";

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
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, DB_POOL_MAX: "2O", CHECK_IN_SIGNING_KEY: secret });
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

  it("M1: tells large bodies, broken JSON and wrong media types apart", async () => {
    const send = (body: string, type: string) => api.post("/gyms", { body, headers: { "content-type": type } });
    expectProblem(await send(JSON.stringify({ name: "x".repeat(2_000_000) }), "application/json"), 413, "payload_too_large");
    expectProblem(await send('{"name": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("name=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
  });

  it("M1: reports every invalid field at once and refuses unknown ones", async () => {
    const res = await api.post("/gyms", { json: { name: "", time_zone: "Mars/Base", staff: { email: "no", password: "short", display_name: "a\u0000", role: "admin" } } });
    expectInvalid(res, "name", "time_zone", "staff.email", "staff.password", "staff.display_name", "staff.role");
    for (const zone of ["+01:00", "", "Berlin"]) expectInvalid(await api.post("/gyms", { json: gymInput(zone) }), "time_zone");
  });
});

describe("gyms and accounts", () => {
  it("M1: opens a gym, and members can join", async () => {
    const { gym, user } = await bareGym("Asia/Kathmandu");
    expectFields(user, USER_FIELDS);
    assert.deepEqual([user.role, user.gym_id, gym.time_zone], ["staff", gym.id, "Asia/Kathmandu"]);
    assert.deepEqual((await api.get(`/gyms/${gym.id}`)).body, gym);
    const member = await newAccount(gym.id);
    assert.deepEqual([member.role, member.gym_id], ["member", gym.id]);
    expectProblem(await api.post("/gyms/no-such-gym/members", { json: { email: "a@example.test", password: PASSWORD, display_name: "A" } }), 404, "not_found");
  });

  it("M1: gives each email address to one account, also in a race", async () => {
    const { gym } = await bareGym();
    const email = `${uniq("Mixed")}@Example.test`;
    const answers = await together(6, (i) => (i % 2
      ? api.post(`/gyms/${gym.id}/members`, { json: { email: email.toLowerCase(), password: PASSWORD, display_name: "A" } })
      : api.post("/gyms", { json: gymInput(undefined, email.toUpperCase()) })));
    assert.deepEqual(statuses(answers), { 201: 1, 409: 5 });
    for (const a of answers) if (a.status === 409) expectProblem(a, 409, "email_taken");
  });

  it("M2: keeps gyms apart, and staff and members as well", async () => {
    const [one, two] = await Promise.all([newGym(), newGym()]);
    const [member, stranger] = await Promise.all([newMember(one), newMember(two)]);
    const mine = await one.staff.get("/members");
    expectStatus(mine, 200);
    assert.deepEqual(mine.body.data.map((u: { id: string }) => u.id), [member.user.id]);
    assert.deepEqual((await one.staff.get(`/members?email=${encodeURIComponent(stranger.user.email)}`)).body.data, []);
    expectProblem(await two.staff.post("/passes", { member_id: member.user.id, valid_until: new Date(Date.now() + 1e8).toISOString() }), 404, "not_found");
    for (const res of [await member.browser.get("/members"), await member.browser.post("/passes", { member_id: member.user.id, valid_until: new Date(Date.now() + 1e8).toISOString() })]) {
      expectProblem(res, 403, "insufficient_role");
    }
  });
});

describe("logs and metrics", () => {
  it("M2: never logs passwords, session IDs, CSRF tokens or MFA secrets", async (t) => {
    const g = await newGym();
    const browser = await signIn(g.user.email);
    const id = uniq("req");
    const code = await g.app.code();
    const res = await browser.post("/auth/mfa/verify", { code }, { headers: { "x-request-id": id } });
    expectStatus(res, 200);
    await expectNotLogged(t, id, [PASSWORD, browser.cookie!, g.staff.cookie!, browser.csrf!, g.app.secret, g.recoveryCodes[0]!]);
  });

  it("M9: counts requests per route, without IDs and unknown paths", async () => {
    const g = await newGym();
    const c = await newClass(g, 5);
    await getClass(g.staff, c.id);
    await api.get("/scan-by-a-bot-1");
    const samples = await scrapeMetrics();
    // Express calls it ":class_id". Both spellings are fine, as long as it is the template.
    for (const s of samples) if (s.labels.route) s.labels.route = s.labels.route.replace(/:(\w+)/g, "{$1}");
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/classes/{class_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    const parts = samples.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/"));
    assert.ok(!parts.some((v) => [c.id, g.gym.id, "scan-by-a-bot-1"].includes(v)), "a label contains an ID or an unknown path");
  });
});
