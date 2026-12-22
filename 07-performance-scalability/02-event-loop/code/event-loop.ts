/**
 * Who runs when, what blocking does to others, and how to share the thread.
 * Run: npx tsx 07-performance-scalability/02-event-loop/code/event-loop.ts
 */
import http from "node:http";
import { readFile } from "node:fs";
import { scrypt } from "node:crypto";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { setImmediate as breathe, setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

// 1. The order, started from an I/O callback, where it is always the same
const order = await new Promise<string[]>((resolve) => {
  readFile(fileURLToPath(import.meta.url), () => {
    const log: string[] = [];
    setTimeout(() => { log.push("timeout"); resolve(log); }, 0);
    setImmediate(() => log.push("immediate"));
    Promise.resolve().then(() => log.push("promise"));
    process.nextTick(() => log.push("nextTick"));
    log.push("sync");
  });
});
console.log("order:", order.join(" → "));
assert.deepEqual(order, ["sync", "nextTick", "promise", "immediate", "timeout"]);

// ── A calculation that takes about `ms` milliseconds ────────────────────
function calculate(ms: number) { const end = performance.now() + ms; let x = 0; while (performance.now() < end) x = Math.sqrt(x + 1); return x; }
async function inPortions(ms: number, pause: () => Promise<unknown>, portion = 10) {
  for (let done = 0; done < ms; done += portion) { calculate(portion); await pause(); }
}

// 2. A timer for 10 ms, while something else is happening
async function timerWhile(work: () => unknown) {
  const start = performance.now();
  const timer = new Promise<number>((r) => setTimeout(() => r(performance.now() - start), 10));
  const w = work();
  const took = await timer;
  await w;
  return took;
}
const waiting = await timerWhile(() => sleep(200)), blocked = await timerWhile(() => calculate(200));
const portions = await timerWhile(() => inPortions(200, () => breathe())), micro = await timerWhile(() => inPortions(200, () => Promise.resolve()));
console.log("\na timer for 10 ms fires after …");
console.log(`  ${waiting.toFixed(0).padStart(4)} ms  while we wait for 200 ms`);
console.log(`  ${blocked.toFixed(0).padStart(4)} ms  while we calculate for 200 ms`);
console.log(`  ${portions.toFixed(0).padStart(4)} ms  while we calculate in portions with setImmediate`);
console.log(`  ${micro.toFixed(0).padStart(4)} ms  while we calculate in portions with await Promise.resolve()`);
assert.ok(blocked >= 199 && micro >= 199); // microtasks do not let anybody else in
assert.ok(portions < blocked && waiting < blocked);

// 3. A server seen from outside: /health does nothing, and still has to wait
const server = http.createServer(async (req, res) => {
  if (req.url === "/block") calculate(300);
  if (req.url === "/portions") await inPortions(300, () => breathe());
  res.end("ok");
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const get = async (p: string) => { const t = performance.now(); await (await fetch(base + p)).text(); return performance.now() - t; };
await get("/health"); // warm up the connection

/** Measured from the moment at which we WANTED to ask. This script shares the blocked thread, so it asks too late (Topic 01). */
async function healthDuring(path: string) {
  const delay = monitorEventLoopDelay({ resolution: 5 });
  delay.enable();
  await sleep(30);
  const heavy = get(path);
  const planned = performance.now() + 20;
  await sleep(20);
  await get("/health");
  const health = performance.now() - planned;
  await heavy;
  await sleep(10);
  delay.disable();
  return { health, longestBlock: delay.max / 1e6 };
}
const bad = await healthDuring("/block"), good = await healthDuring("/portions");
console.log(`\n/health next to a blocking request:    ${bad.health.toFixed(0)} ms (longest delay of the loop ${bad.longestBlock.toFixed(0)} ms)`);
console.log(`/health next to a request in portions: ${good.health.toFixed(0)} ms (longest delay of the loop ${good.longestBlock.toFixed(0)} ms)`);
assert.ok(bad.longestBlock > 250, "the monitor sees the block");
assert.ok(good.health < bad.health);
server.close();
server.closeAllConnections();

// 4. The utilisation: how full is this process?
async function utilisation(work: () => Promise<unknown>) {
  const before = performance.eventLoopUtilization();
  await work();
  return performance.eventLoopUtilization(before).utilization;
}
const idle = await utilisation(() => sleep(150)), busy = await utilisation(() => inPortions(150, () => breathe()));
console.log(`\nutilisation while waiting ${(idle * 100).toFixed(0)}%, while calculating ${(busy * 100).toFixed(0)}%`);
assert.ok(idle < 0.5 && busy > 0.5);

// 5. Asynchronous crypto runs in the pool. The loop stays free.
let ticks = 0;
const ticker = setInterval(() => ticks++, 5);
const hash = () => new Promise<void>((ok, no) => scrypt("password", "salt", 32, { N: 2 ** 15, maxmem: 64 * 2 ** 20 }, (e) => (e ? no(e) : ok())));
const timed = async (n: number) => { const t = performance.now(); await Promise.all(Array.from({ length: n }, hash)); return performance.now() - t; };
await hash();
const one = await timed(1), four = await timed(4), eight = await timed(8);
clearInterval(ticker);
console.log(`scrypt: 1 takes ${one.toFixed(0)} ms, 4 at once ${four.toFixed(0)} ms, 8 at once ${eight.toFixed(0)} ms (pool of 4). Meanwhile the loop ran ${ticks} timers`);
assert.ok(ticks > 0);
assert.ok(eight > four); // the second four had to wait
