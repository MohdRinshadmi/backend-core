/** Milestone M4: words, accents, typing errors and hostile input. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, collectPages, expectInvalid, expectProblem, expectStatus, requireService } from "../../tools/acceptance-kit.ts";
import { change, expectFields, newCook, newRecipe, search, SUMMARY_FIELDS, uniqTag, uniqWord, type Summary } from "./helpers.ts";

before(() => requireService());
const ids = (res: { body: { data: Summary[] } }) => res.body.data.map((r) => r.id);

describe("search", () => {
  it("finds words in titles, ingredients and descriptions, the title first", async () => {
    const cook = await newCook();
    const word = uniqWord();
    const inText = (await newRecipe(cook, { description: `Goes well with ${word}.` })).recipe.id;
    const inIngredient = (await newRecipe(cook, { ingredients: [{ name: `fresh ${word}` }] })).recipe.id;
    const inTitle = (await newRecipe(cook, { title: `Baked ${word}` })).recipe.id;
    const res = await search(word);
    expectStatus(res, 200);
    expectFields(res.body, "data next_cursor corrected_query");
    expectFields(res.body.data[0], SUMMARY_FIELDS);
    assert.deepEqual(ids(res), [inTitle, inIngredient, inText]);
    assert.equal(res.body.corrected_query, null);
  });

  it("ignores accents, case and word endings", async () => {
    const cook = await newCook();
    const tag = uniqTag();
    const { recipe } = await newRecipe(cook, { title: "Crème brûlée from the Café", ingredients: [{ name: "tomato" }], tags: [tag] });
    for (const q of ["cafe", "CAFÉ", "creme brulee", "tomatoes"]) assert.deepEqual(ids(await search(q, `&tag=${tag}`)), [recipe.id], q);
  });

  it("understands phrases, or and minus", async () => {
    const cook = await newCook();
    const tag = uniqTag();
    const make = async (title: string) => (await newRecipe(cook, { title, tags: [tag] })).recipe.id;
    const [redPepper, pepperRed, plain] = [await make("red pepper soup"), await make("pepper with red onion"), await make("plain rice")];
    const found = async (q: string) => ids(await search(q, `&tag=${tag}`)).sort();
    assert.deepEqual(await found('"red pepper"'), [redPepper]);
    assert.deepEqual(await found("pepper -onion"), [redPepper]);
    assert.deepEqual(await found("onion or rice"), [pepperRed, plain].sort());
  });

  it("combines words with filters", async () => {
    const cook = await newCook();
    const word = uniqWord();
    const quick = (await newRecipe(cook, { title: word, total_minutes: 15 })).recipe.id;
    await newRecipe(cook, { title: word, total_minutes: 90 });
    assert.deepEqual(ids(await search(word, "&max_minutes=20")), [quick]);
    expectProblem(await search(word, "&colour=red"), 422, "unsupported_filter");
  });
});

describe("typing errors", () => {
  it("are corrected, and the answer says so", async () => {
    const cook = await newCook();
    const word = uniqWord();
    const { recipe } = await newRecipe(cook, { title: `Baked ${word}` });
    const res = await search(word.slice(0, 5) + word.slice(6)); // one letter is missing
    expectStatus(res, 200);
    assert.deepEqual(ids(res), [recipe.id]);
    assert.equal(res.body.corrected_query?.toLowerCase(), word);
  });

  it("do not invent results for words that resemble nothing", async () => {
    const res = await search(uniqWord(14));
    expectStatus(res, 200);
    assert.deepEqual(res.body, { data: [], next_cursor: null, corrected_query: null });
  });
});

describe("private recipes", () => {
  it("are not found, and their words are not suggested", async () => {
    const cook = await newCook();
    const word = uniqWord();
    await newRecipe(cook, { title: word, visibility: "private" });
    for (const q of [word, word.slice(0, 5) + word.slice(6)]) {
      const res = await api.get(`/search?q=${q}`, { token: cook.token });
      expectStatus(res, 200);
      assert.deepEqual([res.body.data, res.body.corrected_query], [[], null]);
    }
  });

  it("disappear from search as soon as they become private", async () => {
    const cook = await newCook();
    const word = uniqWord();
    const { recipe, etag } = await newRecipe(cook, { title: word });
    assert.deepEqual(ids(await search(word)), [recipe.id]);
    await change(cook, recipe.id, etag, { visibility: "private" });
    assert.deepEqual(ids(await search(word)), []);
  });
});

describe("input", () => {
  it("is never a syntax error", async () => {
    for (const q of ["'; DROP TABLE recipes; --", "a & | !b", "foo:*", '"open quote', "((", "\\", "%", "the", "-", "🍅", "<script>"]) {
      const res = await search(q);
      expectStatus(res, 200);
      assert.ok(Array.isArray(res.body.data), q);
    }
    expectStatus(await api.get("/recipes"), 200); // the table is still there
  });

  it("is checked", async () => {
    expectInvalid(await api.get("/search"), "q");
    expectInvalid(await search(""), "q");
    expectInvalid(await search("x".repeat(201)), "q");
    expectInvalid(await search("zero\u0000byte"), "q");
    expectInvalid(await search("soup", "&max_minutes=0"), "max_minutes");
  });
});

describe("pages", () => {
  it("contain every hit once, although all are equally good", async () => {
    const cook = await newCook();
    const word = uniqWord();
    const made: string[] = [];
    for (let i = 0; i < 3; i++) made.push(...(await Promise.all([1, 2, 3, 4].map(() => newRecipe(cook, { title: word })))).map((s) => s.recipe.id));
    const all = await collectPages<Summary>(`/search?q=${word}&limit=5`);
    assert.deepEqual(all.map((r) => r.id).sort(), made.sort());
    const { next_cursor } = (await search(word, "&limit=5")).body;
    expectProblem(await search("soup", `&cursor=${encodeURIComponent(next_cursor)}`), 422, "invalid_cursor");
  });
});

describe("speed with the seeded data", () => {
  it("answers quickly (smoke test, k6 measures the real target)", async (t) => {
    if (process.env.SEEDED !== "true") return t.skip("SEEDED=true is not set. Load the seed data first");
    const foods = ["tomato", "onion", "garlic", "chicken", "rice", "pasta", "potato", "cheese", "lemon", "butter", "carrot"];
    const ms: number[] = [];
    for (const a of foods) for (const b of foods) {
      if (a === b) continue;
      const res = await search(`${a} ${b}`); // 110 different queries, so the cache does not help
      expectStatus(res, 200);
      ms.push(res.ms);
    }
    const p95 = ms.slice(10).sort((x, y) => x - y)[94]!; // the first ones warm up
    t.diagnostic(`search p95 = ${p95.toFixed(1)} ms`);
    assert.ok(p95 < 300, `p95 = ${p95.toFixed(0)} ms. The k6 target is 100 ms, this limit leaves room for other tests running now`);
  });
});
