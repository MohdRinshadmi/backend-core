/** Milestone M6: ETags, Cache-Control and compression. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectProblem, expectStatus, requireService, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { change, etagOf, newCook, newRecipe, patch, PASSWORD, type Session } from "./helpers.ts";

before(() => requireService());
const get = (id: string, headers: Record<string, string> = {}, who?: Session) => api.get(`/recipes/${id}`, { headers, token: who?.token });
const directives = (res: ApiResponse) => (res.headers.get("cache-control") ?? "").toLowerCase().split(/,\s*/).sort();
const longRecipe = { steps: Array.from({ length: 20 }, (_, i) => `Step ${i + 1}: stir the soup slowly and taste it from time to time.`) };

describe("conditional requests", () => {
  it("answer 304 without a body, but with the caching headers", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    const first = await get(recipe.id);
    const etag = etagOf(first);
    for (const value of [etag, `"something-else", ${etag}`, `W/${etag}`]) {
      const res = await get(recipe.id, { "if-none-match": value });
      expectStatus(res, 304);
      assert.equal(res.text, "");
      assert.equal(res.headers.get("etag"), etag);
      assert.deepEqual(directives(res), directives(first));
      assert.match(res.headers.get("vary") ?? "", /accept-encoding/i);
    }
    const next = await change(cook, recipe.id, etag, { title: "Changed" });
    const res = await get(recipe.id, { "if-none-match": etag });
    expectStatus(res, 200);
    assert.equal(res.body.title, "Changed");
    assert.notEqual(next.etag, etag);
  });

  it("do not tell strangers that a private recipe exists", async () => {
    const [cook, other] = await Promise.all([newCook(), newCook()]);
    const { recipe } = await newRecipe(cook, { visibility: "private" });
    const etag = etagOf(await get(recipe.id, {}, cook));
    expectStatus(await get(recipe.id, { "if-none-match": etag }, cook), 304);
    expectProblem(await get(recipe.id, { "if-none-match": etag }), 404, "not_found");
    expectProblem(await get(recipe.id, { "if-none-match": etag }, other), 404, "not_found");
    expectProblem(await get(recipe.id, { "if-none-match": "*" }), 404, "not_found");
  });

  it("work with HEAD", async () => {
    const { recipe } = await newRecipe(await newCook());
    const headers = { "accept-encoding": "identity" };
    const [full, head] = await Promise.all([get(recipe.id, headers), api.head(`/recipes/${recipe.id}`, { headers })]);
    expectStatus(head, 200);
    assert.equal(head.text, "");
    assert.equal(etagOf(head), etagOf(full));
    assert.deepEqual(directives(head), directives(full));
  });
});

describe("Cache-Control", () => {
  it("separates public from private data", async () => {
    const cook = await newCook();
    const open = (await newRecipe(cook)).recipe.id;
    const hidden = (await newRecipe(cook, { visibility: "private" })).recipe.id;
    assert.deepEqual(directives(await get(open)), ["no-cache", "public"]);
    assert.deepEqual(directives(await get(hidden, {}, cook)), ["no-cache", "private"]);
    const list = await api.get("/grocery-list", { token: cook.token });
    assert.deepEqual(directives(list), ["no-cache", "private"]);
    expectStatus(await api.get("/grocery-list", { token: cook.token, headers: { "if-none-match": etagOf(list) } }), 304);
    expectStatus(await api.put(`/grocery-list/recipes/${open}`, { token: cook.token, json: { servings: 1 } }), 204);
    expectStatus(await api.get("/grocery-list", { token: cook.token, headers: { "if-none-match": etagOf(list) } }), 200);
  });

  it("keeps tokens and errors out of every cache", async () => {
    const cook = await newCook();
    const login = await api.post("/auth/login", { json: { email: cook.user.email, password: PASSWORD } });
    for (const res of [login, await get("no-such-recipe"), await api.get("/me")]) assert.ok(directives(res).includes("no-store"), `${res.status} without no-store`);
  });
});

describe("compression", () => {
  it("is used for larger JSON, in a coding that the client accepts", async () => {
    const { recipe } = await newRecipe(await newCook(), longRecipe);
    const coding = async (accept: string) => {
      const res = await get(recipe.id, { "accept-encoding": accept });
      expectStatus(res, 200);
      assert.equal(res.body.id, recipe.id);
      assert.match(res.headers.get("vary") ?? "", /accept-encoding/i, "Vary is needed with every coding, also without one");
      return res.headers.get("content-encoding");
    };
    assert.equal(await coding("gzip"), "gzip");
    assert.ok(["br", "gzip"].includes((await coding("gzip, br")) ?? ""));
    assert.equal(await coding("gzip, br;q=0"), "gzip");
    assert.equal(await coding("identity"), null);
  });

  it("is not used for small answers", async () => {
    const res = await api.get("/healthz", { headers: { "accept-encoding": "gzip, br" } });
    assert.equal(res.headers.get("content-encoding"), null);
  });

  it("does not break ETags", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook, longRecipe);
    const zipped = await get(recipe.id, { "accept-encoding": "gzip" });
    const plain = await get(recipe.id, { "accept-encoding": "identity" });
    assert.notEqual(etagOf(zipped), etagOf(plain), "a strong ETag stands for exact bytes, and these differ");
    expectStatus(await get(recipe.id, { "accept-encoding": "gzip", "if-none-match": etagOf(zipped) }), 304);
    expectStatus(await get(recipe.id, { "accept-encoding": "identity", "if-none-match": etagOf(plain) }), 304);
    expectStatus(await patch(cook, recipe.id, etagOf(zipped), { title: "Edited in a browser" }), 200);
    expectProblem(await patch(cook, recipe.id, etagOf(plain), { title: "Too late" }), 412, "precondition_failed");
  });
});
