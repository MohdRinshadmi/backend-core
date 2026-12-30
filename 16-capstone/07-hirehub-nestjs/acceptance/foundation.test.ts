/** Milestone M1: a service that starts, fails and logs properly. The tests marked M2, M3 and M8 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, collectPages, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv, uniq,
} from "../../tools/acceptance-kit.ts";
import { expectFields, inGroups, jobInput, JOB_FIELDS, newJob, newPerson, newTeam, type Job } from "./helpers.ts";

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
    for (const path of ["/healthz", "/jobs", "/no-such-page"]) expectBaselineHeaders(await api.get(path));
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

describe("errors", () => {
  it("M1: uses problem details for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    expectProblem(await api.get("/jobs/no-such-job"), 404, "not_found");
    const res = await api.delete("/healthz");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bGET\b/);
  });

  it("M1: checks the query, too, and refuses unknown filters", async () => {
    const list = await api.get("/jobs?limit=1");
    expectStatus(list, 200);
    expectFields(list.body, "data next_cursor");
    for (const limit of ["0", "101", "ten", "1.5", ""]) expectInvalid(await api.get(`/jobs?limit=${limit}`), "limit");
    expectProblem(await api.get("/jobs?salary=1"), 422, "unsupported_filter");
    expectProblem(await api.get("/jobs?cursor=made-up"), 422, "invalid_cursor");
  });

  it("M3: tells large bodies, broken JSON and wrong media types apart", async () => {
    const t = await newTeam();
    const send = async (body: string, type: string) => api.post(`/companies/${t.company.id}/jobs`, { token: await t.admin.token(), body, headers: { "content-type": type } });
    expectProblem(await send(JSON.stringify(jobInput({ description: "x".repeat(80_000) })), "application/json"), 413, "payload_too_large");
    expectProblem(await send('{"title": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("title=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
  });

  it("M3: reports every invalid field at once, also inside of objects and lists", async () => {
    const t = await newTeam();
    const post = (json: unknown) => t.admin.post(`/companies/${t.company.id}/jobs`, json);
    expectInvalid(
      await post(jobInput({ title: "", description: "a\u0000", department: "Research & Fun", skills: ["ok", 7], location: { city: "Berlin", country: "Germany", street: "x" }, remote: "sometimes", salary: { amount_minor: 10.5, currency: "euro" }, admin: true })),
      "title", "description", "department", "skills[1]", "location.country", "location.street", "remote", "salary.amount_minor", "salary.currency", "admin",
    );
    // Nested objects are the classic gap: without a check, a missing one is accepted.
    const { location: _, remote: __, ...rest } = jobInput();
    expectInvalid(await post(rest), "location", "remote");
    expectInvalid(await post(jobInput({ location: null, remote: "onsite" })), "location");
    for (const body of [[], [jobInput()]]) expectProblem(await post(body), 422, "validation_failed"); // a list is no job
  });
});

describe("the list of jobs", () => {
  it("M3: shows published jobs page by page, each one once", async () => {
    const t = await newTeam();
    const made = await inGroups(Array.from({ length: 7 }), 1, (_, i) => newJob(t, { title: `Job ${i}` }));
    expectFields(made[0], JOB_FIELDS, "salary_range");
    const list = await collectPages<Job>(`/jobs?company_id=${t.company.id}&limit=3`);
    assert.deepEqual(list.map((j) => j.id), made.map((j) => j.id).reverse());
    assert.deepEqual(list[0], (await api.get(`/jobs/${list[0]!.id}`)).body);
  });
});

describe("logs and metrics", () => {
  it("M2: never logs a token or an email address", async (t) => {
    const p = await newPerson();
    const id = uniq("req");
    expectStatus(await p.get("/me", { headers: { "x-request-id": id } }), 200);
    await expectNotLogged(t, id, [await p.token(), p.email]);
  });

  it("M8: counts requests per route, without IDs and unknown paths", async () => {
    const t = await newTeam();
    const job = await newJob(t);
    expectStatus(await api.get(`/jobs/${job.id}`), 200);
    await api.get("/scan-by-a-bot-1");
    const samples = await scrapeMetrics();
    // Nest calls it ":job_id". Both spellings are fine, as long as it is the template.
    for (const s of samples) if (s.labels.route) s.labels.route = s.labels.route.replace(/:(\w+)/g, "{$1}");
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/jobs/{job_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    const parts = samples.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/"));
    assert.ok(!parts.some((v) => [job.id, t.company.id, "scan-by-a-bot-1"].includes(v)), "a label contains an ID or an unknown path");
  });
});
