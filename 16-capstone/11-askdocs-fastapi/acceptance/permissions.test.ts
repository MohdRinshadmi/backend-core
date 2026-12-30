/** Milestone M5: search finds only what somebody may read. Not even a hint about the rest. */
import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { config, expectInvalid, expectProblem, expectStatus, requireService, uniq, waitFor, type ApiResponse } from "../../tools/acceptance-kit.ts";
import { addDocument, addSearchable, documentInput, grant, newGroup, newPerson, newSpace, ok, searchable, type Doc, type Person, type Readers, type Space } from "./helpers.ts";

let owner: Person, editor: Person, reader: Person, stranger: Person;
before(async () => { await requireService(); [owner, editor, reader, stranger] = await Promise.all([newPerson("Olga Owner"), newPerson("Edda Editor"), newPerson("Rico Reader"), newPerson("Stig Stranger")]); });
const word = () => uniq("secret").replace("-", "");
/** A space with an editor, a reader, and one document with a word that is nowhere else. */
async function setUp(): Promise<{ space: Space; doc: Doc; w: string }> {
  const [space, w] = [await newSpace(owner), word()];
  await grant(owner, space.id, { type: "user", id: editor.id, role: "editor" }, { type: "user", id: reader.id, role: "reader" });
  const [doc] = await addSearchable(owner, space.id, { title: `About ${w}`, content: `The plan is called ${w}.` });
  return { space, doc: doc!, w };
}
const sees = async (p: Person, w: string) => (await p.finds(w, { mode: "keyword" })).length === 1;
const appears = (p: Person, w: string) => waitFor(() => sees(p, w), { timeoutMs: 5_000, what: "a new right to arrive in search" });

describe("the table of rights", () => {
  it("holds for every route", async () => {
    const { space, doc } = await setUp();
    const wiki = { name: "Wiki", url: `http://${config.receiverHost}:1/feed` }; // nobody answers there
    const source = ok(await owner.post<{ id: string }>(`/spaces/${space.id}/sources`, wiki), 201);
    const input = () => documentInput({ title: doc.title, content: "Changed." });
    // [what, call, owner, editor, reader, stranger]
    const table: [string, (p: Person) => Promise<ApiResponse>, number, number, number, number][] = [
      ["read the space", (p) => p.get(`/spaces/${space.id}`), 200, 200, 200, 404],
      ["list documents", (p) => p.get(`/spaces/${space.id}/documents`), 200, 200, 200, 404],
      ["read a document", (p) => p.get(`/documents/${doc.id}`), 200, 200, 200, 404],
      ["read its text", (p) => p.get(`/documents/${doc.id}/content`), 200, 200, 200, 404],
      ["read grants", (p) => p.get(`/spaces/${space.id}/grants`), 200, 403, 403, 404],
      ["create", (p) => p.post(`/spaces/${space.id}/documents`, documentInput()), 202, 202, 403, 404],
      ["change", (p) => p.put(`/documents/${doc.id}`, input()), 202, 202, 403, 404],
      ["set readers", (p) => p.put(`/documents/${doc.id}/readers`, { restricted: false, readers: [] }), 200, 200, 403, 404],
      ["create a source", (p) => p.post(`/spaces/${space.id}/sources`, wiki), 201, 403, 403, 404],
      ["start a sync", (p) => p.post(`/sources/${source.id}/syncs`), 202, 403, 403, 404],
      ["change grants", (p) => p.put(`/spaces/${space.id}/grants`, { grants: [{ type: "user", id: editor.id, role: "editor" }, { type: "user", id: reader.id, role: "reader" }] }), 200, 403, 403, 404],
      ["delete", (p) => p.delete(`/documents/${doc.id}`), 204, 404, 404, 404],
    ];
    for (const [what, call, ...expected] of table) {
      for (const [i, p] of [stranger, reader, editor, owner].entries()) {
        const res = await call(p);
        const wanted = expected[3 - i]!;
        if (what === "delete" && p !== owner && p !== stranger) { if (p === reader) expectProblem(res, 403, "not_allowed"); else expectStatus(res, 204); continue; }
        if (what === "delete" && p === owner) { expectProblem(res, 404, "not_found"); continue; } // the editor was faster
        assert.equal(res.status, wanted, `${what} as ${p.email === owner.email ? "owner" : p === editor ? "editor" : p === reader ? "reader" : "stranger"}: ${res.text.slice(0, 200)}`);
        if (wanted === 403) expectProblem(res, 403, "not_allowed");
        if (wanted === 404) expectProblem(res, 404, "not_found");
      }
    }
  });

  it("is checked for nonsense", async () => {
    const { space } = await setUp();
    const put = (grants: unknown) => owner.put(`/spaces/${space.id}/grants`, { grants });
    expectInvalid(await put([{ type: "user", role: "reader" }, { type: "everyone", id: "x", role: "reader" }, { type: "robot", id: "x", role: "admin" }]), "grants[0].id", "grants[1].id", "grants[2].type", "grants[2].role");
    expectInvalid(await put([{ type: "user", id: uniq("user"), role: "reader" }]), "grants[0].id");
    expectInvalid(await put([{ type: "user", id: reader.id, role: "reader" }, { type: "user", id: reader.id, role: "editor" }]), "grants[1].id");
  });
});

