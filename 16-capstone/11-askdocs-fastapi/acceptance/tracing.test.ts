/** Milestone M7: one request, one trace, although it goes through a database and an event log. */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { api, env, expectStatus, requireService, uniq, waitFor } from "../../tools/acceptance-kit.ts";
import { addSearchable, documentInput, newPerson, newSpace, ok, searchable, type Doc, type Person, type Space } from "./helpers.ts";

const TEMPO = env("TEMPO_URL", "http://localhost:3200").replace(/\/+$/, "");
const LOKI = env("LOKI_URL", "http://localhost:3100").replace(/\/+$/, "");
let ann: Person;
let space: Space;
before(async () => {
  await requireService();
  await requireService(`${TEMPO}/ready`);
  ann = await newPerson("Ann Author");
  space = await newSpace(ann);
  await addSearchable(ann, space.id, { title: "Holidays", content: "You have 30 days of holiday a year." });
});

interface Span { service: string; name: string; id: string; parent: string; attributes: Record<string, unknown> }
const valueOf = (v: Record<string, unknown>) => Object.values(v)[0];
const attributesOf = (list: { key: string; value: Record<string, unknown> }[] = []) => Object.fromEntries(list.map((a) => [a.key, valueOf(a.value)]));
/** Tempo writes the IDs of spans in base64, the standard in hex. */
const hex = (id = "") => (/^[0-9a-f]{16}$/.test(id) ? id : Buffer.from(id, "base64").toString("hex"));
async function readTrace(traceId: string): Promise<Span[]> {
  const res = await api.get(`${TEMPO}/api/v2/traces/${traceId}`, { headers: { accept: "application/json" } });
  if (res.status === 404) return [];
  expectStatus(res, 200);
  const trace = res.body.trace ?? {};
  return ((trace.resourceSpans ?? trace.batches ?? []) as any[]).flatMap((r) => (r.scopeSpans ?? []).flatMap((s: any) => (s.spans as any[]).map((x) => ({
    service: String(attributesOf(r.resource?.attributes)["service.name"]), name: x.name, id: hex(x.spanId), parent: hex(x.parentSpanId), attributes: attributesOf(x.attributes),
  }))));
}
const newTrace = () => { const [trace, span] = [randomBytes(16).toString("hex"), randomBytes(8).toString("hex")]; return { trace, span, headers: { traceparent: `00-${trace}-${span}-01` } }; };
/** Spans arrive late, and the collector waits before it decides. So this asks for up to a minute. */
const traceWith = (traceId: string, ...services: string[]) => waitFor(async () => {
  const spans = await readTrace(traceId);
  const seen = new Set(spans.map((s) => s.service));
  const missing = services.filter((s) => !seen.has(s));
  assert.deepEqual(missing, [], `the trace ${traceId} has spans of: ${[...seen].join(", ") || "nobody"}`);
  return spans;
}, { timeoutMs: 60_000, intervalMs: 1_000, what: `a trace with ${services.join(", ")}. Is TRACE_KEEP_PERCENT 100 for the tests?` });
/** Every span hangs on another one of the same trace, or on the span of the client. */
function expectConnected(spans: Span[], root: string): void {
  const ids = new Set(spans.map((s) => s.id));
  const lost = spans.filter((s) => s.parent !== root && !ids.has(s.parent)).map((s) => `${s.service}: ${s.name}`);
  assert.deepEqual(lost, [], "these spans have a parent that nobody has sent");
}

describe("a trace", () => {
  it("follows a search to the embedder and into the index", async () => {
    const { trace, span, headers } = newTrace();
    ok(await ann.post("/search", { query: "vacation", space_ids: [space.id] }, { headers }));
    const spans = await traceWith(trace, "askdocs-api", "askdocs-embedder");
    expectConnected(spans, span);
    const entry = spans.find((s) => s.service === "askdocs-api" && s.parent === span);
    assert.ok(entry, "the first span of the API must be a child of the caller's span");
    assert.equal(entry.attributes["http.route"], "/search");
    const systems = spans.map((s) => String(s.attributes["db.system.name"] ?? s.attributes["db.system"] ?? ""));
    assert.ok(systems.some((s) => /opensearch|elasticsearch/.test(s)), "the call to OpenSearch is missing");
    assert.ok(systems.some((s) => /postgresql/.test(s)), "the check of the rights in PostgreSQL is missing");
  });

  it("follows a document through the worker, the event log and the indexer", async () => {
    const { trace, span, headers } = newTrace();
    const doc = ok(await ann.post<Doc>(`/spaces/${space.id}/documents`, documentInput({ content: "A trace goes through this text." }), { headers }), 202);
    await searchable(ann, doc.id);
    const spans = await traceWith(trace, "askdocs-api", "askdocs-worker", "askdocs-indexer", "askdocs-embedder");
    expectConnected(spans, span);
  });

  it("contains no question, no text and no person", async () => {
    const [{ trace, headers }, word, text] = [newTrace(), uniq("private"), uniq("content")];
    ok(await ann.post("/search", { query: `is ${word} true`, space_ids: [space.id] }, { headers }));
    const second = newTrace();
    ok(await ann.post(`/spaces/${space.id}/documents`, documentInput({ content: text }), { headers: second.headers }), 202);
    const all = JSON.stringify([await traceWith(trace, "askdocs-api", "askdocs-embedder"), await traceWith(second.trace, "askdocs-api", "askdocs-worker")]);
    for (const secret of [word, text, ann.email, (await ann.token()).slice(-40)]) assert.ok(!all.includes(secret), "a trace is read by many people. It must not contain what somebody asks or writes");
  });

  it("is not broken by a bad header", async () => {
    for (const traceparent of ["hello", "00-00000000000000000000000000000000-0000000000000000-01", `00-${"z".repeat(32)}-${"1".repeat(16)}-01`]) {
      expectStatus(await ann.post("/search", { query: "holiday" }, { headers: { traceparent } }), 200);
    }
  });
});

describe("the logs", () => {
  it("of all services can be found with the ID of the trace", async () => {
    await requireService(`${LOKI}/ready`);
    const { trace, headers } = newTrace();
    const doc = ok(await ann.post<Doc>(`/spaces/${space.id}/documents`, documentInput({ content: "This one is logged." }), { headers }), 202);
    await searchable(ann, doc.id);
    const query = encodeURIComponent(`{service_name=~"askdocs-.+"} |= "${trace}"`);
    await waitFor(async () => {
      const res = await api.get(`${LOKI}/loki/api/v1/query_range?query=${query}&since=10m&limit=200`);
      expectStatus(res, 200);
      const services = new Set((res.body.data.result as { stream: Record<string, string> }[]).map((r) => r.stream.service_name));
      for (const s of ["askdocs-api", "askdocs-worker", "askdocs-indexer"]) assert.ok(services.has(s), `no line of ${s} has the ID of the trace. Found: ${[...services].join(", ") || "nothing"}`);
      return true;
    }, { timeoutMs: 45_000, intervalMs: 1_000, what: "log lines of three services in Loki" });
  });

  it("have few labels", async () => {
    const res = await api.get(`${LOKI}/loki/api/v1/series?match[]=${encodeURIComponent('{service_name=~"askdocs-.+"}')}&since=1h`);
    expectStatus(res, 200);
    const labels = new Set((res.body.data as Record<string, string>[]).flatMap((s) => Object.keys(s)));
    for (const bad of ["trace_id", "traceID", "span_id", "request_id", "user_id", "document_id"]) assert.ok(!labels.has(bad), `${bad} is a label. Then each value makes a new stream`);
  });
});
