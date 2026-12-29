/**
 * Incident response by the numbers: "mitigate first" against "find the root cause first" over 1,000 simulated incidents,
 * a timeline built from raw events with the durations that matter, and why mean time to recovery misleads.
 * Run: npx tsx 14-production-engineering/08-incident-response/code/incidents.ts
 */
import assert from "node:assert/strict";

let seed = 13;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const logNormal = (median: number, sigma: number) => { const u = 1 - random(), v = random(); return median * Math.exp(sigma * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)); };
const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))];
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ── 1. Mitigate first, or diagnose first? ──
// 70% of incidents are caused by a recent change (deploy, config, flag). Rolling back takes 6 minutes.
// Finding the root cause takes a median of 40 minutes (long tail). Fixing it forward after that takes 15.
// Policy A: diagnose, then fix. Policy B: if a change went out in the last 2 hours, roll it back first; if that does
// not help, diagnose as in A. 85% of incidents have a recent change, including many that are not caused by it.
const impactA: number[] = [], impactB: number[] = [];
let rolledBackForNothing = 0;
for (let i = 0; i < 1000; i++) {
  const causedByChange = random() < 0.7;
  const recentChange = causedByChange || random() < 0.5; // unrelated changes happen too
  const diagnose = logNormal(40, 0.8);
  impactA.push(diagnose + 15);
  if (recentChange && causedByChange) impactB.push(6);
  else if (recentChange) { rolledBackForNothing++; impactB.push(6 + diagnose + 15); }
  else impactB.push(diagnose + 15);
}
console.log("1. 1,000 incidents, minutes of user impact:");
console.log(`   diagnose first, then fix:            median ${pct(impactA, 0.5).toFixed(0).padStart(3)}, p90 ${pct(impactA, 0.9).toFixed(0).padStart(3)}, total ${Math.round(impactA.reduce((a, b) => a + b) / 60).toLocaleString("en-US")} hours`);
console.log(`   roll back recent changes first:      median ${pct(impactB, 0.5).toFixed(0).padStart(3)}, p90 ${pct(impactB, 0.9).toFixed(0).padStart(3)}, total ${Math.round(impactB.reduce((a, b) => a + b) / 60).toLocaleString("en-US")} hours`);
console.log(`   rollbacks that did not help: ${rolledBackForNothing} (each cost 6 minutes, and ruled out a suspect)`);
assert.ok(pct(impactB, 0.5) < 10 && pct(impactA, 0.5) > 40);
assert.ok(impactB.reduce((a, b) => a + b) < impactA.reduce((a, b) => a + b) * 0.5);

// ── 2. A timeline from raw events ──
const events: [string, string, string][] = [
  ["14:02", "deploy", "checkout v2.31.0 rolled out to all regions"],
  ["14:09", "metric", "checkout error rate leaves its normal band (first user impact)"],
  ["14:17", "alert", "SLO burn-rate alert fires: checkout availability"],
  ["14:17", "page", "primary on-call paged"],
  ["14:22", "page", "no acknowledgement after 5 min: secondary paged"],
  ["14:24", "ack", "secondary acknowledges"],
  ["14:27", "declare", "SEV2 declared, incident channel opened, incident commander assigned"],
  ["14:31", "action", "rollback of checkout v2.31.0 started"],
  ["14:38", "mitigated", "error rate back to normal"],
  ["15:50", "resolved", "root cause found: null shipping address for gift orders; fix deployed with a test"],
];
const minute = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };
const at = (kind: string) => minute(events.find(([, k]) => k === kind)![0]);
const start = at("metric");
const durations: Record<string, number> = {
  "time to detect (impact -> alert)": at("alert") - start,
  "time to acknowledge (alert -> ack)": at("ack") - at("alert"),
  "time to mitigate (impact -> mitigated)": at("mitigated") - start,
  "time to resolve (impact -> fixed)": at("resolved") - start,
};
console.log("\n2. Timeline built from events (alerts, pages, deploys, chat):");
for (const [t, kind, what] of events) console.log(`   ${t}  ${kind.padEnd(9)} ${what}`);
console.log("   ---");
for (const [k, v] of Object.entries(durations)) console.log(`   ${k.padEnd(40)} ${v} min`);
console.log(`   users were affected for ${durations["time to mitigate (impact -> mitigated)"]} min; the root cause took ${durations["time to resolve (impact -> fixed)"]} min but users did not wait for it`);
assert.equal(durations["time to detect (impact -> alert)"], 8);
assert.equal(durations["time to acknowledge (alert -> ack)"], 7);
assert.equal(durations["time to mitigate (impact -> mitigated)"], 29);

// ── 3. Why "MTTR" misleads ──
// A quarter with 25 incidents: most are short, one is a long regional outage.
const quarter = Array.from({ length: 24 }, () => Math.round(logNormal(25, 0.6)));
quarter.push(600);
const prevQuarter = Array.from({ length: 25 }, () => Math.round(logNormal(35, 0.6)));
console.log("\n3. Time to mitigate over a quarter, 25 incidents, one of them a 10-hour regional outage:");
console.log(`   this quarter:     mean ${mean(quarter).toFixed(0).padStart(3)} min, median ${pct(quarter, 0.5).toFixed(0).padStart(2)} min, p90 ${pct(quarter, 0.9).toFixed(0)} min`);
console.log(`   previous quarter: mean ${mean(prevQuarter).toFixed(0).padStart(3)} min, median ${pct(prevQuarter, 0.5).toFixed(0).padStart(2)} min, p90 ${pct(prevQuarter, 0.9).toFixed(0)} min`);
console.log("   the mean says things got worse; the median and p90 say most incidents got shorter. Neither shows the outage itself:");
console.log("   look at the distribution, and review the big ones one by one.");
assert.ok(mean(quarter) > mean(prevQuarter) && pct(quarter, 0.5) < pct(prevQuarter, 0.5));
