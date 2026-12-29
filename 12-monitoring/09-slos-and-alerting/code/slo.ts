/**
 * SLOs and alerts that wake you for the right reasons: 30 days of traffic minute by minute, an error budget,
 * and three alerting rules compared on a real outage, a slow burn and harmless blips.
 * Run: npx tsx 12-monitoring/09-slos-and-alerting/code/slo.ts
 */
import assert from "node:assert/strict";

let seed = 77;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ── 30 days, one entry per minute ──
const MINUTES = 30 * 24 * 60, SLO = 0.999, BUDGET = 1 - SLO;
const requests = new Array<number>(MINUTES).fill(1000), errors = new Array<number>(MINUTES).fill(0);
const cause = new Array<string>(MINUTES).fill("normal");
const OUTAGE = 5 * 1440 + 600, SLOW_FROM = 12 * 1440, SLOW_TO = 15 * 1440; // day 5 at 10:00, and days 12 to 15
for (let m = 0; m < MINUTES; m++) {
  let rate = 0.0001; // normal background errors: 0.01%
  if (m >= OUTAGE && m < OUTAGE + 15) { rate = 1; cause[m] = "outage"; } // 15 minutes, everything fails
  else if (m >= SLOW_FROM && m < SLOW_TO) { rate = 0.004; cause[m] = "slow burn"; } // 0.4% for three days: a bad release nobody noticed
  errors[m] = cause[m] === "normal" ? (m % 10 === 0 ? 1 : 0) : Math.round(requests[m] * rate); // 0.01%: one error every 10 minutes
}
for (let b = 0; b < 80; b++) { // 80 single minutes with 5% errors: a deploy, a GC pause, a partner hiccup. Harmless
  let m: number;
  do m = Math.floor(random() * MINUTES); while (cause[m] !== "normal");
  errors[m] = 50; cause[m] = "blip";
}

// 1. The error budget: 99.9% means 0.1% of requests may fail this month
const total = requests.reduce((a, b) => a + b, 0), allowed = total * BUDGET;
const usedBy = (c: string) => errors.reduce((s, e, m) => s + (cause[m] === c ? e : 0), 0);
console.log(`SLO 99.9% over 30 days: ${total.toLocaleString("en")} requests, budget ${allowed.toLocaleString("en")} failed requests (= ${(30 * 24 * 60 * BUDGET).toFixed(1)} minutes of full outage)`);
for (const c of ["outage", "slow burn", "blip", "normal"]) console.log(`  ${c.padEnd(10)} ${usedBy(c).toLocaleString("en").padStart(7)} failed   ${((usedBy(c) / allowed) * 100).toFixed(0).padStart(3)}% of the budget`);
const used = errors.reduce((a, b) => a + b, 0) / allowed;
console.log(`  used ${(used * 100).toFixed(0)}%, left ${((1 - used) * 100).toFixed(0)}%`);
assert.ok(used > 0.85 && used < 1);

// ── Error ratio over a window ending at minute m, from prefix sums ──
const prefix = (xs: number[]) => xs.reduce((p, x) => (p.push(p.at(-1)! + x), p), [0]);
const [pe, pr] = [prefix(errors), prefix(requests)];
const ratio = (m: number, window: number) => { const from = Math.max(0, m + 1 - window); return (pe[m + 1] - pe[from]) / (pr[m + 1] - pr[from]); };
const burn = (m: number, window: number) => ratio(m, window) / BUDGET; // 1 = spending exactly the budget over 30 days

// 2. Burn rate: how fast the budget goes
console.log("\nburn rate   error ratio   whole budget gone in   budget used in 1 h");
for (const b of [1, 6, 14.4, 100, 1000]) {
  const days = 30 / b;
  console.log(`  ${String(b).padStart(6)}×   ${((b * BUDGET) * 100).toFixed(2).padStart(9)}%   ${(days >= 1 ? `${days.toFixed(1)} days` : days * 24 >= 1 ? `${(days * 24).toFixed(1)} h` : `${(days * 1440).toFixed(0)} min`).padStart(20)}   ${((b / (30 * 24)) * 100).toFixed(1).padStart(16)}%`);
}
assert.equal(+((14.4 / (30 * 24)) * 100).toFixed(1), 2); // 14.4× for one hour = 2% of the month's budget

// 3. The budget week by week: the number that decides between shipping features and fixing reliability
const usedUntil = (day: number) => pe[day * 1440] / allowed;
console.log("\nafter day   budget used   what the error budget policy says");
for (const d of [7, 14, 21, 30]) {
  const u = usedUntil(d);
  console.log(`  ${String(d).padStart(7)}   ${(u * 100).toFixed(0).padStart(10)}%   ${u < 0.5 ? "ship as usual" : u < 0.9 ? "slow down: risky changes need a rollback plan" : "freeze features, spend the time on reliability"}`);
}
assert.ok(usedUntil(7) < 0.5 && usedUntil(14) > 0.5 && usedUntil(30) > 0.9);

// 4. Three alerting rules. An alert counts once when it starts firing
type Rule = (m: number) => "page" | "ticket" | null;
const rules: [string, Rule][] = [
  ["error ratio > 1% for 1 min", (m) => (ratio(m, 1) > 0.01 ? "page" : null)],
  ["error ratio > 1% for 5 min", (m) => ([0, 1, 2, 3, 4].every((k) => m - k >= 0 && ratio(m - k, 1) > 0.01) ? "page" : null)],
  ["burn rate, several windows", (m) =>
    (burn(m, 60) > 14.4 && burn(m, 5) > 14.4) || (burn(m, 360) > 6 && burn(m, 30) > 6) ? "page" // 2% of the budget in 1 h, or 5% in 6 h
    : burn(m, 4320) > 1 && burn(m, 360) > 1 ? "ticket" : null], // 10% in 3 days: a ticket for working hours
];
console.log("\nrule                          pages   false pages   outage paged after   slow burn noticed");
const results = rules.map(([name, rule]) => {
  let prev: string | null = null, pages = 0, falsePages = 0, outageAfter = -1, slowAfter = -1;
  for (let m = 0; m < MINUTES; m++) {
    const now = rule(m);
    if (now && now !== prev) {
      const real = m >= OUTAGE && m < OUTAGE + 30 ? "outage" : m >= SLOW_FROM && m < SLOW_TO ? "slow burn" : "none";
      if (now === "page") { pages++; if (real === "none") falsePages++; }
      if (real === "outage" && outageAfter < 0) outageAfter = m - OUTAGE + 1;
      if (real === "slow burn" && slowAfter < 0) slowAfter = m - SLOW_FROM;
    }
    prev = now;
  }
  const slow = slowAfter < 0 ? "never" : `ticket after ${(slowAfter / 60).toFixed(0)} h`;
  console.log(`  ${name.padEnd(28)}${String(pages).padStart(5)}   ${String(falsePages).padStart(11)}   ${`${outageAfter} min`.padStart(18)}   ${slow.padStart(17)}`);
  return { pages, falsePages, outageAfter, slowAfter };
});
assert.ok(results[0].falsePages === 80 && results[0].slowAfter < 0);
assert.ok(results[1].falsePages === 0 && results[1].outageAfter === 5 && results[1].slowAfter < 0);
assert.ok(results[2].falsePages === 0 && results[2].outageAfter <= 2 && results[2].slowAfter > 0 && results[2].slowAfter < 24 * 60);
