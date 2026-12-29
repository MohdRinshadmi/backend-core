/**
 * The architecture of OpenTelemetry in miniature: an API that libraries call and that does nothing without an SDK,
 * span processors that batch and drop instead of hurting the app, a collector that filters, redacts and fans out,
 * and logs and exemplars that point to traces.
 * Run: npx tsx 12-monitoring/08-opentelemetry/code/otel.ts
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, randomBytes } from "node:crypto";
import assert from "node:assert/strict";

type Attrs = Record<string, string | number | boolean>;
type SpanData = { traceId: string; spanId: string; parentId?: string; name: string; attributes: Attrs; resource: Attrs; error?: boolean };
interface Processor { onEnd(span: SpanData): void }

// ── The API: what libraries and your code depend on. Without an SDK, every call is a cheap no-op ──
const context = new AsyncLocalStorage<{ traceId: string; spanId: string }>();
type Tracer = { startActiveSpan<T>(name: string, attributes: Attrs, fn: () => T): T };
const noop: Tracer = { startActiveSpan: (_n, _a, fn) => fn() };
let globalProvider: { getTracer(name: string): Tracer } = { getTracer: () => noop };
const api = { getTracer: (name: string) => globalProvider.getTracer(name), setGlobalTracerProvider: (p: typeof globalProvider) => { globalProvider = p; } };

// ── The SDK: creates real spans, adds the resource, hands finished spans to processors ──
function tracerProvider(resource: Attrs, processors: Processor[]) {
  return { getTracer: (): Tracer => ({
    startActiveSpan(name, attributes, fn) {
      const parent = context.getStore();
      const span: SpanData = { traceId: parent?.traceId ?? randomBytes(16).toString("hex"), spanId: randomBytes(8).toString("hex"), parentId: parent?.spanId, name, attributes, resource };
      try { return context.run({ traceId: span.traceId, spanId: span.spanId }, fn); } finally { processors.forEach((p) => p.onEnd(span)); }
    },
  }) };
}
type Exporter = { calls: number; received: SpanData[]; up: boolean; export(batch: SpanData[]): boolean };
const exporter = (): Exporter => ({ calls: 0, received: [], up: true, export(batch) { this.calls++; if (!this.up) return false; this.received.push(...batch); return true; } });
// Simple: one export per span, and nothing limits what is waiting while the backend is down
const simple = (e: Exporter) => ({ pending: [] as SpanData[], onEnd(s: SpanData) { if (!e.export([s])) this.pending.push(s); } });
// Batch: a bounded queue, sent in batches of 512. When full, new spans are dropped and counted
const batch = (e: Exporter, maxQueue = 2048, size = 512) => ({ queue: [] as SpanData[], dropped: 0,
  onEnd(s: SpanData) {
    if (this.queue.length >= size) this.flush(); // a full batch is sent (the real one also flushes on a timer)
    if (this.queue.length >= maxQueue) { this.dropped++; return; } // backend still down: never block, never grow
    this.queue.push(s);
  },
  flush() { if (e.up) while (this.queue.length) e.export(this.queue.splice(0, size)); } });

// A library, instrumented only against the API
const library = { query: (sql: string) => api.getTracer("pg-lib").startActiveSpan("db.query", { "db.system": "postgresql", "db.query.text": sql }, () => sql.length) };
const handleRequest = (route: string, extra: Attrs = {}) => api.getTracer("shop").startActiveSpan(`GET ${route}`, { "http.route": route, ...extra }, () => library.query("SELECT 1"));

// 1. API without SDK: no spans, almost no cost. With an SDK: real spans, from the same library code
let t = performance.now();
for (let i = 0; i < 1_000_000; i++) handleRequest("/products");
const noopMs = performance.now() - t;
const RESOURCE = { "service.name": "shop-api", "service.version": "2.4.1", "deployment.environment": "production" };
const e1 = exporter(), p1 = batch(e1);
api.setGlobalTracerProvider(tracerProvider(RESOURCE, [p1]));
for (let i = 0; i < 1000; i++) handleRequest("/products");
p1.flush();
console.log(`API only, no SDK: 1,000,000 requests instrumented in ${noopMs.toFixed(0)} ms, 0 spans.  With the SDK: ${e1.received.length} spans from 1,000 requests`);
const child = e1.received.find((s) => s.name === "db.query")!;
console.log(`  a library span: ${JSON.stringify({ name: child.name, parent: child.parentId?.slice(0, 6) + "…", attributes: child.attributes, resource: child.resource })}`);
assert.equal(e1.received.length, 2000);
assert.ok(e1.received.some((s) => s.spanId === child.parentId), "the library span's parent is the request span");

// 2. Simple vs batch processor: 100,000 spans, and the backend is down for the middle 60,000
const [es, eb] = [exporter(), exporter()];
const [ps, pb] = [simple(es), batch(eb)];
api.setGlobalTracerProvider(tracerProvider(RESOURCE, [ps, pb]));
let maxQueued = 0;
for (let i = 0; i < 50_000; i++) {
  es.up = eb.up = !(i >= 10_000 && i < 40_000); // each request makes 2 spans
  handleRequest("/products");
  maxQueued = Math.max(maxQueued, ps.pending.length);
}
pb.flush();
console.log(`\n100,000 spans, backend down for 60,000 of them:`);
console.log(`  simple processor: ${es.calls.toLocaleString("en")} export calls, ${maxQueued.toLocaleString("en")} spans piled up in memory`);
console.log(`  batch processor:  ${eb.calls.toLocaleString("en")} export calls, at most 2,048 in memory, ${pb.dropped.toLocaleString("en")} dropped and counted`);
assert.ok(es.calls === 100_000 && eb.calls < 200 && maxQueued === 60_000);
assert.ok(pb.dropped > 57_000 && pb.dropped < 60_000);
assert.equal(eb.received.length + pb.dropped, 100_000); // everything else arrived, including what waited in the queue

// 3. The collector: receive → process (drop health checks, delete secrets, hash emails, batch) → export to two backends
const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);
const pipeline = [
  (spans: SpanData[]) => spans.filter((s) => s.attributes["http.route"] !== "/health"), // filter processor
  (spans: SpanData[]) => spans.map((s) => { const { "http.request.header.authorization": _, ...rest } = s.attributes; return { ...s, attributes: rest }; }), // attributes: delete
  (spans: SpanData[]) => spans.map((s) => (typeof s.attributes["user.email"] === "string" ? { ...s, attributes: { ...s.attributes, "user.email": hash(s.attributes["user.email"] as string) } } : s)), // attributes: hash
];
const [jaeger, vendor] = [exporter(), exporter()];
const e3 = exporter();
api.setGlobalTracerProvider(tracerProvider(RESOURCE, [{ onEnd: (s) => e3.export([s]) }]));
for (let i = 0; i < 300; i++) handleRequest(i % 3 === 0 ? "/health" : "/checkout", { "http.request.header.authorization": "Bearer eyJ.secret", "user.email": "ada@example.com" });
const processed = pipeline.reduce((spans, step) => step(spans), e3.received.filter((s) => s.parentId === undefined));
for (const backend of [jaeger, vendor]) backend.export(processed); // fan-out: switching vendors changes the collector, not the apps
const text = JSON.stringify(vendor.received);
console.log(`\ncollector: ${e3.received.filter((s) => !s.parentId).length} request spans in, ${processed.length} out to each of 2 backends. Secrets: ${text.includes("eyJ.secret") ? "leaked" : "removed"}. Emails: ${text.includes("ada@") ? "plain" : "hashed"}`);
assert.equal(processed.length, 200);
assert.deepEqual(jaeger.received, vendor.received);
assert.ok(!text.includes("eyJ.secret") && !text.includes("ada@example.com"));

// 4. Correlation: every log line carries the active trace, and a histogram bucket keeps an exemplar trace ID
const logs: { msg: string; trace_id?: string }[] = [];
const log = (msg: string) => logs.push({ msg, trace_id: context.getStore()?.traceId });
const buckets = [0.1, 0.5, 2.5], exemplars = new Map<number, { value: number; traceId: string }>();
const observe = (seconds: number) => { const b = buckets.find((x) => seconds <= x) ?? Infinity; exemplars.set(b, { value: seconds, traceId: context.getStore()!.traceId }); };
api.setGlobalTracerProvider(tracerProvider(RESOURCE, []));
for (let i = 0; i < 500; i++) api.getTracer("shop").startActiveSpan("GET /checkout", {}, () => { const s = i === 321 ? 2.1 : 0.05; log(s > 1 ? "slow payment provider" : "ok"); observe(s); });
const slowTrace = exemplars.get(2.5)!.traceId;
console.log(`\nthe 2.5 s bucket's exemplar points to trace ${slowTrace.slice(0, 8)}…, whose logs say: "${logs.filter((l) => l.trace_id === slowTrace).map((l) => l.msg).join()}"`);
assert.deepEqual(logs.filter((l) => l.trace_id === slowTrace).map((l) => l.msg), ["slow payment provider"]);
