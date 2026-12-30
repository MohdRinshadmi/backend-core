/** Milestone M1: several services behind one door, and tokens that are really checked. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, config, expectBaselineHeaders, expectInvalid, expectNotLogged, expectProblem, expectStatus, requireService, sleep, startWithEnv, statusCounts, tamperJwt, uniq, unsignedJwt } from "../../tools/acceptance-kit.ts";
import { expectFields, newGroup, newPerson, newSpace, ok, tokensOf, type Me, type Person, type Space } from "./helpers.ts";

let ann: Person;
before(async () => { await requireService(); ann = await newPerson("Ann Author"); });

describe("the door", () => {
  it("reports health, readiness and version", async () => {
    const [health, ready, version] = await Promise.all([api.get("/healthz"), api.get("/readyz"), api.get("/version")]);
    assert.deepEqual(ok(health), { status: "ok" });
    expectStatus(ready, 200);
    assert.ok(ok(version).version && version.body.revision, "version and revision must not be empty");
  });

  it("shows nothing of the inside", async () => {
    for (const path of ["/metrics", "/embeddings", "/docs", "/redoc", "/openapi.json", "/_search", "/connectors"]) {
      const res = await api.get(path);
      assert.equal(res.status, 404, `${path} can be reached from outside`);
    }
  });

  it("echoes a valid request ID, replaces an invalid one, and sends the baseline headers", async () => {
    const id = uniq("req");
    assert.equal((await api.get("/healthz", { headers: { "x-request-id": id } })).headers.get("x-request-id"), id);
    assert.match((await api.get("/healthz", { headers: { "x-request-id": "has space" } })).headers.get("x-request-id") ?? "", /^[A-Za-z0-9._-]{1,128}$/);
    for (const path of ["/healthz", "/me", "/no-such-page"]) expectBaselineHeaders(await api.get(path));
  });

  it("refuses to start with a broken configuration and names every problem", async (t) => {
    if (!config.appStartCmd) return t.skip("APP_START_CMD is not set");
    const res = await startWithEnv(config.appStartCmd, { DATABASE_URL: undefined, EMBEDDER_TIMEOUT_MS: "2O0" });
    assert.equal(res.timedOut, false, "the service kept running without DATABASE_URL");
    assert.notEqual(res.exitCode, 0);
    assert.match(res.output, /DATABASE_URL/i);
    assert.match(res.output, /EMBEDDER_TIMEOUT_MS/i, "report all problems together, not only the first");
  });
});

describe("errors", () => {
  it("use problem details, also for unknown paths and methods", async () => {
    expectProblem(await api.get("/no-such-page"), 404, "not_found");
    const res = await api.delete("/healthz");
    expectProblem(res, 405, "method_not_allowed");
    assert.match(res.headers.get("allow") ?? "", /\bGET\b/);
  });

  it("tell large bodies, broken JSON and wrong media types apart", async () => {
    const send = (body: string, type: string) => ann.send("POST", "/spaces", { body, headers: { "content-type": type } });
    expectProblem(await send(JSON.stringify({ name: "x".repeat(70_000) }), "application/json"), 413, "payload_too_large");
    expectProblem(await send('{"name": ', "application/json"), 400, "malformed_json");
    expectProblem(await send("name=a", "application/x-www-form-urlencoded"), 415, "unsupported_media_type");
  });

  it("report every invalid field at once", async () => {
    expectInvalid(await ann.post("/spaces", { name: "", color: "red" }), "name", "color");
    for (const limit of ["0", "101", "ten", ""]) expectInvalid(await ann.get(`/spaces?limit=${limit}`), "limit");
    expectProblem(await ann.get("/spaces?cursor=made-up"), 422, "invalid_cursor");
  });
});

describe("tokens", () => {
  it("are checked completely", async () => {
    const token = await ann.token();
    const other = (await tokensOf(ann.email, "askdocs-tests-other-audience")).access_token;
    const bad = { none: undefined, nonsense: "hello", changed: tamperJwt(token, { sub: uniq("somebody") }), unsigned: unsignedJwt(token), "for another service": other };
    for (const [what, t] of Object.entries(bad)) assert.equal(expectProblem(await api.get("/me", t ? { token: t } : {}), 401, "unauthenticated").status, 401, what);
  });

  it("end", async () => {
    const short = (await tokensOf(ann.email, "askdocs-tests-short")).access_token;
    // One second of life, and up to 5 seconds of tolerance for clocks that differ.
    await sleep(7_000);
    expectProblem(await api.get("/me", { token: short }), 401, "unauthenticated");
  });

  it("make a person exist, once", async () => {
    const me = ok(await ann.get<Me>("/me"));
    expectFields(me, "id email display_name groups");
    assert.deepEqual([me.email, me.display_name, me.groups], [ann.email, "Ann Author", []]);
    const results = await burst(10, () => ann.get<Me>("/me"));
    assert.deepEqual(statusCounts(results), { "200": 10 });
    for (const r of results) assert.equal((r as PromiseFulfilledResult<{ body: Me }>).value.body.id, me.id);
  });

  it("and texts never end up in the logs", async (t) => {
    const [id, secret] = [uniq("req"), uniq("confidential")];
    expectStatus(await ann.post("/spaces", { name: secret }, { headers: { "x-request-id": id } }), 201);
    await expectNotLogged(t, id, [await ann.token(), ann.email, secret]);
  });
});

describe("spaces and groups", () => {
  it("belong to the person who made them", async () => {
    const space = await newSpace(ann);
    expectFields(space, "id name role created_at");
    assert.equal(space.role, "owner");
    const made = [space.id, (await newSpace(ann)).id, (await newSpace(ann)).id];
    const list = await ann.all<Space>("/spaces?limit=2");
    assert.deepEqual(list.filter((s) => made.includes(s.id)).map((s) => s.id), made.reverse());
    const bob = await newPerson("Bob Reader");
    expectProblem(await bob.get(`/spaces/${space.id}`), 404, "not_found");
    const group = await newGroup(ann, bob);
    assert.deepEqual(ok(await bob.get<Me>("/me")).groups.map((g) => g.id), [group.id]);
    expectProblem(await bob.put(`/groups/${group.id}/members/${ann.id}`), 404, "not_found");
    expectProblem(await ann.put(`/groups/${group.id}/members/${uniq("user")}`), 404, "not_found");
  });
});
