/** Milestone M1: the base, accounts and your own folders. The tests marked M5, M6 and M8 need later parts. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  api, collectPages, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, metricSum, requireService, scrapeMetrics,
  startWithEnv, tamperJwt, uniq, unsignedJwt,
} from "../../tools/acceptance-kit.ts";
import { download, downloadUrl, expectFields, FOLDER_FIELDS, getFile, getFolder, newFile, newFolder, newUser, PASSWORD, patchFolder, tryFolder, type Folder } from "./helpers.ts";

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
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, DB_POOL_MAX: "2O", LINK_SIGNING_KEY: secret });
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

  it("M1: refuses a large body before it looks at the token", async () => {
    expectProblem(await api.post("/folders", { json: { name: "x".repeat(2_000_000), parent_id: "1" } }), 413, "payload_too_large");
  });

  it("M1: tells broken JSON and a wrong media type apart", async () => {
    const { token } = await newUser();
    const send = (body: string, type: string) => api.post("/folders", { token, body, headers: { "content-type": type } });
    expectProblem(await send('{"name": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("name=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
  });
});

describe("accounts", () => {
  it("M1: registers, signs in and refuses the second account with the same email", async () => {
    const { user, token } = await newUser();
    expectFields(user, "id email display_name root_folder_id created_at");
    assert.deepEqual((await api.get("/me", { token })).body, user);
    expectProblem(await api.post("/auth/register", { json: { email: user.email.toUpperCase(), password: PASSWORD, display_name: "Again" } }), 409, "email_taken");
  });

  it("M1: gives the same answer for an unknown email and for a wrong password", async () => {
    const { user } = await newUser();
    for (const json of [{ email: user.email, password: "wrong password 1" }, { email: `${uniq()}@example.test`, password: PASSWORD }]) {
      expectProblem(await api.post("/auth/login", { json }), 401, "invalid_credentials");
    }
  });

  it("M1: refuses missing, changed and unsigned tokens", async () => {
    const [a, b] = await Promise.all([newUser(), newUser()]);
    expectProblem(await api.get("/me"), 401, "unauthenticated");
    expectProblem(await api.get("/me", { token: tamperJwt(a.token, { sub: b.user.id }) }), 401, "unauthenticated");
    expectProblem(await api.get("/me", { token: unsignedJwt(a.token) }), 401, "unauthenticated");
  });
});

describe("own folders", () => {
  it("M1: creates, renames, lists and deletes folders", async () => {
    const dana = await newUser("Dana");
    const holiday = await newFolder(dana, dana.root, "Holiday");
    expectFields(holiday, FOLDER_FIELDS);
    assert.deepEqual([holiday.name, holiday.parent_id, holiday.role, holiday.owner], ["Holiday", dana.root, "owner", { id: dana.user.id, display_name: "Dana" }]);
    const renamed = await patchFolder(dana, holiday.id, { name: "Holiday 2027" });
    expectStatus(renamed, 200);
    assert.deepEqual((await getFolder(dana, holiday.id)).body, renamed.body);

    const inner = await newFolder(dana, holiday.id);
    expectProblem(await api.delete(`/folders/${holiday.id}`, { token: dana.token }), 409, "folder_not_empty");
    for (const id of [inner.id, holiday.id]) expectStatus(await api.delete(`/folders/${id}`, { token: dana.token }), 204);
    expectProblem(await getFolder(dana, holiday.id), 404, "not_found");
  });

  it("M1: pages through folders, newest first, and checks the cursor", async () => {
    const dana = await newUser();
    const made: string[] = [];
    for (let i = 0; i < 5; i++) made.unshift((await newFolder(dana)).id);
    const list = (query = "") => `/folders?parent_id=${dana.root}${query}`;
    assert.deepEqual((await collectPages<Folder>(list("&limit=2"), { token: dana.token })).map((f) => f.id), made);
    expectProblem(await api.get(list("&cursor=abc"), { token: dana.token }), 422, "invalid_cursor");
    expectInvalid(await api.get(list("&limit=101"), { token: dana.token }), "limit");
    expectInvalid(await api.get("/folders", { token: dana.token }), "parent_id");
  });

  it("M1: hides the folders of other people", async () => {
    const [dana, eve] = await Promise.all([newUser(), newUser()]);
    const folder = await newFolder(dana);
    for (const id of [folder.id, dana.root]) {
      expectProblem(await getFolder(eve, id), 404, "not_found");
      expectProblem(await patchFolder(eve, id, { name: "Mine" }), 404, "not_found");
      expectProblem(await tryFolder(eve, id), 404, "not_found");
      expectProblem(await api.get(`/folders?parent_id=${id}`, { token: eve.token }), 404, "not_found");
    }
  });

  it("M1: protects the root folder", async () => {
    const dana = await newUser();
    const folder = await newFolder(dana);
    expectProblem(await patchFolder(dana, dana.root, { name: "Home" }), 409, "root_folder");
    expectProblem(await patchFolder(dana, dana.root, { parent_id: folder.id }), 409, "root_folder");
    expectProblem(await api.delete(`/folders/${dana.root}`, { token: dana.token }), 409, "root_folder");
  });

  it("M6: never makes a circle, not even with two moves at the same time", async () => {
    const dana = await newUser();
    for (let round = 0; round < 8; round++) {
      const [a, b] = await Promise.all([newFolder(dana), newFolder(dana)]);
      const answers = await Promise.all([patchFolder(dana, a.id, { parent_id: b.id }), patchFolder(dana, b.id, { parent_id: a.id })]);
      assert.deepEqual(answers.map((r) => r.status).sort(), [200, 409], "exactly one of the two moves may succeed");
      expectProblem(answers.find((r) => r.status === 409)!, 409, "folder_cycle");
    }
    const self = await newFolder(dana);
    expectProblem(await patchFolder(dana, self.id, { parent_id: self.id }), 409, "folder_cycle");
  });

  it("M6: allows 20 levels, also after moving a whole branch", async () => {
    const dana = await newUser();
    let id = dana.root;
    const chain: string[] = [];
    for (let level = 1; level <= 20; level++) chain.push(id = (await newFolder(dana, id)).id);
    expectProblem(await tryFolder(dana, id), 409, "too_deep");
    const branch = await newFolder(dana);
    await newFolder(dana, branch.id);
    expectProblem(await patchFolder(dana, branch.id, { parent_id: chain[18]! }), 409, "too_deep");
    expectStatus(await patchFolder(dana, branch.id, { parent_id: chain[17]! }), 200);
  });

  it("M1: cleans names and reports every invalid field", async () => {
    const dana = await newUser();
    assert.equal((await newFolder(dana, dana.root, "../a\\b")).name, ".._a_b");
    for (const name of ["", "x".repeat(256), "a\u0000b", "a\nb", "photo\u202Egnp.exe"]) expectInvalid(await tryFolder(dana, dana.root, name), "name");
    expectInvalid(await api.post("/folders", { token: dana.token, json: { name: 5, owner_id: "1" } }), "name", "parent_id", "owner_id");
  });
});

describe("logs and metrics", () => {
  it("M5: never logs tokens, neither from headers nor from addresses", async (t) => {
    const dana = await newUser();
    const file = await newFile(dana);
    const url = await downloadUrl(dana, file.id);
    const id = uniq("req");
    assert.equal((await download(url, { "x-request-id": id })).status, 200);
    await expectNotLogged(t, id, [dana.token, new URL(url).pathname.split("/").at(-1)!]);
  });

  it("M8: counts requests per route, without IDs and unknown paths", async () => {
    const dana = await newUser();
    const file = await newFile(dana);
    expectStatus(await getFile(dana, file.id), 200);
    await api.get("/scan-by-a-bot-1");
    const samples = await scrapeMetrics();
    // Express calls it ":file_id". Both spellings are fine, as long as it is the template.
    for (const s of samples) if (s.labels.route) s.labels.route = s.labels.route.replace(/:(\w+)/g, "{$1}");
    assert.ok(metricSum(samples, "http_requests_total", { method: "GET", route: "/files/{file_id}", status: "2xx" }) > 0);
    assert.ok(metricSum(samples, "http_request_duration_seconds_count") > 0);
    const parts = samples.flatMap((s) => Object.values(s.labels)).flatMap((v) => v.split("/"));
    assert.ok(!parts.some((v) => [file.id, dana.user.id, "scan-by-a-bot-1"].includes(v)), "a label contains an ID or an unknown path");
  });
});
