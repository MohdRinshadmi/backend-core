/** Milestone M2: reading a wiki that is slow, rude and sometimes away. */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { burst, env, expectInvalid, expectProblem, expectStatus, requireService, statusCounts, uniq, waitFor, type MockReply } from "../../tools/acceptance-kit.ts";
import { addDocument, counts, DOCUMENT_FIELDS, documentInput, expectFields, newPerson, newSource, newSpace, ok, operator, sync, SYNC_FIELDS, Wiki, type DeadLetter, type Doc, type Person, type Source, type Space } from "./helpers.ts";

const HTTP_TIMEOUT = Number(env("HTTP_TIMEOUT_MS", "2000"));
let ann: Person;
const wikis: Wiki[] = [];
before(async () => { await requireService(); ann = await newPerson("Ann Author"); });
after(async () => { await Promise.all(wikis.map((w) => w.server.close())); });
async function setUp(pages: number): Promise<{ wiki: Wiki; space: Space; source: Source; docs: () => Promise<Doc[]> }> {
  const wiki = await Wiki.start();
  wikis.push(wiki);
  for (let i = 1; i <= pages; i++) wiki.set(`p${i}`, `# Page ${i}\n\nThis is page number ${i}.`);
  const space = await newSpace(ann);
  return { wiki, space, source: await newSource(ann, space.id, wiki.url), docs: () => ann.all<Doc>(`/spaces/${space.id}/documents?limit=100`) };
}
const deadLetters = async (syncId: string) => ok(await operator.get<{ data: DeadLetter[] }>(`/dead-letters?sync_id=${syncId}`)).data;

describe("a document", () => {
  it("is saved first, and processed later", async () => {
    const space = await newSpace(ann);
    const input = documentInput({ content: "# Heading\n\nText with ümläuts and 日本語." });
    const doc = ok(await ann.post<Doc>(`/spaces/${space.id}/documents`, input), 202);
    expectFields(doc, DOCUMENT_FIELDS);
    assert.deepEqual([doc.version, doc.title, doc.restricted, doc.source], [1, input.title, false, null]);
    assert.deepEqual(ok(await ann.get(`/documents/${doc.id}/content`)), { document_id: doc.id, version: 1, ...input });
    const next = ok(await ann.put<Doc>(`/documents/${doc.id}`, { ...input, content: "New" }), 202);
    assert.deepEqual([next.id, next.version], [doc.id, 2]);
    expectInvalid(await ann.post(`/spaces/${space.id}/documents`, { title: "", format: "pdf", content: "x".repeat(200_001), tags: [] }), "title", "format", "content", "tags");
  });

  it("without any text fails with a reason, and does not block the next one", async () => {
    const space = await newSpace(ann);
    const empty = await addDocument(ann, space.id, { format: "html", content: "<script>alert(1)</script><style>p{}</style>  " });
    const failed = await waitFor(async () => { const d = ok(await ann.get<Doc>(`/documents/${empty.id}`)); return d.status === "failed" && d; }, { timeoutMs: 15_000, what: "the document to fail" });
    assert.equal(failed.failure?.code, "no_text");
  });

  it("is created once for one key", async () => {
    const [space, input, idempotencyKey] = [await newSpace(ann), documentInput(), uniq("key")];
    const results = await burst(10, () => ann.post<Doc>(`/spaces/${space.id}/documents`, input, { idempotencyKey }));
    const c = statusCounts(results);
    assert.equal((c["202"] ?? 0) + (c["409"] ?? 0), 10, JSON.stringify(c));
    const again = await ann.post<Doc>(`/spaces/${space.id}/documents`, input, { idempotencyKey });
    expectStatus(again, 202);
    assert.equal(again.headers.get("idempotent-replayed"), "true");
    assert.equal((await ann.all(`/spaces/${space.id}/documents`)).length, 1);
    expectProblem(await ann.post(`/spaces/${space.id}/documents`, documentInput(), { idempotencyKey }), 422, "idempotency_key_reused");
  });
});

