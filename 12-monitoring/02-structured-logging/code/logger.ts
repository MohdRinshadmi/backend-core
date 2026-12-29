/**
 * Logs that a machine can read: JSON instead of prose, the request's context on every line (AsyncLocalStorage),
 * secrets that never reach the log, and volumes you can afford, with details kept only when something fails.
 * Run: npx tsx 12-monitoring/02-structured-logging/code/logger.ts
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

// ── 1. The question: "failed payments over 100 EUR, by customer". Text logs vs JSON logs ──
const text = [
  "2026-12-22 14:05:01 INFO Payment failed for customer 42: amount 120.50 EUR (card declined)",
  "2026-12-22 14:05:02 INFO Payment failed for customer 7: amount 80.00 EUR (insufficient funds)",
  "2026-12-22 14:06:10 INFO payment_failed customer=42 amount=310.00EUR reason=card_declined", // after a refactor
  "2026-12-22 14:06:11 WARN Payment for customer 99 failed - 150.00 EUR", // another developer, another style
];
const json = [
  { msg: "payment failed", customer: 42, amount: 120.5, currency: "EUR", reason: "card_declined" },
  { msg: "payment failed", customer: 7, amount: 80, currency: "EUR", reason: "insufficient_funds" },
  { msg: "payment failed", customer: 42, amount: 310, currency: "EUR", reason: "card_declined" },
  { msg: "payment failed", customer: 99, amount: 150, currency: "EUR", reason: "card_declined" },
];
const fromText = text.map((l) => l.match(/Payment failed for customer (\d+): amount ([\d.]+) EUR/)).filter((m) => m && Number(m[2]) > 100).map((m) => Number(m![1]));
const fromJson = json.filter((e) => e.msg === "payment failed" && e.amount > 100).map((e) => e.customer);
console.log(`failed payments over 100 EUR:  regex over text finds customers [${fromText}]   a query over JSON finds [${fromJson}]`);
assert.deepEqual(fromText, [42]);
assert.deepEqual(fromJson, [42, 42, 99]);

// ── A tiny logger: JSON lines, a level, the request's context from AsyncLocalStorage, redaction ──
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;
const SENSITIVE = /^(password|passwd|secret|token|authorization|cookie|set-cookie|api_?key|card_?number|cvv)$/i;
const redact = (v: unknown): unknown => Array.isArray(v) ? v.map(redact)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SENSITIVE.test(k) ? "[REDACTED]" : redact(x)])) : v;
const context = new AsyncLocalStorage<{ requestId: string; buffer?: string[] }>();
function makeLogger(out: string[], minLevel: Level = "info", useContext = true, safe = true) {
  return (level: Level, msg: string, fields: object = {}) => {
    const store = useContext ? context.getStore() : undefined;
    const line = JSON.stringify({ level, msg, ...(store && { requestId: store.requestId }), ...(safe ? (redact(fields) as object) : fields) });
    if (LEVELS[level] >= LEVELS[minLevel]) out.push(line);
    else store?.buffer?.push(line); // below the level: kept for this request only, in case it fails
  };
}

// 2. Three requests at the same time. Their lines interleave. Which line belongs to the failed one?
async function handle(log: ReturnType<typeof makeLogger>, id: string, fail: boolean) {
  log("info", "loading cart"); await sleep(Math.random() * 20);
  log("info", "charging card"); await sleep(Math.random() * 20);
  log(fail ? "error" : "info", fail ? "payment failed" : "order placed");
}
async function main() {
  const [plain, withContext]: string[][] = [[], []];
  const logs = [makeLogger(plain, "info", false), makeLogger(withContext)];
  for (const log of logs) await Promise.all(["req-1", "req-2", "req-3"].map((id) => context.run({ requestId: id }, () => handle(log, id, id === "req-2"))));
  const ids = withContext.map((l) => JSON.parse(l).requestId as string);
  const failed = withContext.filter((l) => JSON.parse(l).requestId === "req-2").map((l) => JSON.parse(l).msg);
  console.log(`\n9 interleaved lines. Without context: ${plain.filter((l) => !JSON.parse(l).requestId).length} lines cannot be attributed.`);
  console.log(`  with AsyncLocalStorage, order of requestIds: ${ids.join(" ")}`);
  console.log(`  everything about the failed request: ${failed.join(" → ")}`);
  assert.deepEqual(failed, ["loading cart", "charging card", "payment failed"]);
  assert.ok(ids.every(Boolean) && ids.join() !== [...ids].sort().join(), "lines interleave, and each still knows its request");

  // 3. Logging a request object "for debugging" — with and without redaction
  const req = { user: { id: 42, email: "ada@example.com", password: "hunter2" }, headers: { authorization: "Bearer eyJhbGciOi.secret", cookie: "sid=s3cr3t" },
    payment: { cardNumber: "4242424242424242", cvv: "123", amount: 120.5 } };
  const secrets = ["hunter2", "eyJhbGciOi.secret", "s3cr3t", "4242424242424242", "123\""];
  const [unsafeOut, safeOut]: string[][] = [[], []];
  makeLogger(unsafeOut, "info", false, false)("info", "incoming request", req);
  makeLogger(safeOut, "info", false, true)("info", "incoming request", req);
  const leaks = (lines: string[]) => secrets.filter((s) => lines.join().includes(s)).length;
  console.log(`\nlogging the whole request: ${leaks(unsafeOut)} of 5 secrets in the log without redaction, ${leaks(safeOut)} with it`);
  console.log(`  ${safeOut[0]}`);
  assert.equal(leaks(unsafeOut), 5);
  assert.equal(leaks(safeOut), 0);

  // 4. Volume: 2,000 requests per second, 300 bytes per line, $0.50 per GB ingested
  const perDay = (linesPerRequest: number) => (2000 * 86_400 * linesPerRequest * 300) / 1e9;
  const debugOn = perDay(13), infoOnly = perDay(1);
  console.log(`\nper day: debug everywhere ${debugOn.toFixed(0)} GB ($${(debugOn * 0.5).toFixed(0)}), one info line per request ${infoOnly.toFixed(0)} GB ($${(infoOnly * 0.5).toFixed(0)})`);

  // …and the debug lines only for the requests that failed: buffered per request, written on error, dropped on success
  const out: string[] = [];
  const log = makeLogger(out, "info");
  for (let i = 0; i < 1000; i++) {
    const store = { requestId: `r${i}`, buffer: [] as string[] };
    await context.run(store, async () => {
      for (let d = 0; d < 12; d++) log("debug", `step ${d}`, { i });
      if (i % 100 === 0) { out.push(...store.buffer); log("error", "request failed"); } // flush on error
      else log("info", "request done", { ms: 40 });
    });
  }
  const debugLines = out.filter((l) => JSON.parse(l).level === "debug").length;
  console.log(`1,000 requests, 1% fail: ${out.length} lines written instead of ${1000 * 13}, and every failure comes with its ${debugLines / 10} debug lines`);
  assert.equal(out.length, 1000 + 10 * 12);
}
await main();
