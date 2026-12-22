/**
 * A circuit breaker, a bulkhead and a fallback, with a clock that we move ourselves.
 * Run: npx tsx 07-performance-scalability/10-circuit-breakers/code/breaker.ts
 */
import assert from "node:assert/strict";

let now = 0; // seconds
class HttpError extends Error { constructor(readonly status: number) { super(`HTTP ${status}`); } }
class Open extends Error { constructor() { super("circuit is open"); } }
class Full extends Error { constructor() { super("bulkhead is full"); } }
/** A promise that we settle from outside. (Built in as Promise.withResolvers from Node 22.) */
function deferred<T>() { let resolve!: (v: T) => void; const promise = new Promise<T>((r) => { resolve = r; }); return { promise, resolve }; }

type State = "closed" | "open" | "half-open";
class Breaker {
  state: State = "closed";
  readonly changes: string[] = [];
  private results: { at: number; ok: boolean }[] = [];
  private openUntil = 0;
  private reopened = 0;
  private testing = 0;
  private passed = 0;
  private generation = 0; // results from an earlier state must not count
  constructor(private o = { window: 10, minimum: 20, rate: 0.5, pause: 30, maxPause: 300, tests: 3 }) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "open") {
      if (now < this.openUntil) throw new Open(); // at once, without calling anyone
      this.change("half-open");
    }
    if (this.state === "half-open") { if (this.testing + this.passed >= this.o.tests) throw new Open(); this.testing++; }
    const generation = this.generation;
    try {
      const r = await fn();
      this.record(true, generation);
      return r;
    } catch (e) {
      this.record(e instanceof HttpError && e.status < 500, generation); // 4xx: the service is healthy
      throw e;
    }
  }
  private record(ok: boolean, generation: number) {
    if (generation !== this.generation) return; // a late answer
    if (this.state === "half-open") {
      this.testing--;
      if (!ok) { this.reopened++; return this.open(); }
      if (++this.passed >= this.o.tests) { this.reopened = 0; this.change("closed"); }
      return;
    }
    this.results = this.results.filter((r) => r.at > now - this.o.window);
    this.results.push({ at: now, ok });
    const errors = this.results.filter((r) => !r.ok).length;
    if (this.results.length >= this.o.minimum && errors / this.results.length >= this.o.rate) this.open();
  }
  private open() {
    this.openUntil = now + Math.min(this.o.maxPause, this.o.pause * 2 ** this.reopened); // plus jitter in production
    this.change("open");
  }
  private change(s: State) {
    this.state = s; this.generation++; this.results = []; this.testing = this.passed = 0;
    this.changes.push(`${now}s ${s}`);
  }
}
class Bulkhead {
  inUse = 0; most = 0;
  constructor(private max: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.inUse >= this.max) throw new Full();
    this.most = Math.max(this.most, ++this.inUse);
    try { return await fn(); } finally { this.inUse--; }
  }
}

// ── 1. A failure from second 10 to 100, with ten requests per second ────
let calls = 0;
const service = async () => { calls++; if (now >= 10 && now < 100) throw new HttpError(503); return "fresh"; };
async function day(call: () => Promise<string>) {
  calls = 0;
  const seen: Record<string, number> = {};
  for (let i = 0; i < 2000; i++) { now = i / 10; const r = await call().catch((e: Error) => e.message); seen[r] = (seen[r] ?? 0) + 1; }
  return { calls, seen };
}
const without = await day(service);
const breaker = new Breaker();
let reached = 0;
const withBreaker = await day(() => breaker.run(() => { if (now >= 10 && now < 100) reached++; return service(); }));
console.log("without a breaker:", without.seen);
console.log("with a breaker:   ", withBreaker.seen);
console.log(`calls to the failed service: ${without.seen["HTTP 503"]} against ${reached}`);
console.log("states:", breaker.changes.join(" → "));
assert.equal(without.seen["HTTP 503"], 900);
assert.ok(reached < 110);
assert.equal(breaker.state, "closed");
assert.ok(breaker.changes.filter((c) => c.endsWith("open") && !c.endsWith("half-open")).length >= 2); // a test failed and the pause grew

// ── 2. Details that matter ──────────────────────────────────────────────
now = 0;
const b4xx = new Breaker();
for (let i = 0; i < 100; i++) await b4xx.run(async () => { throw new HttpError(400); }).catch(() => {});
assert.equal(b4xx.state, "closed"); // someone sends nonsense: not the service's fault
const few = new Breaker();
for (let i = 0; i < 19; i++) await few.run(async () => { throw new HttpError(500); }).catch(() => {});
assert.equal(few.state, "closed"); // too few to judge
await few.run(async () => { throw new HttpError(500); }).catch(() => {});
assert.equal(few.state, "open");

now = 31; // half-open: 50 requests at once, but only three may test
let tested = 0;
const gate = deferred<void>();
const crowd = Array.from({ length: 50 }, () => few.run(async () => { tested++; await gate.promise; return "ok"; }).then(() => "through", (e: Error) => e.message));
assert.equal(few.state, "half-open");
gate.resolve();
const outcome = await Promise.all(crowd);
assert.equal(tested, 3);
assert.equal(outcome.filter((x) => x === "through").length, 3);
assert.equal(few.state, "closed");
console.log(`\nhalf-open: 50 requests arrive, ${tested} may test, 47 are refused. Then the circuit is ${few.state}`);

now = 100; // a late success from before must not close an open circuit
const late = new Breaker({ window: 10, minimum: 1, rate: 0.5, pause: 30, maxPause: 300, tests: 1 });
const slow = deferred<string>();
const old = late.run(() => slow.promise);
await late.run(async () => { throw new Error("connection refused"); }).catch(() => {});
slow.resolve("late");
assert.equal(await old, "late");
assert.equal(late.state, "open");

// ── 3. Bulkheads: the recommendations hang. Can people still pay? ───────
async function shop(separate: boolean) {
  const hang = deferred<string>(); // answers only at the very end
  const all = new Bulkhead(50); // what this server can do at the same time
  const recommendations = separate ? new Bulkhead(10) : all, payments = separate ? new Bulkhead(40) : all;
  const page = (): Promise<string> => recommendations.run(() => hang.promise).catch(() => "bestsellers"); // with a fallback
  const pages = Array.from({ length: 200 }, page);
  const paid = await Promise.all(Array.from({ length: 30 }, () => payments.run(async () => "paid").catch((e: Error) => e.message)));
  hang.resolve("for you");
  const shown = await Promise.all(pages);
  return { paid: paid.filter((p) => p === "paid").length, waiting: recommendations.most, fallback: shown.filter((s) => s === "bestsellers").length };
}
const together = await shop(false), apart = await shop(true);
console.log("\nthe recommendations hang, 200 people open pages, 30 want to pay:");
console.log(`  one limit for everything: ${together.paid} payments succeed, ${together.waiting} places blocked`);
console.log(`  separate compartments:    ${apart.paid} payments succeed, ${apart.waiting} places blocked, ${apart.fallback} pages show bestsellers`);
assert.equal(together.paid, 0);
assert.equal(apart.paid, 30);
assert.equal(apart.waiting, 10);
