/** Milestone M1: writing recipes without losing changes, lists, and the grocery list. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, collectPages, expectInvalid, expectProblem, expectStatus, requireService, statusCounts } from "../../tools/acceptance-kit.ts";
import {
  change, etagOf, expectFields, newCook, newRecipe, patch, RECIPE_FIELDS, recipeInput, SUMMARY_FIELDS, uniqTag, type Recipe, type Session, type Summary,
} from "./helpers.ts";

before(() => requireService());
const get = (id: string, who?: Session) => api.get<Recipe>(`/recipes/${id}`, { token: who?.token });
const put = (who: Session | undefined, id: string, etag: string | undefined, json: object) =>
  api.put<Recipe>(`/recipes/${id}`, { token: who?.token, json, headers: etag === undefined ? {} : { "if-match": etag } });

describe("a recipe", () => {
  it("is created with a Location and defaults", async () => {
    const cook = await newCook();
    const { visibility: _, ...input } = recipeInput({ ingredients: [{ name: "salt" }] });
    const res = await api.post<Recipe>("/recipes", { token: cook.token, json: input });
    expectStatus(res, 201);
    etagOf(res);
    assert.ok(res.headers.get("location")?.endsWith(`/recipes/${res.body.id}`));
    expectFields(res.body, RECIPE_FIELDS);
    expectFields(res.body.author, "id display_name");
    assert.deepEqual(res.body.ingredients, [{ name: "salt", quantity: null, unit: null }]);
    const { visibility, description, total_minutes, tags, images, source_url } = res.body;
    assert.deepEqual({ visibility, description, total_minutes, tags, images, source_url }, { visibility: "private", description: null, total_minutes: null, tags: [], images: [], source_url: null });
    assert.deepEqual((await get(res.body.id, cook)).body, res.body);
  });

  it("reports every invalid field with its path", async () => {
    const { token } = await newCook();
    const res = await api.post("/recipes", { token, json: { title: "", servings: 0, ingredients: [{ name: "egg", quantity: -1 }, { name: "" }], steps: [], tags: ["Not A Tag"], colour: "red" } });
    expectInvalid(res, "title", "servings", "ingredients[0].quantity", "ingredients[1].name", "steps", "tags[0]", "colour");
  });

  it("refuses characters that PostgreSQL cannot store", async () => {
    const { token } = await newCook();
    expectInvalid(await api.post("/recipes", { token, json: recipeInput({ title: "zero\u0000byte" }) }), "title");
  });

  it("is replaced completely by PUT, and repeating it gives the same state", async () => {
    const cook = await newCook();
    const { recipe, etag } = await newRecipe(cook, { description: "old", total_minutes: 30, tags: ["old"] });
    const input = recipeInput({ title: "New title" });
    const once = await put(cook, recipe.id, etag, input);
    expectStatus(once, 200);
    assert.deepEqual([once.body.title, once.body.description, once.body.total_minutes, once.body.tags], ["New title", null, null, []]);
    const twice = await put(cook, recipe.id, etagOf(once), input);
    expectStatus(twice, 200);
    const { updated_at: _a, ...first } = once.body;
    const { updated_at: _b, ...second } = twice.body;
    assert.deepEqual(second, first);
  });

  it("is changed partly by PATCH", async () => {
    const cook = await newCook();
    const { recipe, etag } = await newRecipe(cook, { description: "old", total_minutes: 30 });
    const next = await change(cook, recipe.id, etag, { description: null, tags: ["quick"] });
    assert.deepEqual([next.recipe.title, next.recipe.description, next.recipe.total_minutes, next.recipe.tags], [recipe.title, null, 30, ["quick"]]);
    assert.notEqual(next.etag, etag);
    expectInvalid(await patch(cook, recipe.id, next.etag, { title: null, unknown: 1 }), "title", "unknown");
    const wrongType = await patch(cook, recipe.id, next.etag, { title: "x" }, { headers: { "content-type": "application/json" } });
    expectProblem(wrongType, 415, "unsupported_media_type");
    assert.equal(wrongType.headers.get("accept-patch"), "application/merge-patch+json");
  });

  it("can be deleted once", async () => {
    const cook = await newCook();
    const { recipe } = await newRecipe(cook);
    expectStatus(await api.delete(`/recipes/${recipe.id}`, { token: cook.token }), 204);
    expectProblem(await get(recipe.id, cook), 404, "not_found");
    expectProblem(await api.delete(`/recipes/${recipe.id}`, { token: cook.token }), 404, "not_found");
  });
});

describe("two editors", () => {
  it("must say which version they changed", async () => {
    const cook = await newCook();
    const { recipe, etag } = await newRecipe(cook);
    expectProblem(await patch(cook, recipe.id, undefined, { title: "a" }), 428, "precondition_required");
    expectProblem(await put(cook, recipe.id, undefined, recipeInput()), 428, "precondition_required");
    await change(cook, recipe.id, etag, { title: "first" });
    expectProblem(await patch(cook, recipe.id, etag, { title: "second" }), 412, "precondition_failed");
    expectProblem(await put(cook, recipe.id, etag, recipeInput()), 412, "precondition_failed");
    assert.equal((await get(recipe.id)).body.title, "first");
  });

  it("cannot overwrite each other, even at the same moment", async () => {
    const cook = await newCook();
    const { recipe, etag } = await newRecipe(cook);
    const results = await burst(20, (i) => patch(cook, recipe.id, etag, { title: `editor ${i}` }));
    assert.deepEqual(statusCounts(results), { "200": 1, "412": 19 });
    const winner = results.find((r) => r.status === "fulfilled" && r.value.status === 200) as PromiseFulfilledResult<{ body: Recipe }>;
    assert.equal((await get(recipe.id)).body.title, winner.value.body.title);
  });
});

describe("access", () => {
  it("to public recipes is open for reading, and only the author writes", async () => {
    const [author, other] = await Promise.all([newCook(), newCook()]);
    const { recipe, etag } = await newRecipe(author);
    expectStatus(await get(recipe.id), 200);
    expectStatus(await get(recipe.id, other), 200);
    expectProblem(await patch(undefined, recipe.id, etag, { title: "x" }), 401, "unauthenticated");
    expectProblem(await patch(other, recipe.id, etag, { title: "x" }), 403, "forbidden");
    expectProblem(await put(other, recipe.id, etag, recipeInput()), 403, "forbidden");
    expectProblem(await api.delete(`/recipes/${recipe.id}`, { token: other.token }), 403, "forbidden");
  });

  it("to private recipes does not even reveal that they exist", async () => {
    const [author, other] = await Promise.all([newCook(), newCook()]);
    const { recipe, etag } = await newRecipe(author, { visibility: "private" });
    expectStatus(await get(recipe.id, author), 200);
    expectProblem(await get(recipe.id), 404, "not_found");
    expectProblem(await get(recipe.id, other), 404, "not_found");
    expectProblem(await patch(other, recipe.id, etag, { title: "x" }), 404, "not_found");
    expectProblem(await api.delete(`/recipes/${recipe.id}`, { token: other.token }), 404, "not_found");
  });
});

describe("lists", () => {
  it("contain every public recipe once, in both directions", async () => {
    const cook = await newCook();
    const made: string[] = [];
    for (let i = 0; i < 12; i += 4) made.push(...(await Promise.all([1, 2, 3, 4].map(() => newRecipe(cook)))).map((s) => s.recipe.id));
    const hidden = (await newRecipe(cook, { visibility: "private" })).recipe.id;
    for (const sort of ["created_at", "-created_at"]) {
      const all = await collectPages<Summary>(`/recipes?author_id=${cook.user.id}&limit=5&sort=${sort}`, { token: cook.token });
      expectFields(all[0], SUMMARY_FIELDS);
      assert.deepEqual(all.map((r) => r.id).sort(), [...made].sort());
      const times = all.map((r) => Date.parse(r.created_at));
      assert.deepEqual(times, [...times].sort((a, b) => (sort === "created_at" ? a - b : b - a)));
    }
    const mine = await collectPages<Summary>("/me/recipes?limit=5", { token: cook.token });
    assert.deepEqual(mine.map((r) => r.id).sort(), [...made, hidden].sort());
    expectProblem(await api.get("/me/recipes"), 401, "unauthenticated");
  });

  it("can be filtered, and refuse what is not allowed", async () => {
    const cook = await newCook();
    const tag = uniqTag();
    const quick = await newRecipe(cook, { tags: [tag, "soup"], total_minutes: 10 });
    await newRecipe(cook, { tags: [tag], total_minutes: 60 });
    await newRecipe(cook, { tags: [tag] });
    assert.equal((await collectPages(`/recipes?tag=${tag}`)).length, 3);
    assert.deepEqual((await collectPages<Summary>(`/recipes?tag=${tag}&max_minutes=10`)).map((r) => r.id), [quick.recipe.id]);
    for (const limit of ["0", "101", "ten"]) expectInvalid(await api.get(`/recipes?limit=${limit}`), "limit");
    expectProblem(await api.get("/recipes?colour=red"), 422, "unsupported_filter");
    expectProblem(await api.get("/recipes?sort=title"), 422, "unsupported_sort");
    const { next_cursor } = (await api.get(`/recipes?tag=${tag}&limit=1`)).body;
    const cursor = encodeURIComponent(next_cursor);
    expectStatus(await api.get(`/recipes?tag=${tag}&limit=1&cursor=${cursor}`), 200);
    expectProblem(await api.get(`/recipes?tag=${tag}&sort=created_at&cursor=${cursor}`), 422, "invalid_cursor");
    expectProblem(await api.get(`/recipes?cursor=${cursor}`), 422, "invalid_cursor"); // other filters than before
    expectProblem(await api.get("/recipes?cursor=made-up"), 422, "invalid_cursor");
  });
});

describe("the grocery list", () => {
  const plan = (who: Session, id: string, servings: number) => api.put(`/grocery-list/recipes/${id}`, { token: who.token, json: { servings } });
  const list = async (who: Session) => {
    const res = await api.get("/grocery-list", { token: who.token });
    expectStatus(res, 200);
    return res.body as { recipes: { recipe_id: string; title: string; servings: number }[]; items: { name: string; unit: string | null; quantity: number | null; recipe_ids: string[] }[] };
  };

  it("adds up the same ingredients exactly and scales them", async () => {
    const cook = await newCook();
    const a = (await newRecipe(cook, { servings: 2, ingredients: [{ name: "Butter", quantity: 0.1, unit: "kg" }, { name: "egg", quantity: 1 }, { name: "salt" }] })).recipe;
    const b = (await newRecipe(cook, { servings: 1, ingredients: [{ name: "butter", quantity: 0.2, unit: "kg" }, { name: "butter", quantity: 1, unit: "tbsp" }] })).recipe;
    for (const [id, servings] of [[a.id, 2], [b.id, 1]] as const) expectStatus(await plan(cook, id, servings), 204);
    const first = await list(cook);
    const find = (name: string, unit: string | null, l = first) => l.items.find((i) => i.name.toLowerCase() === name && i.unit === unit);
    assert.equal(first.items.length, 4);
    assert.equal(find("butter", "kg")?.quantity, 0.3, "0.1 + 0.2 must be 0.3");
    assert.deepEqual(find("butter", "kg")?.recipe_ids.slice().sort(), [a.id, b.id].sort());
    assert.equal(find("salt", null)?.quantity, null);
    expectStatus(await plan(cook, a.id, 3), 204); // 1.5 times the recipe
    expectStatus(await plan(cook, a.id, 3), 204); // repeating it changes nothing
    const second = await list(cook);
    assert.equal(find("egg", null, second)?.quantity, 1.5);
    assert.equal(find("butter", "kg", second)?.quantity, 0.35);
    assert.equal(second.recipes.length, 2);
  });

  it("follows changes, and forgets recipes that are gone or hidden", async () => {
    const [author, cook] = await Promise.all([newCook(), newCook()]);
    const one = await newRecipe(author);
    const two = await newRecipe(author);
    for (const { recipe } of [one, two]) expectStatus(await plan(cook, recipe.id, 2), 204);
    await change(author, one.recipe.id, one.etag, { ingredients: [{ name: "milk", quantity: 1, unit: "l" }] });
    assert.ok((await list(cook)).items.some((i) => i.name === "milk"));
    await change(author, two.recipe.id, two.etag, { visibility: "private" });
    assert.deepEqual((await list(cook)).recipes.map((r) => r.recipe_id), [one.recipe.id]);
    expectStatus(await api.delete(`/recipes/${one.recipe.id}`, { token: author.token }), 204);
    assert.deepEqual(await list(cook), { recipes: [], items: [] });
  });

  it("belongs to one person", async () => {
    const [cook, other] = await Promise.all([newCook(), newCook()]);
    const open = (await newRecipe(cook)).recipe;
    const secret = (await newRecipe(cook, { visibility: "private" })).recipe;
    expectStatus(await plan(cook, open.id, 1), 204);
    assert.deepEqual((await list(other)).recipes, []);
    expectProblem(await plan(other, secret.id, 1), 404, "not_found");
    expectInvalid(await plan(cook, open.id, 0), "servings");
    for (let i = 0; i < 2; i++) expectStatus(await api.delete(`/grocery-list/recipes/${open.id}`, { token: cook.token }), 204);
    assert.deepEqual((await list(cook)).recipes, []);
    expectProblem(await api.get("/grocery-list"), 401, "unauthenticated");
  });
});
