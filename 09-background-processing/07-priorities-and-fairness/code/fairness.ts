/**
 * Who goes next? First come first served, customers in turn, priorities with and without ageing, separate pools.
 * Simulated clock, one tick is one second. Run: npx tsx 09-background-processing/07-priorities-and-fairness/code/fairness.ts
 */
import assert from "node:assert/strict";

type Job = { tenant: string; at: number; takes: number; priority?: number; start?: number };
/** Chooses the index of the next job, or -1 for "none of these at the moment". */
type Choose = (waiting: Job[], running: Job[], now: number) => number;

function simulate(jobs: Job[], workers: number, choose: Choose, until = 100_000) {
  const all = jobs.map((j) => ({ ...j })).sort((a, b) => a.at - b.at);
  const waiting: Job[] = [];
  let running: Job[] = [], next = 0, now = 0;
  for (; now < until && (next < all.length || waiting.length || running.length); now++) {
    running = running.filter((j) => j.start! + j.takes > now);
    while (next < all.length && all[next].at <= now) waiting.push(all[next++]);
    while (running.length < workers && waiting.length) {
      const i = choose(waiting, running, now);
      if (i < 0) break;
      const [job] = waiting.splice(i, 1);
      job.start = now;
      running.push(job);
    }
  }
  return { all, end: now - 1 };
}
const waits = (jobs: Job[], which: (j: Job) => boolean) => {
  const w = jobs.filter(which).map((j) => (j.start ?? Infinity) - j.at);
  return { max: Math.max(...w), mean: Math.round((10 * w.reduce((a, b) => a + b, 0)) / w.length) / 10 };
};

// ── Strategies ──────────────────────────────────────────────────────────
const fifo: Choose = () => 0;
/** The customer who was served longest ago goes next. Only the first job of each customer is looked at. */
function inTurn(): Choose {
  const served = new Map<string, number>();
  let turn = 0;
  return (waiting) => {
    const heads = new Map<string, number>();
    waiting.forEach((j, i) => { if (!heads.has(j.tenant)) heads.set(j.tenant, i); });
    const [tenant, index] = [...heads].sort(([a], [b]) => (served.get(a) ?? -1) - (served.get(b) ?? -1))[0];
    served.set(tenant, ++turn);
    return index;
  };
}
/** At most `max` running jobs per customer. */
const limited = (max: number): Choose => (waiting, running) => waiting.findIndex((j) => running.filter((r) => r.tenant === j.tenant).length < max);
/** Smaller number first. With ageing, every `seconds` of waiting are worth one level. */
const byPriority = (seconds = Infinity): Choose => (waiting, _running, now) => {
  const rank = (j: Job) => (j.priority ?? 0) - (now - j.at) / seconds;
  return waiting.reduce((best, j, i) => (rank(j) < rank(waiting[best]) ? i : best), 0);
};

// 1. One customer imports 1,000 rows, then 20 small customers each want one job
const crowd: Job[] = [
  ...Array.from({ length: 1000 }, (): Job => ({ tenant: "big", at: 0, takes: 1 })),
  ...Array.from({ length: 20 }, (_, i): Job => ({ tenant: `small${i}`, at: i + 1, takes: 1 })),
];
console.log("4 workers, 1 s per job       small customers wait     big customer is done after");
const results = ([["first come, first served", fifo], ["customers in turn", inTurn()], ["at most 2 per customer", limited(2)]] as [string, Choose][]).map(([name, choose]) => {
  const { all } = simulate(crowd, 4, choose);
  const small = waits(all, (j) => j.tenant !== "big");
  const bigDone = Math.max(...all.filter((j) => j.tenant === "big").map((j) => j.start! + j.takes));
  console.log(`${name.padEnd(28)} up to ${String(small.max).padStart(3)} s            ${bigDone} s`);
  return { small: small.max, bigDone };
});
assert.ok(results[0].small > 200);
assert.equal(results[1].small, 0);
assert.ok(results[1].bigDone <= 256); // fairness costs the big one almost nothing
assert.equal(results[2].small, 0);
assert.equal(results[2].bigDone, 500); // a fixed limit leaves workers idle

// 2. Priorities: strict, the unimportant job starves. With ageing, it gets its turn
const busy: Job[] = [
  { tenant: "cleanup", at: 0, takes: 1, priority: 10 },
  ...Array.from({ length: 3600 }, (_, i): Job => ({ tenant: "mail", at: i, takes: 1, priority: 1 })), // exactly as much as one worker can do
];
console.log("\none worker, busy for 1 h with priority 1. A job with priority 10 waits");
const [strict, aged] = [byPriority(), byPriority(60)].map((c) => waits(simulate(busy, 1, c).all, (j) => j.tenant === "cleanup").max);
console.log(`  strict ${strict} s (until the rush was over)   with ageing (1 level per minute) ${aged} s`);
assert.equal(strict, 3600);
assert.ok(aged > 500 && aged < 560); // nine levels, one minute each

// 3. Long and short jobs in one pool
const mixed: Job[] = [
  ...Array.from({ length: 8 }, (): Job => ({ tenant: "video", at: 0, takes: 600 })),
  ...Array.from({ length: 300 }, (_, i): Job => ({ tenant: "mail", at: i, takes: 1 })),
];
const isMail = (j: Job) => j.tenant === "mail";
const shared = simulate(mixed, 4, fifo);
const separate = [simulate(mixed.filter((j) => !isMail(j)), 3, fifo), simulate(mixed.filter(isMail), 1, fifo)];
const [together, apart] = [waits(shared.all, isMail).max, waits(separate[1].all, isMail).max];
console.log(`\n8 videos of 10 min and 300 mails of 1 s, 4 workers`);
console.log(`  one pool:            a mail waits up to ${together} s`);
console.log(`  3 for video, 1 mail: a mail waits up to ${apart} s, videos done after ${separate[0].end} instead of ${Math.max(...shared.all.filter((j) => !isMail(j)).map((j) => j.start! + j.takes))} s`);
assert.ok(together >= 1200);
assert.equal(apart, 0);
assert.equal(separate[0].end, 1800);