describe("a sync", () => {
  it("creates, updates and deletes, and reads only what has changed", async () => {
    const { wiki, source, docs } = await setUp(5);
    wiki.pageSize = 2;
    const first = await sync(ann, source.id);
    expectFields(first, SYNC_FIELDS);
    assert.deepEqual([first.status, counts(first)], ["done", { created: 5, updated: 0, unchanged: 0, deleted: 0, failed: 0 }]);
    const before = await docs();
    assert.deepEqual(before.map((d) => d.source?.page_id).sort(), ["p1", "p2", "p3", "p4", "p5"]);

    wiki.set("p2", "# Page 2\n\nChanged.");
    wiki.pages.delete("p3");
    wiki.set("p6", "New.");
    const second = await sync(ann, source.id);
    assert.deepEqual([second.status, counts(second)], ["done", { created: 1, updated: 1, unchanged: 3, deleted: 1, failed: 0 }]);
    assert.deepEqual([wiki.asked("/pages/p1"), wiki.asked("/pages/p2")], [1, 2], "an unchanged page was read again");
    const now = await docs();
    assert.deepEqual(now.map((d) => d.source?.page_id).sort(), ["p1", "p2", "p4", "p5", "p6"]);
    const p2 = now.find((d) => d.source?.page_id === "p2")!;
    assert.deepEqual([p2.id, p2.version], [before.find((d) => d.source?.page_id === "p2")!.id, 2], "a changed page keeps its document");
    expectProblem(await ann.put(`/documents/${p2.id}`, documentInput()), 409, "managed_by_source");
  });

  it("is polite: 60 pages, and only a few at the same time", async () => {
    const { wiki, source } = await setUp(60);
    const s = await sync(ann, source.id);
    assert.equal(s.created, 60);
    assert.ok(wiki.busiest <= 8, `${wiki.busiest} requests at the same time. The wiki belongs to somebody else`);
    assert.ok(wiki.busiest >= 2, "one after the other is too slow for 10,000 pages");
  });

  it("runs only once at the same time", async () => {
    const { wiki, source } = await setUp(3);
    wiki.fault = (path) => (path === "/pages/p1" ? { delayMs: 1_000, body: "slow", headers: { "content-type": "text/plain" } } : undefined);
    const results = await burst(5, () => ann.post(`/sources/${source.id}/syncs`));
    assert.deepEqual(statusCounts(results), { "202": 1, "409": 4 });
    for (const r of results) if (r.status === "fulfilled" && r.value.status === 409) expectProblem(r.value, 409, "sync_running");
  });

  it("reads only hosts that somebody has allowed", async () => {
    const space = await newSpace(ann);
    for (const url of ["http://169.254.169.254/latest/meta-data", "http://localhost:5432/", "file:///etc/passwd", "https://example.com/feed", "not an address"]) {
      expectInvalid(await ann.post(`/spaces/${space.id}/sources`, { name: "Bad", url }), "url");
    }
  });

  it("does not follow the feed to other hosts", async () => {
    const { wiki, source } = await setUp(1);
    wiki.fault = (path) => (path === "/feed" ? { json: { pages: [{ id: "evil", title: "Evil", url: "http://169.254.169.254/latest/meta-data", updated_at: new Date().toISOString() }, { id: "p1", title: "Good", url: `${wiki.server.url}/pages/p1`, updated_at: new Date().toISOString() }], next: null } } : undefined);
    const s = await sync(ann, source.id);
    assert.deepEqual([s.status, s.created, s.failed], ["done_with_errors", 1, 1]);
    const [dead] = await deadLetters(s.id);
    assert.deepEqual([dead?.page_id, dead?.attempts], ["evil", 1], "this will never be right, so there is no second try");
  });
});

