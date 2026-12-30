/** Milestone M4: words and meaning together. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { api, expectInvalid, expectProblem, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { addSearchable, command, documentInput, expectFields, HIT_FIELDS, newPerson, newSpace, ok, runCommand, steadyLoad, tally, type Person, type Space } from "./helpers.ts";

const HANDBOOK = `# Kitchen

The fridge is emptied every Friday. Coffee is free.

# Emergencies

## Water

${"If water comes through the ceiling, close the valve in the cellar. It is red. ".repeat(12)}

## Power

If the lights go out, wait for five minutes. The generator starts by itself. After that, call the caretaker on 0170-5550199.

# Parking

There are 60 places. ${"Bicycles belong in the cellar. ".repeat(40)}`;
let ann: Person;
let space: Space;
before(async () => {
  await requireService();
  ann = await newPerson("Ann Author");
  space = await newSpace(ann);
  await addSearchable(ann, space.id,
    { title: "House rules", content: HANDBOOK },
    { title: "Error E-4711", content: "The certificate of the device is over. Renew it in the software center." },
    { title: "Error E-4117", content: "The paper tray of the device is empty. Fill it with paper." },
    { title: "Error E-4171", content: "The badge of the device was blocked. Ask the reception." },
    { title: "Holidays", content: "You have 30 days of holiday a year. Enter them in the people portal." },
    { title: "Lost devices", content: "If your laptop or phone disappears, call the service desk at once. We erase it from far away." },
    { title: "Web page", format: "html", content: "<html><head><title>x</title><style>.quokka{}</style></head><body><nav>Home</nav><h1>Travel</h1><p>Trains &amp; flights are booked in the <b>travel</b> portal.</p><script>var quokka = 1</script></body></html>" });
});
const search = async (query: string, more: object = {}) => ok(await ann.search(query, { space_ids: [space.id], ...more }));

describe("hybrid search", () => {
  it("finds an exact code", async () => {
    for (const code of ["E-4711", "E-4117", "E-4171"]) for (const q of [code, code.toLowerCase(), `what does ${code} mean`]) assert.equal((await search(q)).results[0]?.title, `Error ${code}`, q);
  });

  it("finds a meaning without a common word", async () => {
    assert.equal((await search("somebody stole my computer")).results[0]?.title, "Lost devices");
    assert.equal((await search("vacation")).results[0]?.title, "Holidays");
    const words = (await search("vacation", { mode: "keyword" })).results.map((r) => r.title);
    assert.ok(!words.includes("Holidays"), "keyword search must be only about words, or nobody can measure the two halves");
  });

  it("answers with one passage of each document, and says where it is", async () => {
    const res = await search("the lights went out, whom do I call");
    assert.deepEqual([res.mode, res.degraded], ["hybrid", false]);
    const titles = res.results.map((r) => r.title);
    assert.equal(new Set(titles).size, titles.length, "a document is in the list twice");
    const hit = res.results.find((r) => r.title === "House rules")!;
    expectFields(hit, HIT_FIELDS);
    expectFields(hit.passage, "heading text");
    assert.equal(hit.passage.heading, "Power");
    assert.match(hit.passage.text, /generator/);
    assert.ok(hit.passage.text.length <= 2_000, "a passage is a part of the document, and not all of it");
    const scores = res.results.map((r) => r.score);
    assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
  });

  it("reads what people see on a web page, and nothing else", async () => {
    const [hit] = (await search("how do I book a flight")).results;
    assert.equal(hit?.title, "Web page");
    assert.match(hit!.passage.text, /Trains & flights are booked in the travel portal/);
    assert.deepEqual((await search("quokka", { mode: "keyword" })).results, []);
  });

  it("checks the question", async () => {
    expectInvalid(await ann.search("", { mode: "magic", limit: 21, space_ids: [], cursor: "x" }), "query", "mode", "limit", "space_ids", "cursor");
    expectInvalid(await ann.search("x".repeat(501)), "query");
    expectProblem(await api.post("/search", { json: { query: "x" } }), 401, "unauthenticated");
    const res = await ann.search("holiday", { space_ids: [uniq("space")] });
    assert.deepEqual(ok(res).results, []);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    assert.equal((await search("e", { limit: 1, mode: "semantic" })).results.length, 1);
    for (const strange of ["\"unclosed", "AND OR NOT", "title:*", "{\"match_all\":{}}", "🅿️", "%_\\"]) expectStatus(await ann.search(strange), 200);
  });
});

describe("a new index", () => {
  it("is built and switched on while people search, and loses no change", async (t) => {
    const cmd = command("REINDEX_CMD");
    if (!cmd) return t.skip("REINDEX_CMD is not set");
    const token = await ann.token();
    const wrong: string[] = [];
    const load = steadyLoad(20, async () => {
      const res = await api.post("/search", { token, json: { query: "E-4711", space_ids: [space.id] } });
      if (res.status === 200 && res.body.results[0]?.title !== "Error E-4711") wrong.push(JSON.stringify(res.body).slice(0, 200));
      return res;
    });
    const word = uniq("during").replace("-", "");
    let building = true;
    const reindex = runCommand(cmd).finally(() => { building = false; });
    reindex.catch(() => {});
    // Changes that come during the work: the old and the new index both need them.
    let n = 0;
    while (building && n < 200) { expectStatus(await ann.post(`/spaces/${space.id}/documents`, documentInput({ title: `During ${n++}`, content: `${word} number ${n}` })), 202); await new Promise((r) => setTimeout(r, 300)); }
    await reindex;
    const results = await load.stop();
    assert.deepEqual(tally(results), { "200": results.length }, "a search failed while the index was changed");
    assert.deepEqual(wrong.slice(0, 3), [], "a search looked into an index that was not finished");
    await waitFor(async () => (await search(word, { mode: "keyword", limit: 20 })).results.length === Math.min(n, 20), { timeoutMs: 30_000, what: `${n} documents that came during the work` });
  });
});
