/** Milestone M1: a service that starts, fails and logs properly, with an interceptor for repeated requests. The tests marked M2, M3 and M8 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, burst, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics, startWithEnv, statusCounts, tamperJwt, uniq, unsignedJwt,
} from "../../tools/acceptance-kit.ts";
import { COURSE_FIELDS, courseInput, expectFields, LESSON_FIELDS, newCourse, newLesson, newPerson, newPublished, newUpload, ok, registration, SUMMARY_FIELDS, type Course, type Person } from "./helpers.ts";

let teacher: Person;
before(async () => { await requireService(); teacher = await newPerson("Tara Teacher"); });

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
    for (const path of ["/healthz", "/courses", "/me/courses", "/no-such-page"]) expectBaselineHeaders(await api.get(path));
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

describe("accounts", () => {
  it("M1: are unique by email, without regard to capital letters", async () => {
    const json = registration();
    const user = ok(await api.post("/auth/register", { json }), 201);
    expectFields(user, "id email display_name created_at");
    expectProblem(await api.post("/auth/register", { json: { ...json, email: json.email.toUpperCase() } }), 409, "email_taken");
    expectInvalid(await api.post("/auth/register", { json: { email: "nobody", password: "short", display_name: "", role: "admin" } }), "email", "password", "display_name", "role");
  });

  it("M1: are not betrayed by a wrong login, and cannot be guessed for ever", async () => {
    const json = registration();
    expectStatus(await api.post("/auth/register", { json }), 201);
    const login = (email: string) => api.post("/auth/login", { json: { email, password: "wrong password" } });
    const [known, unknown] = [expectProblem(await login(json.email), 401, "invalid_credentials"), expectProblem(await login(`x${json.email}`), 401, "invalid_credentials")];
    assert.deepEqual([known.title, known.detail], [unknown.title, unknown.detail]);
    const counts = statusCounts(await burst(15, () => login(json.email)));
    assert.ok((counts["429"] ?? 0) >= 4, `16 wrong passwords for one address: ${JSON.stringify(counts)}`);
  });

  it("M1: need a real token", async () => {
    for (const token of [undefined, "hello", tamperJwt(teacher.token, { sub: uniq("somebody") }), unsignedJwt(teacher.token)]) {
      expectProblem(await api.get("/me/courses", token ? { token } : {}), 401, "unauthenticated");
    }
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
    const send = (body: string, type: string) => teacher.post("/courses", undefined, { body, headers: { "content-type": type } });
    expectProblem(await send(JSON.stringify(courseInput({ description: "x".repeat(80_000) })), "application/json"), 413, "payload_too_large");
    expectProblem(await send('{"title": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("title=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
  });

  it("M1: reports every invalid field at once, also inside of objects", async () => {
    expectInvalid(await teacher.post("/courses", { title: "a\u0000", description: "x".repeat(10_001), price: { amount_minor: 9.99, currency: "euro" }, free: true }), "title", "description", "price.amount_minor", "price.currency", "free");
    expectInvalid(await teacher.post("/courses", { title: "No price", description: "" }), "price"); // the classic gap in Nest
    for (const limit of ["0", "101", "ten", ""]) expectInvalid(await teacher.get(`/me/courses?limit=${limit}`), "limit");
    expectProblem(await teacher.get("/me/courses?cursor=made-up"), 422, "invalid_cursor");
    expectProblem(await teacher.patch(`/courses/${(await newCourse(teacher)).id}`, {}), 422, "validation_failed");
  });
});

describe("the idempotency interceptor", () => {
  it("M1: creates one course, and repeats the first answer", async () => {
    const [input, idempotencyKey] = [courseInput(), uniq("key")];
    const counts = statusCounts(await burst(10, () => teacher.post("/courses", input, { idempotencyKey })));
    assert.equal((counts["201"] ?? 0) + (counts["409"] ?? 0), 10, JSON.stringify(counts));
    const again = await teacher.post<Course>("/courses", input, { idempotencyKey });
    expectStatus(again, 201);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    const mine = (await teacher.all<Course>("/me/courses")).filter((c) => c.title === input.title);
    assert.deepEqual(mine.map((c) => c.id), [again.body.id]);
  });

  it("M1: refuses a key that is used for something else, and keeps the keys of people apart", async () => {
    const [input, idempotencyKey] = [courseInput(), uniq("key")];
    const first = ok(await teacher.post<Course>("/courses", input, { idempotencyKey }), 201);
    expectProblem(await teacher.post("/courses", courseInput(), { idempotencyKey }), 422, "idempotency_key_reused");
    const other = ok(await (await newPerson()).post<Course>("/courses", input, { idempotencyKey }), 201);
    assert.notEqual(other.id, first.id, "a stranger got the stored answer of somebody else");
  });
});

describe("courses", () => {
  it("M1: start as drafts that nobody else can see", async () => {
    const course = await newCourse(teacher);
    expectFields(course, COURSE_FIELDS);
    assert.deepEqual([course.status, course.lessons, course.lesson_count, course.published_at], ["draft", [], 0, null]);
    const [one, two] = [await newLesson(teacher, course.id), await newLesson(teacher, course.id, { free_preview: true })];
    expectFields(one, LESSON_FIELDS);
    assert.deepEqual([one.position, two.position, one.free_preview, two.free_preview, one.video], [1, 2, false, true, null]);
    const read = await teacher.get<Course>(`/courses/${course.id}`);
    assert.deepEqual(ok(read).lessons.map((l) => l.id), [one.id, two.id]);
    assert.match(read.headers.get("cache-control") ?? "", /no-store/, "a draft must not end up in a cache");

    const stranger = await newPerson();
    for (const [method, path, json] of [["GET", `/courses/${course.id}`], ["PATCH", `/courses/${course.id}`, { title: "Mine" }], ["POST", `/courses/${course.id}/lessons`, { title: "x" }], ["GET", `/lessons/${one.id}`]] as const) {
      expectProblem(await stranger.send(method, path, json ? { json } : {}), 404, "not_found");
    }
    expectProblem(await api.get(`/courses/${course.id}`), 404, "not_found");
    assert.ok(!(await stranger.all<Course>("/me/courses")).length);
  });

  it("M1: come page by page, newest first, and lessons keep their order in a race", async () => {
    const p = await newPerson();
    const made: string[] = [];
    for (let i = 0; i < 7; i++) made.push((await newCourse(p)).id);
    const list = await p.all<Course>("/me/courses?limit=3");
    assert.deepEqual(list.map((c) => c.id), made.reverse());
    expectFields(list[0], SUMMARY_FIELDS);
    const lessons = await Promise.all(Array.from({ length: 10 }, () => newLesson(p, made[0]!)));
    assert.deepEqual(lessons.map((l) => l.position).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("M3: are public when they are published, and the same for everybody", async () => {
    const { teacher: owner, course } = await newPublished();
    const [anonymous, signedIn] = [await api.get<Course>(`/courses/${course.id}`), await owner.get<Course>(`/courses/${course.id}`)];
    assert.deepEqual(ok(anonymous), ok(signedIn));
    for (const res of [anonymous, signedIn, await api.get("/courses")]) assert.equal(res.headers.get("cache-control"), "public, max-age=60");
    assert.ok(ok(await api.get<{ data: Course[] }>("/courses?limit=100")).data.some((c) => c.id === course.id));
    const stranger = await newPerson();
    expectProblem(await stranger.patch(`/courses/${course.id}`, { title: "Mine" }), 403, "not_instructor");
    expectProblem(await owner.patch(`/courses/${course.id}`, { status: "draft" }), 409, "already_published");
  });
});

describe("logs and metrics", () => {
  it("M2: never logs a token, an email address or a signed address", async (t) => {
    const lesson = await newLesson(teacher, (await newCourse(teacher)).id);
    const upload = await newUpload(teacher, lesson.id, 1000);
    const id = uniq("req");
    const res = await teacher.post(`/uploads/${upload.id}/part-urls`, { part_numbers: [1] }, { headers: { "x-request-id": id } });
    const signature = new URL(ok(res).data[0].url).searchParams.get("X-Amz-Signature");
    assert.ok(signature, "expected an address with an AWS signature, version 4");
    await expectNotLogged(t, id, [teacher.token, teacher.email, signature]);
  });

  it("M8: counts requests per route, without IDs and unknown paths", async () => {
    const course = await newCourse(teacher);
    ok(await teacher.get(`/courses/${course.id}`));
    await api.get("/scan-by-a-bot-1");
    const samples = await scrapeMetrics();
    // Nest calls it ":course_id". Both spellings are fine, as long as it is the template.
    for (const s of samples) if (s.labels.route) s.labels.route = s.labels.route.replace(/:(\w+)/g, "{$1}");
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/courses/{course_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    const parts = samples.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/"));
    assert.ok(!parts.some((v) => [course.id, "scan-by-a-bot-1"].includes(v)), "a label contains an ID or an unknown path");
  });
});