describe("search", () => {
  it("shows a document to those who may read it, and to nobody else", async () => {
    const { w } = await setUp();
    for (const p of [owner, editor, reader]) assert.ok(await sees(p, w), "somebody with a right cannot find the document");
    for (const mode of ["hybrid", "keyword", "semantic"]) {
      const res = ok(await stranger.search(`the plan ${w}`, { mode }));
      assert.ok(!JSON.stringify(res).includes(w), `${mode} search shows a document of others`);
      assert.deepEqual(Object.keys(res).sort(), ["degraded", "mode", "results"], "a number of hidden results is a hint, too");
    }
  });

  it("fills the list, although most of the best results are hidden", async () => {
    const [hidden, open, w] = [await newSpace(owner), await newSpace(owner), word()];
    await grant(owner, open.id, { type: "user", id: reader.id, role: "reader" });
    // 60 better results that the reader must not see, and 5 weaker ones that they may see.
    await addSearchable(owner, hidden.id, ...Array.from({ length: 60 }, (_, i) => ({ title: `${w} ${w}`, content: `${w} ${w} ${w} ${i}` })));
    await addSearchable(owner, open.id, ...Array.from({ length: 5 }, (_, i) => ({ title: `Open ${i}`, content: `${"Many other words are here. ".repeat(20)} And ${w}.` })));
    for (const mode of ["hybrid", "keyword", "semantic"]) {
      const titles = (await waitFor(async () => { const f = await reader.finds(w, { mode, limit: 5 }); return f.length === 5 && f; }, { timeoutMs: 5_000, what: `5 results for ${mode}. Do you filter only after the search?` }));
      assert.ok(titles.every((t) => !t.includes(w)));
    }
  });

  it("knows groups, everyone, and the strongest role", async () => {
    const [space, w] = [await newSpace(owner), word()];
    const group = await newGroup(owner, reader);
    await addSearchable(owner, space.id, { content: `It is ${w}.` });
    assert.ok(!(await sees(reader, w)));
    await grant(owner, space.id, { type: "group", id: group.id, role: "reader" });
    await appears(reader, w);
    assert.ok(!(await sees(stranger, w)));
    await grant(owner, space.id, { type: "group", id: group.id, role: "editor" }, { type: "everyone", role: "reader" });
    await appears(stranger, w);
    expectStatus(await reader.post(`/spaces/${space.id}/documents`, documentInput()), 202);
    expectProblem(await stranger.post(`/spaces/${space.id}/documents`, documentInput()), 403, "not_allowed");
  });
});

