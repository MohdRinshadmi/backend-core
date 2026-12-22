/**
 * A pool of worker threads, built by hand: free main thread, time limits, crashes, shared memory.
 * Run: npx tsx 07-performance-scalability/03-workers-and-cluster/code/workers.ts
 */
import { Worker } from "node:worker_threads";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

const countPrimes = (n: number) => {
  let c = 0;
  for (let i = 2; i < n; i++) { let prime = true; for (let d = 2; d * d <= i; d++) if (i % d === 0) { prime = false; break; } if (prime) c++; }
  return c;
};
// Plain JavaScript as text, so that the example stays in one file. Normally this is its own file.
const CODE = `
const { parentPort } = require("node:worker_threads");
const countPrimes = (n) => { let c = 0; for (let i = 2; i < n; i++) { let p = true; for (let d = 2; d * d <= i; d++) if (i % d === 0) { p = false; break; } if (p) c++; } return c; };
parentPort.on("message", (task) => {
  if (task.kind === "primes") return parentPort.postMessage({ value: countPrimes(task.n) });
  if (task.kind === "hang") for (;;);
  if (task.kind === "crash") process.exit(1);
  if (task.kind === "throw") return parentPort.postMessage({ error: "bad input" });
});`;

type Task = { kind: "primes"; n: number } | { kind: "hang" | "crash" | "throw" };
type Job = { task: Task; limitMs: number; resolve: (v: number) => void; reject: (e: Error) => void };
class Full extends Error {}

type Slot = { worker: Worker; finish: ((broken: boolean, result: number | Error) => void) | null };
class Pool {
  private free: Slot[] = [];
  private waiting: Job[] = [];
  private all = new Set<Slot>();
  private closed = false;
  started = 0;
  constructor(size: number, private maxQueue: number) { for (let i = 0; i < size; i++) this.add(); }

  /** The listeners stay for the whole life of the worker and report to whichever job is current. */
  private add() {
    const slot: Slot = { worker: new Worker(CODE, { eval: true }), finish: null };
    slot.worker.on("message", (m: { value?: number; error?: string }) => slot.finish?.(false, m.error ? new Error(m.error) : m.value!));
    slot.worker.on("error", (e) => slot.finish?.(true, e instanceof Error ? e : new Error(String(e))));
    slot.worker.on("exit", () => slot.finish?.(true, new Error("worker died")));
    this.started++;
    this.all.add(slot);
    this.free.push(slot);
  }
  run(task: Task, limitMs = 60_000) {
    return new Promise<number>((resolve, reject) => {
      if (!this.free.length && this.waiting.length >= this.maxQueue) return reject(new Full("pool is full")); // a quick no
      this.waiting.push({ task, limitMs, resolve, reject });
      this.next();
    });
  }
  private next() {
    if (!this.free.length || !this.waiting.length) return;
    const slot = this.free.pop()!, job = this.waiting.shift()!;
    const timer = setTimeout(() => slot.finish?.(true, new Error("time limit exceeded")), job.limitMs);
    slot.finish = (broken, result) => {
      clearTimeout(timer);
      slot.finish = null;
      if (broken) { this.all.delete(slot); void slot.worker.terminate(); if (!this.closed) this.add(); } // replaced by a fresh one
      else this.free.push(slot);
      if (result instanceof Error) job.reject(result); else job.resolve(result);
      this.next();
    };
    slot.worker.postMessage(job.task);
  }
  async close() { this.closed = true; await Promise.all([...this.all].map((s) => s.worker.terminate())); }
}

const N = 200_000, TASKS = 6;
const expected = countPrimes(N);
async function measure(work: () => Promise<number[]>) {
  const delay = monitorEventLoopDelay({ resolution: 5 });
  delay.enable();
  await sleep(20);
  const t = performance.now();
  const results = await work();
  const total = performance.now() - t;
  await sleep(10);
  delay.disable();
  assert.deepEqual(results, Array(TASKS).fill(expected));
  return { total, longest: delay.max / 1e6 };
}
const pool = new Pool(3, 10);
await Promise.all([1, 2, 3].map(() => pool.run({ kind: "primes", n: 100 }))); // warm up
const main = await measure(async () => Array.from({ length: TASKS }, () => countPrimes(N)));
const inPool = await measure(() => Promise.all(Array.from({ length: TASKS }, () => pool.run({ kind: "primes", n: N }))));
console.log(`${TASKS} calculations on the main thread: ${main.total.toFixed(0)} ms, loop blocked for ${main.longest.toFixed(0)} ms`);
console.log(`${TASKS} calculations in a pool of 3:     ${inPool.total.toFixed(0)} ms, loop blocked for ${inPool.longest.toFixed(0)} ms`);
assert.ok(inPool.longest < main.longest, "the main thread stays free");

// Trouble: an endless loop, a crash, an error, and too many tasks
await assert.rejects(pool.run({ kind: "hang" }, 100), /time limit/);
await assert.rejects(pool.run({ kind: "crash" }), /worker died/);
await assert.rejects(pool.run({ kind: "throw" }), /bad input/);
assert.equal(pool.started, 5); // 3 at the start, 2 replaced. An ordinary error does not cost a worker.
assert.equal(await pool.run({ kind: "primes", n: 100 }), 25); // still working
const many = await Promise.allSettled(Array.from({ length: 20 }, () => pool.run({ kind: "primes", n: 1000 })));
const refused = many.filter((r) => r.status === "rejected" && r.reason instanceof Full).length;
console.log(`endless loop stopped, crashed worker replaced, ${refused} of 20 tasks refused because the queue was full`);
assert.equal(refused, 7); // 3 running + 10 waiting
await pool.close();

// Copying or transferring 64 MB
const echo = new Worker(`require("node:worker_threads").parentPort.on("message", (b) => require("node:worker_threads").parentPort.postMessage(b.byteLength));`, { eval: true });
const send = async (b: ArrayBuffer, transfer: boolean) => {
  const answer = new Promise<number>((r) => echo.once("message", r));
  const t = performance.now();
  echo.postMessage(b, transfer ? [b] : []); // this call itself blocks the main thread
  const ms = performance.now() - t;
  assert.equal(await answer, 64 * 2 ** 20);
  return ms;
};
const big = new ArrayBuffer(64 * 2 ** 20);
new Uint8Array(big).fill(1);
await send(new ArrayBuffer(64 * 2 ** 20), true);
const copied = await send(big, false);
assert.equal(big.byteLength, 64 * 2 ** 20); // still ours
const moved = await send(big, true);
assert.equal(big.byteLength, 0); // gone
await echo.terminate();
console.log(`sending 64 MB: copied ${copied.toFixed(1)} ms, transferred ${moved.toFixed(2)} ms (and then the sender no longer has it)`);
assert.ok(moved < copied);

// Shared memory: four threads count together
const shared = new SharedArrayBuffer(8);
const counters = new Int32Array(shared); // [0] plain, [1] atomic
const ROUNDS = 1_000_000;
await Promise.all(Array.from({ length: 4 }, () => new Promise<void>((r) => {
  new Worker(`const a = new Int32Array(require("node:worker_threads").workerData);
    for (let i = 0; i < ${ROUNDS}; i++) { a[0]++; Atomics.add(a, 1, 1); }`, { eval: true, workerData: shared }).on("exit", () => r());
})));
console.log(`4 threads count to ${4 * ROUNDS}: plain ${counters[0]}, Atomics ${counters[1]}`);
assert.equal(counters[1], 4 * ROUNDS);
assert.ok(counters[0] <= 4 * ROUNDS); // usually far less: increases get lost
