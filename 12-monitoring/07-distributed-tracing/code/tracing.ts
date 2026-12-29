/**
 * Distributed tracing from scratch: four real HTTP services pass a W3C traceparent header, spans become a waterfall,
 * one service that forgets the header splits the trace, and head vs tail sampling decide which traces you keep.
 * Run: npx tsx 12-monitoring/07-distributed-tracing/code/tracing.ts
 */
import http from "node:http";
import { once } from "node:events";
import { type AddressInfo } from "node:net";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

// ── A minimal tracer: spans with trace ID, span ID and parent, the context in AsyncLocalStorage ──
type Span = { traceId: string; spanId: string; parentId?: string; service: string; name: string; start: number; end: number };
const collected: Span[] = []; // what a tracing backend (Jaeger, Tempo) would receive
const context = new AsyncLocalStorage<{ traceId: string; spanId: string }>();
const id = (bytes: number) => randomBytes(bytes).toString("hex");
async function span<T>(service: string, name: string, fn: () => Promise<T>, parent = context.getStore()): Promise<T> {
  const s: Span = { traceId: parent?.traceId ?? id(16), spanId: id(8), parentId: parent?.spanId, service, name, start: performance.now(), end: 0 };
  try { return await context.run({ traceId: s.traceId, spanId: s.spanId }, fn); } finally { s.end = performance.now(); collected.push(s); }
}
const traceparent = () => { const c = context.getStore()!; return `00-${c.traceId}-${c.spanId}-01`; }; // version-traceid-parentid-flags
const parse = (h?: string) => { const m = h?.match(/^00-([0-9a-f]{32})-([0-9a-f]{16})-0[01]$/); return m ? { traceId: m[1], spanId: m[2] } : undefined; };

// ── A service: reads the incoming header, opens a server span, and calls others with the header ──
async function service(name: string, handler: (call: (url: string, propagate?: boolean) => Promise<void>) => Promise<void>) {
  const call = (url: string, propagate = true) => span(name, `GET ${new URL(url).pathname}`, async () => {
    await fetch(url, { headers: propagate ? { traceparent: traceparent() } : {} }).then((r) => r.text());
  });
  const server = http.createServer((req, res) => {
    span(name, `${req.method} ${req.url}`, () => handler(call), parse(req.headers.traceparent as string)).then(() => res.end("ok"));
  });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, server };
}
const work = (service: string, name: string, ms: number) => span(service, name, () => sleep(ms));

function waterfall(traceId: string) {
  const spans = collected.filter((s) => s.traceId === traceId).sort((a, b) => a.start - b.start);
  const t0 = spans[0].start, depth = (s: Span): number => { const p = spans.find((x) => x.spanId === s.parentId); return p ? depth(p) + 1 : 0; };
  for (const s of spans) {
    const label = `${"  ".repeat(depth(s))}${s.service}: ${s.name}`;
    console.log(`  ${label.padEnd(40)}${String(Math.round(s.end - s.start)).padStart(4)} ms  ${" ".repeat(Math.round((s.start - t0) / 8))}${"█".repeat(Math.max(1, Math.round((s.end - s.start) / 8)))}`);
  }
  return spans;
}

async function main() {
  let parallel = false, dropHeader = false;
  const inventory = await service("inventory", async () => { await work("inventory", "SELECT stock", 40); });
  const payments = await service("payments", async () => { await work("payments", "charge card", 120); });
  const orders = await service("orders", async (call) => {
    if (parallel) await Promise.all([call(`${inventory.url}/stock`), call(`${payments.url}/charge`)]);
    else { await call(`${inventory.url}/stock`); await call(`${payments.url}/charge`, !dropHeader); }
    await work("orders", "INSERT order", 20);
  });
  const gateway = await service("gateway", async (call) => { await work("gateway", "check token", 5); await call(`${orders.url}/orders`); });
  const request = async () => { collected.length = 0; await fetch(`${gateway.url}/checkout`).then((r) => r.text()); await sleep(20); return [...new Set(collected.map((s) => s.traceId))]; };

  // 1. One request, one trace, every hop a span
  let traces = await request();
  console.log("POST /checkout, calls one after another:");
  const spans = waterfall(traces[0]);
  const total1 = spans[0].end - spans[0].start;
  assert.equal(traces.length, 1);
  assert.equal(spans.length, 11); // 4 server spans, 3 client spans, 4 spans of work
  assert.ok(spans.every((s) => s === spans[0] || spans.some((p) => p.spanId === s.parentId)), "every span has its parent in the trace");

  // The waterfall shows inventory and payments waiting for each other without need. Run them in parallel
  parallel = true;
  traces = await request();
  const root = collected.find((s) => !s.parentId)!;
  console.log(`\nthe same with inventory and payments in parallel: ${Math.round(root.end - root.start)} ms instead of ${Math.round(total1)} ms`);
  assert.ok(root.end - root.start < total1 - 25);
  parallel = false;

  // 2. One HTTP client that does not pass the header on: the trace breaks in two
  dropHeader = true;
  traces = await request();
  const orphans = collected.filter((s) => !s.parentId).map((s) => `${s.service}: ${s.name}`);
  console.log(`\norders calls payments without traceparent: ${traces.length} traces for one request. Roots: ${orphans.join(" | ")}`);
  assert.equal(traces.length, 2);
  for (const s of [inventory, payments, orders, gateway]) s.server.close();

  // 3. Sampling 10,000 traces: 1% have errors, 2% are slow. Which do you keep?
  let seed = 31;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const all = Array.from({ length: 10_000 }, () => ({ error: random() < 0.01, slow: random() < 0.02, keepDice: random() }));
  const head = all.filter((t) => t.keepDice < 0.05); // decided at the start, before anyone knows how it ends
  const tail = all.filter((t) => t.error || t.slow || t.keepDice < 0.05); // decided after the trace is complete
  const errors = all.filter((t) => t.error).length;
  console.log(`\n10,000 traces, ${errors} with errors:  head sampling 5% keeps ${head.length} traces, ${head.filter((t) => t.error).length} errors`);
  console.log(`                                  tail sampling (errors + slow + 5%) keeps ${tail.length} traces, ${tail.filter((t) => t.error).length} errors`);
  // Each of 4 services decides on its own instead of following the caller's sampled flag
  const complete = all.filter(() => [0, 1, 2, 3].every(() => random() < 0.05)).length;
  console.log(`  if each of 4 services samples 5% on its own: ${complete} complete traces of 10,000. Following the caller's flag: ${head.length}, all complete`);
  assert.equal(tail.filter((t) => t.error).length, errors);
  assert.ok(head.filter((t) => t.error).length < errors / 5 && complete < 5);
}
await main();