describe("a right that is taken away", () => {
  it("is gone when the answer comes: grant, group, restriction and deletion", async () => {
    const [space, w] = [await newSpace(owner), word()];
    const group = await newGroup(owner, reader);
    const [doc] = await addSearchable(owner, space.id, { content: `It is ${w}.` });
    const give = async () => { await grant(owner, space.id, { type: "group", id: group.id, role: "reader" }); await appears(reader, w); };
    const take: [string, () => Promise<unknown>, () => Promise<unknown>][] = [
      ["the grant", () => grant(owner, space.id), give],
      ["the membership", async () => expectStatus(await owner.delete(`/groups/${group.id}/members/${reader.id}`), 204), async () => { expectStatus(await owner.put(`/groups/${group.id}/members/${reader.id}`), 204); await appears(reader, w); }],
      ["a restriction", async () => ok(await owner.put(`/documents/${doc!.id}/readers`, { restricted: true, readers: [] })), async () => { ok(await owner.put(`/documents/${doc!.id}/readers`, { restricted: false, readers: [] })); await appears(reader, w); }],
      ["a deletion", async () => expectStatus(await owner.delete(`/documents/${doc!.id}`), 204), async () => {}],
    ];
    await give();
    for (const [what, remove, restore] of take) {
      // The reader searches all the time, so that a cache would have the old answer.
      let searching = true;
      let removedAt = Infinity;
      const late: number[] = [];
      const loops = Array.from({ length: 4 }, async () => {
        while (searching) { const started = performance.now(); if ((await sees(reader, w)) && started > removedAt) late.push(Math.round(started - removedAt)); }
      });
      await remove();
      removedAt = performance.now();
      await new Promise((r) => setTimeout(r, 1_500));
      searching = false;
      await Promise.all(loops);
      assert.deepEqual(late.slice(0, 5), [], `${what}: searches that began so many ms after the answer still found the document`);
      expectProblem(await reader.get(`/documents/${doc!.id}`), 404, "not_found");
      await restore();
    }
  });
});

describe("a restricted document", () => {
  it("is visible only to its list and to the owner", async () => {
    const { space, doc, w } = await setUp();
    const set = async (rule: Readers) => ok(await owner.put<Readers>(`/documents/${doc.id}/readers`, rule));
    assert.deepEqual(await set({ restricted: true, readers: [{ type: "user", id: reader.id }] }), { restricted: true, readers: [{ type: "user", id: reader.id }] });
    await appears(reader, w);
    assert.ok(await sees(owner, w));
    assert.ok(!(await sees(editor, w)), "an editor who is not on the list");
    expectProblem(await editor.put(`/documents/${doc.id}`, documentInput()), 404, "not_found");
    assert.deepEqual(await editor.all(`/spaces/${space.id}/documents`), []);
    // On the list, but without a right for the space.
    await set({ restricted: true, readers: [{ type: "user", id: reader.id }, { type: "user", id: stranger.id }] });
    assert.ok(!(await sees(stranger, w)));
    expectInvalid(await owner.put(`/documents/${doc.id}/readers`, { restricted: false, readers: [{ type: "user", id: reader.id }] }), "readers");
  });

  it("stays restricted when its text changes, also in the moment of the change", async () => {
    const { doc } = await setUp();
    ok(await owner.put(`/documents/${doc.id}/readers`, { restricted: true, readers: [] }));
    const w = word();
    expectStatus(await owner.put(`/documents/${doc.id}`, documentInput({ content: `Now it is ${w}.` })), 202);
    let leaked = false;
    await Promise.all([searchable(owner, doc.id), (async () => { for (let i = 0; i < 30; i++) leaked ||= await sees(reader, w); })()]);
    assert.ok(!leaked && !(await sees(reader, w)));
    assert.ok(await sees(owner, w));
  });

  it("can be created without a moment in which everybody sees it", async () => {
    // A space of its own is the answer: nobody has a right there until the owner gives one.
    const [space, w] = [await newSpace(owner), word()];
    const d = await addDocument(owner, space.id, { content: `It is ${w}.` });
    ok(await owner.put(`/documents/${d.id}/readers`, { restricted: true, readers: [] }));
    await grant(owner, space.id, { type: "everyone", role: "reader" });
    await searchable(owner, d.id);
    assert.ok(!(await sees(stranger, w)));
  });
});
