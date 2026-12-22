/**
 * A partner is down for one hour. Four retry policies, then error classes and a dead-letter queue.
 * Simulated clock, fixed random numbers. Run: npx tsx 09-background-processing/04-retries-and-dead-letters/code/retries.ts
 */
import assert from "node:assert/strict";

let seed = 1;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ── 1. One hour of outage, one new job every 4 seconds ──────────────────
const OUTAGE = 3600;
type Policy = { name: string; attempts: number; pause: (attempt: number) => number; breaker?: boolean };
const full = (cap: number, base: number) => (n: number) => random() * Math.min(cap, base * 2 ** (n - 1)); // full jitter
const policies: Policy[] = [
  { name: "5 attempts, at once", attempts: 5, pause: () => 0 },
  { name: "5 attempts, from 1 s", attempts: 5, pause: full(Infinity, 1) },
  { name: "15 attempts, up to 1 h", attempts: 15, pause: full(3600, 10) },
  { name: "same, queue pauses", attempts: 15, pause: full(3600, 10), breaker: true },
];
function simulate(p: Policy) {
  seed = 1;
  let calls = 0, dead = 0, last = 0, failuresInARow = 0, pausedUntil = 0;
  const jobs = Array.from({ length: OUTAGE / 4 }, (_, i) => ({ at: i * 4, tries: 0 }));
  while (jobs.length) {
    let i = 0;
    for (let k = 1; k < jobs.length; k++) if (jobs[k].at < jobs[i].at) i = k;
    const job = jobs[i], t = job.at;
    if (p.breaker && t < pausedUntil) { job.at = pausedUntil + random() * 10; continue; } // waits, and that does not count as an attempt
    calls++;
    if (t >= OUTAGE) { jobs.splice(i, 1); last = Math.max(last, t); failuresInARow = 0; continue; }
    if (p.breaker && ++failuresInARow >= 5) { pausedUntil = t + 30; job.at = pausedUntil; continue; } // one trial every 30 s
    if (++job.tries >= p.attempts) { jobs.splice(i, 1); dead++; } else job.at = t + p.pause(job.tries);
  }
  return { calls, dead, minutesAfter: Math.max(0, Math.round((last - OUTAGE) / 60)) };
}
console.log("partner down for 1 h, 900 jobs   calls   dead   last one done after the outage");
const results = policies.map((p) => {
  const r = simulate(p);
  console.log(`${p.name.padEnd(30)} ${String(r.calls).padStart(7)} ${String(r.dead).padStart(6)}   ${r.dead > 890 ? "-" : `${r.minutesAfter} min`}`);
  return r;
});
assert.equal(results[0].dead, 900); // all dead
assert.ok(results[1].dead > 880); // a few seconds of patience do not help against an hour
assert.equal(results[2].dead, 0);
assert.equal(results[3].dead, 0);
assert.ok(results[3].calls < results[2].calls / 3);

// ── 2. What kind of error is it? ────────────────────────────────────────
class HttpError extends Error { constructor(readonly status: number, readonly retryAfter?: number) { super(`HTTP ${status}`); } }
class InvalidPayload extends Error {}
type Decision = { action: "retry" | "later" | "dead"; after?: number };
function decide(e: unknown, attempt: number, maxAttempts = 5): Decision {
  if (e instanceof InvalidPayload) return { action: "dead" };
  if (e instanceof HttpError) {
    if (e.status === 429) return { action: "later", after: e.retryAfter ?? 60 }; // not the fault of the job: does not count
    if (e.status < 500 && e.status !== 408) return { action: "dead" }; // the same request gets the same answer
  }
  return attempt >= maxAttempts ? { action: "dead" } : { action: "retry" }; // timeouts, 5xx, and everything unknown
}
const cases: [string, unknown, number][] = [
  ["503", new HttpError(503), 1], ["503, fifth time", new HttpError(503), 5], ["429, Retry-After 20", new HttpError(429, 20), 5],
  ["422", new HttpError(422), 1], ["invalid payload", new InvalidPayload(), 1], ["TypeError (our bug)", new TypeError("x of undefined"), 1],
];
console.log("\nerror                   decision");
const decisions = cases.map(([name, e, attempt]) => {
  const d = decide(e, attempt);
  console.log(`${name.padEnd(23)} ${d.action}${d.after ? ` in ${d.after} s` : ""}`);
  return d.action;
});
assert.deepEqual(decisions, ["retry", "dead", "later", "dead", "dead", "retry"]);

// ── 3. The dead-letter queue: group, repair, send back slowly ───────────
type Dead = { id: number; type: string; error: string; payload: { email?: string; mail?: string } };
const dead: Dead[] = [
  ...Array.from({ length: 240 }, (_, i): Dead => ({ id: i, type: "mail.confirm", error: "email missing", payload: { mail: `user${i}@example.com` } })), // renamed field after a deploy
  ...Array.from({ length: 3 }, (_, i): Dead => ({ id: 300 + i, type: "invoice.create", error: "HTTP 422", payload: {} })),
];
const groups = new Map<string, number>();
for (const d of dead) { const key = `${d.type}: ${d.error}`; groups.set(key, (groups.get(key) ?? 0) + 1); }
console.log(`\n${dead.length} dead letters, but ${groups.size} causes:`);
for (const [cause, n] of groups) console.log(`  ${String(n).padStart(3)} × ${cause}`);
assert.equal(groups.size, 2);

/** Only one cause at a time, spread over time. The old ID stays, so idempotency keys still work. */
function redrive(match: (d: Dead) => boolean, repair: (p: Dead["payload"]) => Dead["payload"], perMinute: number) {
  return dead.filter(match).map((d, i) => ({ id: d.id, payload: repair(d.payload), runAt: Math.floor(i / perMinute) * 60 }));
}
const back = redrive((d) => d.error === "email missing", (p) => ({ email: p.mail }), 60);
console.log(`redrive: ${back.length} jobs in ${back.at(-1)!.runAt / 60 + 1} minutes, the 3 others stay for a person`);
assert.ok(back.every((b) => b.payload.email));
assert.equal(back.length, 240);
assert.equal(back.at(-1)!.runAt, 180);
