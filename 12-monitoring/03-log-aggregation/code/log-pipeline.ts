/**
 * From stdout to a searchable store: what is lost when the agent falls behind log rotation, stack traces torn into lines,
 * indexing everything (Elasticsearch) against labels plus compressed chunks (Loki), and labels with too many values.
 * Run: npx tsx 12-monitoring/03-log-aggregation/code/log-pipeline.ts
 */
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";

let seed = 5;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)];

// ── 1. On a Kubernetes node, stdout goes to files that are rotated: 5 files × 10 MiB per container by default ──
function agentOutage(linesPerSecond: number, outageSeconds: number) {
  const LINE = 300, KEEP = 5 * 10 * 1024 * 1024; // bytes the node keeps per container
  const kept = Math.floor(KEEP / LINE), produced = linesPerSecond * outageSeconds;
  return { minutesKept: kept / linesPerSecond / 60, lost: Math.max(0, produced - kept) }; // the agent resumes where it stopped, if the file still exists
}
console.log("the log agent (Fluent Bit, Alloy, Vector) is down        node keeps     lines lost");
const cases: [number, number][] = [[1000, 60], [1000, 300], [3000, 120]];
const lost = cases.map(([rate, down]) => {
  const r = agentOutage(rate, down);
  console.log(`  ${rate.toLocaleString("en")} lines/s, agent down ${down} s`.padEnd(57) + `${r.minutesKept.toFixed(1)} min`.padEnd(15) + r.lost.toLocaleString("en"));
  return r.lost;
});
assert.equal(lost[0], 0);
assert.ok(lost[1] > 100_000 && lost[2] > 100_000);

// ── 2. A stack trace in a text log is many lines. A line-based shipper makes each one an event ──
const textLog = `2026-12-22T14:05:01Z ERROR checkout failed
TypeError: Cannot read properties of undefined (reading 'price')
    at total (/app/dist/cart.js:41:18)
    at checkout (/app/dist/checkout.js:12:9)
    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)
2026-12-22T14:05:02Z INFO request done`;
const jsonLog = [
  JSON.stringify({ ts: "2026-12-22T14:05:01Z", level: "error", msg: "checkout failed", err: { type: "TypeError", message: "Cannot read properties of undefined (reading 'price')", stack: "TypeError: …\n    at total (/app/dist/cart.js:41:18)\n    at checkout …" } }),
  JSON.stringify({ ts: "2026-12-22T14:05:02Z", level: "info", msg: "request done" }),
].join("\n");
const ship = (raw: string) => raw.split("\n").map((line) => { try { return JSON.parse(line); } catch { return { level: line.match(/ (ERROR|INFO|WARN) /)?.[1]?.toLowerCase() ?? "unknown", line }; } });
const [fromText, fromJson] = [ship(textLog), ship(jsonLog)];
console.log(`\none error with a stack trace:  text → ${fromText.length} events (${fromText.filter((e) => e.level === "unknown").length} without a level, the error event has no stack)   JSON → ${fromJson.length} events, stack inside`);
assert.equal(fromText.length, 6);
assert.equal(fromJson.length, 2);

// ── 3. Two ways to store 100,000 lines: index every word, or index a few labels and grep compressed chunks ──
const services = ["api", "worker", "web", "auth", "billing"], levels = ["debug", "info", "warn", "error"];
const routes = Array.from({ length: 20 }, (_, i) => `/route-${i}`);
const lines = Array.from({ length: 100_000 }, (_, i) => ({
  ts: 1_766_412_000 + Math.floor(i / 28), service: pick(services), level: random() < 0.02 ? "error" : pick(levels.slice(0, 3)),
  route: i % 50 === 0 ? "/checkout" : pick(routes), status: random() < 0.03 ? 500 : 200, user_id: `u${Math.floor(random() * 10_000)}`,
  ms: Math.round(5 + random() * 200), msg: "request",
}));
const raw = lines.map((l) => JSON.stringify(l));
// Elasticsearch-like: an inverted index over every field:value
const postings = new Map<string, number[]>();
lines.forEach((l, i) => { for (const [k, v] of Object.entries(l)) { const key = `${k}:${v}`; (postings.get(key) ?? postings.set(key, []).get(key)!).push(i); } });
const entries = [...postings.values()].reduce((s, p) => s + p.length, 0);
const a = postings.get("status:500")!, b = new Set(postings.get("route:/checkout")!);
const esHits = a.filter((i) => b.has(i)).length, esWork = a.length + b.size;
// Loki-like: an index of streams by labels {service, level}. Each stream's lines are stored as one compressed chunk
const streams = (labels: (keyof (typeof lines)[0])[]) => {
  const m = new Map<string, string[]>();
  lines.forEach((l, i) => { const key = labels.map((k) => `${k}="${l[k]}"`).join(","); (m.get(key) ?? m.set(key, []).get(key)!).push(raw[i]); });
  return m;
};
const loki = streams(["service", "level"]);
const lokiBytes = [...loki.values()].reduce((s, ls) => s + gzipSync(ls.join("\n")).length, 0);
const scanned = [...loki.entries()].filter(([k]) => k.includes('service="api"')).flatMap(([, ls]) => ls); // {service="api"} | json | status=500 and route="/checkout"
const lokiHits = scanned.map((l) => JSON.parse(l)).filter((l) => l.status === 500 && l.route === "/checkout").length;
const rawMb = raw.join("\n").length / 1024 / 1024;
console.log(`\n100,000 lines, ${rawMb.toFixed(1)} MB raw`);
console.log(`  index everything:      ${entries.toLocaleString("en")} index entries + the documents. status=500 AND route=/checkout: ${esWork.toLocaleString("en")} entries read, ${esHits} hits (all services)`);
console.log(`  labels + chunks:       ${loki.size} streams in the index, ${(lokiBytes / 1024 / 1024).toFixed(1)} MB compressed. {service="api"} | json | …: ${scanned.length.toLocaleString("en")} lines read, ${lokiHits} hits`);
assert.equal(entries, lines.length * 8); // one entry per field and line
assert.ok(lokiBytes < raw.join("\n").length / 4);

// ── 4. A label with many values: user_id as a label turns 20 streams into tens of thousands of tiny ones ──
const exploded = streams(["service", "level", "user_id"]);
const explodedBytes = [...exploded.values()].reduce((s, ls) => s + gzipSync(ls.join("\n")).length, 0);
console.log(`\nlabels {service, level}:          ${loki.size} streams, ${(lokiBytes / 1024 / 1024).toFixed(1)} MB compressed`);
console.log(`labels {service, level, user_id}: ${exploded.size.toLocaleString("en")} streams, ${(explodedBytes / 1024 / 1024).toFixed(1)} MB compressed (tiny chunks compress badly, and the index explodes)`);
assert.ok(exploded.size > 1000 * loki.size && explodedBytes > 2 * lokiBytes);
