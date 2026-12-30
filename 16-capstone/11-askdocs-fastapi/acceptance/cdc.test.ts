/** Milestone M3: the index follows the database, in the right order, and forgets nothing after a crash. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { expectStatus, requireService, sleep, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { addDocument, addSearchable, command, documentInput, getDocument, newPerson, newSpace, ok, runCommand, searchable, type Doc, type Person } from "./helpers.ts";

let ann: Person;
before(async () => { await requireService(); ann = await newPerson("Ann Author"); });
const only = (spaceId: string) => ({ space_ids: [spaceId], mode: "keyword" });

describe("a change", () => {
  it("can be found within five seconds", async (t) => {
    const space = await newSpace(ann);
    await addSearchable(ann, space.id, { content: "The first one is slower, because connections are new." });
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const word = uniq("word").replace("-", "");
      const started = performance.now();
      const doc = await addDocument(ann, space.id, { content: `Look for ${word} here.` });
      await waitFor(async () => (await ann.finds(word, only(space.id))).includes(doc.title), { timeoutMs: 5_000, what: "the new document in search" });
      times.push(performance.now() - started);
    }
    t.diagnostic(`from "saved" to "found": ${times.map((ms) => `${Math.round(ms)} ms`).join(", ")}`);
  });

  it("replaces the old text completely", async () => {
    const space = await newSpace(ann);
    const [old, fresh] = [uniq("old").replace("-", ""), uniq("new").replace("-", "")];
    const long = (word: string, sections: number) => Array.from({ length: sections }, (_, i) => `# Part ${i}\n\n${"Some words about nothing. ".repeat(60)} ${word}`).join("\n\n");
    const [doc] = await addSearchable(ann, space.id, { title: "Report", content: long(old, 6) });
    assert.deepEqual(await ann.finds(old, only(space.id)), ["Report"]);
    expectStatus(await ann.put(`/documents/${doc!.id}`, documentInput({ title: "Report", content: long(fresh, 2) })), 202);
    const now = await searchable(ann, doc!.id);
    assert.deepEqual([now.version, now.searchable_version], [2, 2]);
    const hits = ok(await ann.search(fresh, only(space.id))).results;
    assert.deepEqual(hits.map((h) => [h.document_id, h.version]), [[doc!.id, 2]]);
    assert.deepEqual(await ann.finds(old, only(space.id)), [], "the new version has fewer passages, and the old ones are still there");
  });

  it("wins only if it is the newest one", async () => {
    const space = await newSpace(ann);
    const docs = await addSearchable(ann, space.id, {}, {}, {});
    const words = Array.from({ length: 20 }, () => uniq("w").replace("-", ""));
    // Twenty versions in a row, as fast as possible, for three documents.
    await Promise.all(docs.map(async (d) => { for (const w of words) expectStatus(await ann.put(`/documents/${d.id}`, documentInput({ title: d.title, content: `Now it says ${w}.` })), 202); }));
    for (const d of docs) assert.equal((await searchable(ann, d.id, 30_000)).searchable_version, 21);
    await sleep(2_000); // time for an old event that comes too late
    assert.equal((await ann.finds(words.at(-1)!, only(space.id))).length, 3);
    for (const w of [words[0]!, words[10]!, words[18]!]) assert.deepEqual(await ann.finds(w, only(space.id)), [], "an old event has overwritten a newer document");
  });

  it("is also a deletion, and nothing comes back", async () => {
    const space = await newSpace(ann);
    const word = uniq("gone").replace("-", "");
    const [doc, fast] = [(await addSearchable(ann, space.id, { content: `It says ${word}.` }))[0]!, await addDocument(ann, space.id, { content: `It says ${word}, too.` })];
    // The second one is deleted before anybody has indexed it.
    for (const d of [doc, fast]) expectStatus(await ann.delete(`/documents/${d.id}`), 204);
    assert.deepEqual(await ann.finds(word, only(space.id)), []);
    await sleep(6_000);
    assert.deepEqual(await ann.finds(word, only(space.id)), [], "a late event has brought a deleted document back");
  });

  it("comes in a crowd, too: 100 documents at once", async () => {
    const space = await newSpace(ann);
    const word = uniq("crowd").replace("-", "");
    const docs = await addSearchable(ann, space.id, ...Array.from({ length: 100 }, (_, i) => ({ title: `Crowd ${i}`, content: `Number ${i} says ${word}.` })));
    assert.equal(docs.length, 100);
    assert.equal((await ann.finds(word, { ...only(space.id), limit: 20 })).length, 20);
  });
});

describe("the indexer", () => {
  it("goes on where it stopped", async (t) => {
    const [stop, start] = [command("INDEXER_STOP_CMD"), command("INDEXER_START_CMD")];
    if (!stop || !start) return t.skip("INDEXER_STOP_CMD and INDEXER_START_CMD are not set");
    const space = await newSpace(ann);
    const word = uniq("later").replace("-", "");
    const [kept, removed] = await addSearchable(ann, space.id, { title: "Kept", content: "Old." }, { title: "Removed", content: `${word} is here.` }) as [Doc, Doc];
    await runCommand(stop);
    try {
      expectStatus(await ann.put(`/documents/${kept.id}`, documentInput({ title: "Kept", content: `${word} is new.` })), 202);
      const added = await addDocument(ann, space.id, { title: "Added", content: `${word} is added.` });
      expectStatus(await ann.delete(`/documents/${removed.id}`), 204);
      await sleep(3_000);
      const waiting = await getDocument(ann, added.id);
      assert.deepEqual([waiting.status, waiting.searchable_version], ["processing", null], "nobody works, and the document still says that it can be found");
      assert.equal((await getDocument(ann, kept.id)).searchable_version, 1);
    } finally { await runCommand(start); }
    await waitFor(async () => { const f = await ann.finds(word, only(space.id)); assert.deepEqual(f.sort(), ["Added", "Kept"]); return true; }, { timeoutMs: 60_000, intervalMs: 500, what: "all changes from the time without an indexer" });
  });
});
