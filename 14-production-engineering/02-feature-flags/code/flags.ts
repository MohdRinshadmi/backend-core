/**
 * Feature flags that behave: stable bucketing instead of a coin flip per request, ramps that only add users, per-flag
 * salts so experiments do not overlap, local evaluation that survives the flag service going down, and a kill switch.
 * Run: npx tsx 14-production-engineering/02-feature-flags/code/flags.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

let seed = 11;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const users = Array.from({ length: 10_000 }, (_, i) => `user-${i}`);

/** 0..9999: the same user and flag always land in the same bucket. */
const bucket = (flag: string, userId: string) => createHash("sha256").update(`${flag}:${userId}`).digest().readUInt32BE(0) % 10_000;
const enabled = (flag: string, userId: string, percent: number) => bucket(flag, userId) < percent * 100;

// ── 1. A coin flip per request against a stable hash ──
const sessionUsers = users.slice(0, 1000);
let flickerRandom = 0, flickerHash = 0;
for (const u of sessionUsers) {
  const seenRandom = new Set<boolean>(), seenHash = new Set<boolean>();
  for (let r = 0; r < 20; r++) { seenRandom.add(random() < 0.1); seenHash.add(enabled("new-checkout", u, 10)); }
  if (seenRandom.size > 1) flickerRandom++;
  if (seenHash.size > 1) flickerHash++;
}
console.log("1. 10% rollout, 1,000 users, 20 page views each");
console.log(`   Math.random() < 0.1 per request:  ${flickerRandom} users saw both the old and new checkout`);
console.log(`   hash(flag:user) per user:         ${flickerHash} users saw both`);
assert.ok(flickerRandom > 800 && flickerHash === 0);

// ── 2. Ramping up: 1% -> 5% -> 25% -> 50% -> 100% ──
const steps = [1, 5, 25, 50, 100];
let lostHash = 0, lostRedraw = 0;
let prevHash = new Set<string>(), prevRedraw = new Set<string>();
for (const p of steps) {
  const nowHash = new Set(users.filter((u) => enabled("new-checkout", u, p)));
  const nowRedraw = new Set(users.filter(() => random() < p / 100)); // a new random assignment at each step
  for (const u of prevHash) if (!nowHash.has(u)) lostHash++;
  for (const u of prevRedraw) if (!nowRedraw.has(u)) lostRedraw++;
  prevHash = nowHash; prevRedraw = nowRedraw;
}
console.log(`\n2. Ramp ${steps.join("% -> ")}% over 10,000 users. Users who had the feature and then lost it:`);
console.log(`   new random draw at each step:  ${lostRedraw.toLocaleString("en-US")}`);
console.log(`   hash buckets (a bigger range): ${lostHash}`);
assert.equal(lostHash, 0); assert.ok(lostRedraw > 1000);

// ── 3. Two experiments, each on 10% of users ──
const sameSalt = (u: string) => createHash("sha256").update(u).digest().readUInt32BE(0) % 10_000 < 1000;
const both = (a: (u: string) => boolean, b: (u: string) => boolean) => users.filter((u) => a(u) && b(u)).length;
const inFirst = users.filter(sameSalt).length;
const overlapSame = both(sameSalt, sameSalt);
const inFirstPerFlag = users.filter((u) => enabled("new-checkout", u, 10)).length;
const overlapPerFlag = both((u) => enabled("new-checkout", u, 10), (u) => enabled("free-shipping-banner", u, 10));
console.log("\n3. Two experiments, each on 10% of 10,000 users. Users of the first who are also in the second:");
console.log(`   hash(user) for every flag:     ${overlapSame} of ${inFirst}: the same users get every experiment`);
console.log(`   hash(flag:user), per flag:     ${overlapPerFlag} of ${inFirstPerFlag}: about 10%, as chance would have it`);
assert.equal(overlapSame, inFirst); assert.ok(overlapPerFlag > 60 && overlapPerFlag < 140);

// ── 4. The flag service goes down for 60 s ──
// 200 requests per second, each evaluates 3 flags. Remote: an HTTP call per evaluation with a 1 s timeout.
// Local: the SDK keeps the rules in memory (streamed or polled), evaluates in-process, and keeps the last rules on failure.
function outage(mode: "remote" | "local") {
  let slow = 0, wrongDefault = 0;
  for (let t = 0; t < 300; t++) {
    const down = t >= 120 && t < 180;
    for (let r = 0; r < 200; r++) {
      if (!down) continue;
      if (mode === "remote") { slow++; wrongDefault++; } // waits the full timeout, then falls back to the code default
    }
  }
  return { slow, wrongDefault };
}
const remote = outage("remote"), local = outage("local");
console.log("\n4. The flag service is down for 60 s, 200 requests/s, 3 flags per request");
console.log(`   remote call per evaluation (1 s timeout): ${remote.slow.toLocaleString("en-US")} requests slowed by 3 s, all on code defaults`);
console.log(`   rules cached in process:                  ${local.slow} affected: last known rules keep being used`);
assert.equal(remote.slow, 12_000); assert.equal(local.slow, 0);

// ── 5. A bad feature: kill switch against a rollback deploy ──
// The new checkout errors on 20% of its requests. It is on for 50% of 100 req/s. Alert after 3 minutes.
const errorsPerSecond = 100 * 0.5 * 0.2;
const fix = { "roll back with a deploy (build + rollout)": 3 * 60 + 12 * 60, "flip the kill switch": 3 * 60 + 30 };
console.log("\n5. A flagged feature fails 20% of its requests. Alert after 3 min. Failed checkouts until fixed:");
const failed: Record<string, number> = {};
for (const [how, seconds] of Object.entries(fix)) { failed[how] = errorsPerSecond * seconds; console.log(`   ${how.padEnd(42)} ${failed[how].toLocaleString("en-US")}`); }
assert.equal(failed["flip the kill switch"], 2100);

// ── 6. Flag debt ──
console.log("\n6. Every boolean flag doubles the number of possible code paths:");
for (const n of [3, 10, 20]) console.log(`   ${String(n).padStart(2)} live flags -> ${(2 ** n).toLocaleString("en-US")} combinations nobody tests`);
