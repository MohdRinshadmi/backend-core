/**
 * Prometheus in miniature: counters, gauges and histograms in the text format, scraped over real HTTP;
 * rate() across a restart; why counters beat "reset on read"; and how labels multiply series.
 * Run: npx tsx 12-monitoring/04-metrics-and-prometheus/code/prometheus.ts
 */
import http from "node:http";
import { once } from "node:events";
import { type AddressInfo } from "node:net";
import assert from "node:assert/strict";

let seed = 13;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
type Labels = Record<string, string>;
const key = (l: Labels) => Object.keys(l).sort().map((k) => `${k}="${l[k]}"`).join(",");

// ── A client library: three metric types and the text format Prometheus scrapes ──
class Counter {
  values = new Map<string, number>();
  constructor(readonly name: string, readonly help: string) {}
  inc(labels: Labels, by = 1) { this.values.set(key(labels), (this.values.get(key(labels)) ?? 0) + by); } // only ever goes up
  expose() { return [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} counter`, ...[...this.values].map(([k, v]) => `${this.name}{${k}} ${v}`)]; }
}
class Gauge extends Counter {
  set(labels: Labels, v: number) { this.values.set(key(labels), v); } // goes up and down
  override expose() { return super.expose().map((l) => l.replace(" counter", " gauge")); }
}
class Histogram {
  series = new Map<string, { buckets: number[]; sum: number; count: number }>();
  constructor(readonly name: string, readonly help: string, readonly bounds = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5]) {}
  observe(labels: Labels, seconds: number) {
    const s = this.series.get(key(labels)) ?? this.series.set(key(labels), { buckets: this.bounds.map(() => 0), sum: 0, count: 0 }).get(key(labels))!;
    this.bounds.forEach((b, i) => { if (seconds <= b) s.buckets[i]++; }); // cumulative: "how many were at most b"
    s.sum += seconds; s.count++;
  }
  expose() {
    return [`# HELP ${this.name} ${this.help}`, `# TYPE ${this.name} histogram`, ...[...this.series].flatMap(([k, s]) => [
      ...this.bounds.map((b, i) => `${this.name}_bucket{${k},le="${b}"} ${s.buckets[i]}`), `${this.name}_bucket{${k},le="+Inf"} ${s.count}`,
      `${this.name}_sum{${k}} ${s.sum.toFixed(3)}`, `${this.name}_count{${k}} ${s.count}`])];
  }
}
const parse = (text: string) => new Map(text.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => { const i = l.lastIndexOf(" "); return [l.slice(0, i), Number(l.slice(i + 1))] as const; }));

async function main() {
  // 1. An app exposes /metrics. Prometheus pulls it every 15 s
  const requests = new Counter("http_requests_total", "Requests handled.");
  const inFlight = new Gauge("http_requests_in_flight", "Requests being handled now.");
  const duration = new Histogram("http_request_duration_seconds", "Time to handle a request.");
  for (let i = 0; i < 1000; i++) {
    const route = random() < 0.7 ? "/products" : "/checkout", status = random() < 0.02 ? "500" : "200";
    requests.inc({ method: "GET", route, status });
    duration.observe({ route }, route === "/checkout" ? 0.08 + random() * 0.4 : 0.005 + random() * 0.06);
  }
  inFlight.set({}, 7);
  const server = http.createServer((_req, res) => { res.setHeader("content-type", "text/plain; version=0.0.4"); res.end([requests, inFlight, duration].flatMap((m) => m.expose()).join("\n") + "\n"); });
  server.listen(0, "127.0.0.1"); await once(server, "listening");
  const body = await (await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/metrics`)).text();
  server.close();
  const scraped = parse(body);
  console.log("GET /metrics (first lines):");
  body.split("\n").slice(0, 7).forEach((l) => console.log(`  ${l}`));
  console.log(`  … ${body.split("\n").length} lines in total`);
  const total = [...scraped].filter(([k]) => k.startsWith("http_requests_total")).reduce((s, [, v]) => s + v, 0);
  assert.equal(total, 1000);
  assert.equal(scraped.get('http_request_duration_seconds_bucket{route="/products",le="+Inf"}'), scraped.get('http_request_duration_seconds_count{route="/products"}'));

  // 2. rate(): the per-second increase of a counter, even across a restart that resets it to 0
  const samples: [number, number][] = [];
  let value = 0;
  for (let t = 0; t <= 600; t += 15) { if (t === 360) value = 0; samples.push([t, value]); value += 50 * 15; } // 50 req/s, restart at minute 6
  const naive = (samples.at(-1)![1] - samples[0][1]) / 600;
  let increase = 0;
  for (let i = 1; i < samples.length; i++) { const [prev, cur] = [samples[i - 1][1], samples[i][1]]; increase += cur >= prev ? cur - prev : cur; } // a drop means: reset
  const rate = increase / 600;
  console.log(`\n50 req/s for 10 min, restart at minute 6:  (last − first) / time = ${naive.toFixed(1)}/s   rate() = ${rate.toFixed(1)}/s`);
  assert.ok(Math.abs(rate - 50) < 2 && naive < 30);

  // 3. Two Prometheus servers (for availability) scrape the same app. A gauge that resets when read loses half the data
  let sinceLastRead = 0, counter = 0;
  const seen = { gaugeA: 0, gaugeB: 0, counterA: 0, counterB: 0 };
  for (let s = 1; s <= 120; s++) {
    sinceLastRead += 100; counter += 100; // 100 requests per second
    if (s % 15 === 0) { seen.gaugeA += sinceLastRead; sinceLastRead = 0; seen.counterA = counter; } // server A scrapes
    if (s % 15 === 7) { seen.gaugeB += sinceLastRead; sinceLastRead = 0; seen.counterB = counter; } // server B scrapes 7 s later
  }
  console.log(`2 minutes, 12,000 requests, scraped by two servers:  "reset on read" A sees ${seen.gaugeA.toLocaleString("en")}, B ${seen.gaugeB.toLocaleString("en")}   counter A ${seen.counterA.toLocaleString("en")}, B ${seen.counterB.toLocaleString("en")}`);
  assert.ok(seen.gaugeA < 8000 && seen.gaugeB < 8000);
  assert.ok(seen.counterA === 12_000);

  // 4. Every combination of label values is a series of its own. Prometheus keeps a few KB of memory per active series
  const label = { route: () => `/orders/:id`, path: () => `/orders/${Math.floor(random() * 50_000)}`, user: () => `u${Math.floor(random() * 20_000)}` };
  const count = (make: () => string) => { const s = new Set<string>(); for (let i = 0; i < 100_000; i++) s.add(`${["GET", "POST", "PUT", "DELETE"][i % 4]} ${make()} ${["200", "201", "400", "404", "500"][i % 5]}`); return s.size; };
  const choices: [string, () => string][] = [
    ["{method, route, status}", label.route],
    ["{method, path, status}  (raw URL)", label.path],
    ["{method, route, status, user_id}", () => `${label.route()} ${label.user()}`],
  ];
  console.log("\n100,000 requests, labels                       series      memory at ~3 KB each");
  const sizes = choices.map(([name, make]) => { const n = count(make); console.log(`  ${name.padEnd(45)}${n.toLocaleString("en").padStart(7)}      ${(n * 3 / 1024).toFixed(1)} MB`); return n; });
  assert.ok(sizes[0] <= 20 && sizes[1] > 30_000 && sizes[2] > 50_000);
}
await main();
