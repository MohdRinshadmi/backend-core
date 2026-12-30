/** Milestones M9 and M10: whole journeys, and what they look like while something is broken. Tests with commands need the cluster for themselves. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, expectProblem, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { addSearchable, command, grant, newPerson, newSource, newSpace, ok, percentile, runCommand, steadyLoad, sync, tally, Wiki, type Person, type SearchResult } from "./helpers.ts";

let ann: Person, bob: Person, wiki: Wiki;
before(async () => { await requireService(); [ann, bob, wiki] = await Promise.all([newPerson("Ann Author"), newPerson("Bob Reader"), Wiki.start()]); });
after(async () => { await wiki?.server.close(); });

describe("a whole journey", () => {
  it("goes from a page in the wiki to an answer for a colleague, and back out", async () => {
    const [space, code] = [await newSpace(ann), uniq("K").replace("-", "")];
    wiki.set("garage", `# Garage\n\n## The gate\n\nIf the gate does not open, type the code ${code} and wait.\n\n## Washing\n\nCars are washed on Monday.`, "Garage");
    wiki.set("other", "# Lunch\n\nSoup on Tuesday.", "Lunch");
    const source = await newSource(ann, space.id, wiki.url);
    assert.equal((await sync(ann, source.id)).created, 2);
    await grant(ann, space.id, { type: "user", id: bob.id, role: "reader" });
    const ask = async () => ok(await bob.search("I am standing in front of a closed barrier", { space_ids: [space.id] })).results[0];
    const hit = await waitFor(async () => { const h = await ask(); return h?.title === "Garage" && h; }, { timeoutMs: 15_000, what: "the page of the wiki in Bob's search" });
    assert.ok(hit.passage.text.includes(code));
    assert.equal(hit.passage.heading, "The gate");

    wiki.set("garage", "# Garage\n\nThe gate is always open now.", "Garage");
    assert.equal((await sync(ann, source.id)).updated, 1);
    await waitFor(async () => { const h = await ask(); return h && !h.passage.text.includes(code); }, { timeoutMs: 15_000, what: "the new text" });
    wiki.pages.delete("garage");
    assert.equal((await sync(ann, source.id)).deleted, 1);
    assert.notEqual((await ask())?.title, "Garage");
  });
});

describe("without the embedder", () => {
  it("people still find words, quickly, and are told the truth", async (t) => {
    const [stop, start] = [command("EMBEDDER_STOP_CMD"), command("EMBEDDER_START_CMD")];
    if (!stop || !start) return t.skip("EMBEDDER_STOP_CMD and EMBEDDER_START_CMD are not set");
    const space = await newSpace(ann);
    await addSearchable(ann, space.id, { title: "Error E-4711", content: "The certificate is over." });
    const token = await ann.token();
    const ask = () => api.post<SearchResult>("/search", { token, json: { query: "E-4711 certificate", space_ids: [space.id] } });
    const wrong: string[] = [];
    const load = steadyLoad(20, async () => { const r = await ask(); if (r.status === 200 && r.body.results[0]?.title !== "Error E-4711") wrong.push(r.text.slice(0, 200)); return r; });
    let results: { status: string; ms: number }[] = [];
    try {
      await runCommand(stop);
      await waitFor(async () => ok(await ask()).degraded === true, { timeoutMs: 45_000, intervalMs: 300, what: "an honest \"degraded: true\"" });
      const calm = await Promise.all(Array.from({ length: 20 }, async (_, i) => { await sleep(i * 100); return (await ask()).ms; }));
      assert.ok(percentile(calm, 95) < 500, `p95 is ${Math.round(percentile(calm, 95))} ms. Do not wait for somebody who has been silent for a while`);
      expectProblem(await ann.search("certificate", { mode: "semantic", space_ids: [space.id] }), 503, "search_unavailable");
    } finally { results = await load.stop(); await runCommand(start); }
    assert.deepEqual(tally(results), { "200": results.length }, "a search failed because the embedder was gone");
    assert.deepEqual(wrong.slice(0, 3), []);
    await waitFor(async () => ok(await ask()).degraded === false, { timeoutMs: 120_000, intervalMs: 500, what: "normal search after the return of the embedder" });
  });
});

describe("without the index", () => {
  it("everything can be built again from PostgreSQL", async (t) => {
    const [drop, rebuild] = [command("INDEX_DROP_CMD"), command("REINDEX_CMD")];
    if (!drop || !rebuild) return t.skip("INDEX_DROP_CMD and REINDEX_CMD are not set");
    const [space, w] = [await newSpace(ann), uniq("again").replace("-", "")];
    await addSearchable(ann, space.id, ...Array.from({ length: 20 }, (_, i) => ({ title: `Document ${i}`, content: `Number ${i} says ${w}. ${i % 2 ? "It is about boats." : "It is about gardens."}` })));
    const ask = () => ann.search(`${w} sailing`, { space_ids: [space.id], limit: 20 });
    const before = ok(await ask()).results.map((r) => r.document_id);
    assert.equal(before.length, 20);
    const started = performance.now();
    await runCommand(drop);
    const during = await ask();
    if (during.status !== 200) expectProblem(during, 503, "search_unavailable");
    else assert.equal(ok(during).results.length, 0);
    await runCommand(rebuild, 900_000);
    const after = await waitFor(async () => { const r = await ask(); return r.status === 200 && r.body.results.length === 20 && r.body.results.map((x) => x.document_id); }, { timeoutMs: 60_000, intervalMs: 500, what: "all documents in the new index" });
    t.diagnostic(`the index was back after ${Math.round((performance.now() - started) / 1000)} s`);
    assert.deepEqual([...after].sort(), [...before].sort());
  });
});

describe("a deployment", () => {
  it("fails no request at 100 per second", async (t) => {
    const cmd = command("ROLLOUT_CMD");
    if (!cmd) return t.skip("ROLLOUT_CMD is not set");
    const space = await newSpace(ann);
    await addSearchable(ann, space.id, { title: "Holidays", content: "You have 30 days of holiday a year." });
    const token = await ann.token();
    let n = 0;
    const load = steadyLoad(100, () => (n++ % 5 === 0 ? api.post("/search", { token, json: { query: "vacation", space_ids: [space.id] } }) : api.get(`/spaces/${space.id}`, { token })));
    let results: { status: string; ms: number }[] = [];
    try { await sleep(2_000); await runCommand(cmd, 300_000); await sleep(3_000); } finally { results = await load.stop(); }
    t.diagnostic(`${results.length} requests during the rollout, p99 ${Math.round(percentile(results.map((r) => r.ms), 99))} ms`);
    assert.deepEqual(tally(results), { "200": results.length });
  });
});
