/** Milestone M5: Redis makes it fast and never makes it wrong. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, burst, expectProblem, expectStatus, requireService, scrapeMetrics, statusCounts } from "../../tools/acceptance-kit.ts";
import { change, newCook, newRecipe, search, uniqWord, type Recipe, type Summary } from "./helpers.ts";

before(() => requireService());
const read = (id: string, token?: string) => api.get<Recipe>(`/recipes/${id}`, { token });

/** The value of a counter. A counter that has never been used may be missing, so it counts as 0. */
async function counter(name: string, labels: Record<string, string>): Promise<number> {
  const hits = (await scrapeMetrics()).filter((s) => s.name === name && Object.entries(labels).every(([k, v]) => s.labels[k] === v));
  return hits.reduce((sum, s) => sum + s.value, 0);
}

describe("speed", () => {
  it("comes from hits: at least 80% when some recipes are popular", async (t) => {
    const cook = await newCook();
    const recipes = await Promise.all(Array.from({ length: 20 }, () => newRecipe(cook)));
    const hits = () => counter("cache_requests_total", { cache: "recipe", result: "hit" });
    const start = await hits();
    const weights = recipes.map((_, i) => 1 / (i + 1));
    const total = weights.reduce((a, b) => a + b);
    for (let round = 0; round < 40; round++) {
      await burst(10, async () => {
        let left = Math.random() * total;
        const i = weights.findIndex((w) => (left -= w) <= 0);
        expectStatus(await read(recipes.at(i)!.recipe.id), 200);
      });
    }
    const ratio = ((await hits()) - start) / 400;
    t.diagnostic(`hit ratio of the recipe cache: ${(ratio * 100).toFixed(0)}%. k6 measures the search cache`);
    assert.ok(ratio >= 0.8, `only ${(ratio * 100).toFixed(0)}% hits`);
  });

  it("does not collapse when 500 people open one uncached recipe", async (t) => {
    const { recipe } = await newRecipe(await newCook());
    const loads = () => counter("cache_loads_total", { cache: "recipe" });
    const start = await loads();
    const results = await burst(500, () => read(recipe.id));
    assert.deepEqual(statusCounts(results), { "200": 500 });
    const grown = (await loads()) - start;
    t.diagnostic(`${grown} loads from the database. Run this file alone to see your own number: 1 is perfect, 1 per process is good`);
    assert.ok(grown >= 1, "cache_loads_total did not grow");
    assert.ok(grown <= 50, `${grown} loads for one recipe. Other tests cause a few, but not that many`);
  });
});

describe("changes", () => {
  it("are visible in the next read and the next search", async () => {
    const cook = await newCook();
    const [before, after] = [uniqWord(), uniqWord()];
    const { recipe, etag } = await newRecipe(cook, { title: before });
    const found = async (q: string) => ((await search(q)).body.data as Summary[]).map((r) => r.id);
    for (let i = 0; i < 2; i++) { // the second time comes from the cache
      assert.equal((await read(recipe.id)).body.title, before);
      assert.deepEqual(await found(before), [recipe.id]);
      assert.deepEqual(await found(after), []);
    }
    await change(cook, recipe.id, etag, { title: after });
    assert.equal((await read(recipe.id)).body.title, after);
    assert.deepEqual(await found(after), [recipe.id]);
    assert.deepEqual(await found(before), []);
  });

  it("win against readers that load the old version at the same time", async () => {
    const cook = await newCook();
    let { recipe, etag } = await newRecipe(cook, { title: "round 0" });
    for (let round = 1; round <= 30; round++) {
      const readers = burst(20, () => read(recipe.id));
      ({ recipe, etag } = await change(cook, recipe.id, etag, { title: `round ${round}` }));
      const afterwards = await read(recipe.id);
      await readers;
      const later = await read(recipe.id); // a slow reader must not have put the old version back
      for (const res of [afterwards, later]) assert.equal(res.body.title, `round ${round}`, "an old version came from the cache after the change was confirmed");
    }
  });

  it("include deletion: a deleted recipe never comes back", async () => {
    const cook = await newCook();
    for (let round = 0; round < 10; round++) {
      const word = uniqWord();
      const { recipe } = await newRecipe(cook, { title: word });
      await search(word);
      const readers = burst(20, () => read(recipe.id));
      expectStatus(await api.delete(`/recipes/${recipe.id}`, { token: cook.token }), 204);
      await readers;
      expectProblem(await read(recipe.id), 404, "not_found");
      assert.deepEqual((await search(word)).body.data, []);
    }
  });

  it("include a recipe that did not exist a moment ago", async () => {
    const cook = await newCook();
    const word = uniqWord();
    assert.deepEqual((await search(word)).body.data, []); // the empty answer is cached now
    const { recipe } = await newRecipe(cook, { title: word });
    assert.deepEqual((await search(word)).body.data.map((r: Summary) => r.id), [recipe.id]);
  });
});

describe("privacy", () => {
  it("survives the cache", async () => {
    const [cook, other] = await Promise.all([newCook(), newCook()]);
    const { recipe, etag } = await newRecipe(cook, { visibility: "private" });
    expectStatus(await read(recipe.id, cook.token), 200); // now it is cached
    expectProblem(await read(recipe.id, other.token), 404, "not_found");
    expectProblem(await read(recipe.id), 404, "not_found");
    const open = await change(cook, recipe.id, etag, { visibility: "public" });
    expectStatus(await read(recipe.id), 200);
    await change(cook, recipe.id, open.etag, { visibility: "private" });
    expectProblem(await read(recipe.id), 404, "not_found");
  });
});

describe("a small cache", () => {
  it("gives correct answers for more recipes than anybody reads in a day", async (t) => {
    if (process.env.SEEDED !== "true") return t.skip("SEEDED=true is not set. Load the seed data first");
    const wanted: Summary[] = [];
    let cursor = "";
    while (wanted.length < 1000) {
      const page = (await api.get(`/recipes?sort=created_at&limit=100${cursor}`)).body;
      wanted.push(...page.data);
      cursor = `&cursor=${encodeURIComponent(page.next_cursor)}`;
    }
    for (let round = 0; round < 2; round++) for (let i = 0; i < wanted.length; i += 50) {
      const batch = wanted.slice(i, i + 50);
      const results = await burst(batch.length, (n) => read(batch[n]!.id));
      results.forEach((r, n) => {
        assert.ok(r.status === "fulfilled" && r.value.status === 200);
        assert.deepEqual([r.value.body.id, r.value.body.title], [batch[n]!.id, batch[n]!.title]);
      });
    }
  });
});