describe("a wiki with bad days", () => {
  it("is asked again after errors, but not for ever, and not after a clear no", async () => {
    const { wiki, source } = await setUp(5);
    const faults: Record<string, (n: number) => MockReply | undefined> = {
      "/pages/p1": (n) => (n <= 2 ? { status: 503 } : undefined),
      "/pages/p2": (n) => (n === 1 ? { destroy: true } : undefined),
      "/pages/p3": () => ({ status: 500 }),
      "/pages/p4": () => ({ status: 404 }),
    };
    wiki.fault = (path) => faults[path]?.(wiki.asked(path));
    const s = await sync(ann, source.id);
    assert.deepEqual([s.status, s.created, s.failed], ["done_with_errors", 3, 2]);
    assert.deepEqual(["p1", "p2", "p3", "p4", "p5"].map((p) => wiki.asked(`/pages/${p}`)), [3, 2, 4, 1, 1], "RETRY_DELAYS_MS has three waiting times, so there are four tries");
    const dead = await deadLetters(s.id);
    assert.deepEqual(dead.map((d) => [d.page_id, d.attempts]).sort(), [["p3", 4], ["p4", 1]]);

    // Somebody has repaired the wiki.
    wiki.fault = () => undefined;
    const p3 = dead.find((d) => d.page_id === "p3")!;
    assert.ok(ok(await operator.post<DeadLetter>(`/dead-letters/${p3.id}/replay`), 202).replayed_at);
    await waitFor(async () => (await ann.all<Doc>(`/spaces/${source.space_id}/documents`)).some((d) => d.source?.page_id === "p3"), { timeoutMs: 15_000, what: "the page after the replay" });
    expectProblem(await operator.post(`/dead-letters/${p3.id}/replay`), 409, "already_replayed");
    expectProblem(await ann.get("/operations/dead-letters"), 401, "unauthenticated");
  });

  it("cannot keep a worker busy by not answering", async () => {
    const { wiki, source } = await setUp(2);
    wiki.fault = (path) => (path === "/pages/p1" && wiki.asked(path) === 1 ? { delayMs: HTTP_TIMEOUT * 5, body: "too late" } : undefined);
    const started = performance.now();
    const s = await sync(ann, source.id);
    assert.deepEqual([s.status, s.created], ["done", 2]);
    assert.ok(performance.now() - started < HTTP_TIMEOUT * 5, "the worker waited until the answer came. HTTP_TIMEOUT_MS is a limit for the whole request");
  });

  it("says when it wants to be asked again", async () => {
    const { wiki, source } = await setUp(1);
    wiki.fault = (path) => (path === "/pages/p1" && wiki.asked(path) === 1 ? { status: 429, headers: { "retry-after": "3" } } : undefined);
    assert.equal((await sync(ann, source.id)).created, 1);
    const [a, b] = wiki.server.requests.filter((r) => r.path === "/pages/p1").map((r) => r.receivedAt);
    assert.ok(b! - a! >= 2_900, `asked again after ${b! - a!} ms, but Retry-After was 3 s`);
  });

  it("does not delete anything if the feed breaks off or is nonsense", async () => {
    const { wiki, source, docs } = await setUp(4);
    wiki.pageSize = 2;
    await sync(ann, source.id);
    wiki.fault = (path) => (path.startsWith("/feed?from=") ? { status: 500 } : undefined);
    const broken = await sync(ann, source.id);
    assert.deepEqual([broken.status, broken.failure?.code, broken.deleted], ["failed", "feed_unavailable", 0]);
    wiki.fault = (path) => (path === "/feed" ? { body: "<html>We are moving!</html>", headers: { "content-type": "text/html" } } : undefined);
    assert.equal((await sync(ann, source.id)).failure?.code, "feed_invalid");
    assert.equal((await docs()).length, 4);
  });

  it("must confirm that it wants to lose most of its pages", async () => {
    const { wiki, source, docs } = await setUp(4);
    await sync(ann, source.id);
    for (const p of ["p1", "p2", "p3"]) wiki.pages.delete(p);
    const s = await sync(ann, source.id);
    assert.deepEqual([s.status, s.failure?.code, s.deleted, (await docs()).length], ["failed", "too_many_deletions", 0, 4]);
    const sure = await sync(ann, source.id, { confirm_deletions: true });
    assert.deepEqual([sure.status, sure.deleted, (await docs()).length], ["done", 3, 1]);
  });
});
