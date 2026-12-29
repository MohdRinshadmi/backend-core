/**
 * Getting a tested change to users safely: build once and promote, release strategies against a bad version,
 * canary analysis that is neither blind nor jumpy, migrations that allow a rollback, and GitOps.
 * Run: npx tsx 11-devops/09-continuous-delivery/code/delivery.ts
 */
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

let seed = 9;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 10);

// ── 1. Build once, promote the same digest. Rebuilding per environment ships something untested ──
{
  const registry = ["1.2.0"]; // versions of a dependency that match "^1.2.0"
  const build = (lockfile: boolean) => { const v = lockfile ? "1.2.0" : registry.at(-1)!; return { dep: v, digest: `sha256:${sha(`code v7 + dep ${v}`)}` }; };
  const staging = build(false);
  registry.push("1.3.0"); // published between Tuesday's staging build and Thursday's production build. It has a bug
  const rebuilt = build(false), promoted = staging;
  console.log(`tested in staging: ${staging.digest} (dep ${staging.dep})`);
  console.log(`  production, rebuilt: ${rebuilt.digest} (dep ${rebuilt.dep}) ← never tested.   promoted: ${promoted.digest}`);
  assert.notEqual(rebuilt.digest, staging.digest);
  assert.equal(promoted.digest, staging.digest);
}

// ── 2. A bad release (5% errors instead of 0.1%), 100 requests per second. How many users hit it? ──
function release(strategy: string) {
  const RPS = 100, BAD = 0.05, ALERT_AFTER = 300, ROLLBACK = 120; // a person is paged after 5 min, a redeploy takes 2 min
  const canaryEnd = strategy.startsWith("canary") ? canaryDetection(true).seconds : 0; // when the analysis rolls back
  let failed = 0;
  for (let t = 0; t < 3600; t++) {
    let share = 0; // share of traffic on the new version
    if (strategy === "all at once") share = t < ALERT_AFTER + ROLLBACK ? 1 : 0;
    if (strategy === "rolling, 10% per minute") share = t < ALERT_AFTER ? Math.min(1, (Math.floor(t / 60) + 1) / 10) : t < ALERT_AFTER + ROLLBACK ? 0.5 : 0;
    if (strategy === "blue-green") share = t < ALERT_AFTER ? 1 : 0; // switching back is instant: the old version is still running
    if (strategy === "canary 5%, automatic analysis") share = t < canaryEnd ? 0.05 : 0;
    failed += RPS * share * BAD;
  }
  return Math.round(failed);
}
// The canary's analysis: compare its error rate with the baseline's, only once there are enough requests
function canaryDetection(bad: boolean, careful = true) {
  const RPS = 5, BASE = 0.001, rate = bad ? 0.05 : BASE;
  let requests = 0, errors = 0;
  for (let t = 1; t <= 1800; t++) {
    for (let r = 0; r < RPS; r++) { requests++; if (random() < rate) errors++; }
    const expected = BASE * requests;
    const limit = careful ? expected + 3 * Math.sqrt(expected) + 1 : expected; // careful: about three standard deviations above normal
    if ((!careful || requests >= 200) && errors > limit) return { rolledBack: true, seconds: t }; // careful: only with enough requests
  }
  return { rolledBack: false, seconds: 1800 };
}

// ── 3. Renaming a column while old and new versions run side by side, and while a rollback must stay possible ──
type Schema = Set<string>;
const v1 = (s: Schema) => s.has("name"); // reads and writes "name"
const v2 = (s: Schema) => s.has("first_name") && s.has("last_name");
function phases(plan: [string, string[], string[]][]) { // label, columns added, columns dropped
  const schema: Schema = new Set(["id", "name"]), rows: { phase: string; old: boolean; neu: boolean }[] = [];
  for (const [phase, add, drop] of plan) { add.forEach((c) => schema.add(c)); drop.forEach((c) => schema.delete(c)); rows.push({ phase, old: v1(schema), neu: v2(schema) }); }
  return rows;
}

// 2
console.log("\nbad release, 100 req/s, 5% errors          failed requests");
const results = ["all at once", "rolling, 10% per minute", "blue-green", "canary 5%, automatic analysis"].map((s) => { const n = release(s); console.log(`  ${s.padEnd(42)} ${n.toLocaleString("en")}`); return n; });
assert.ok(results[3] < results[2] / 20 && results[2] < results[0]);
const goodRuns = Array.from({ length: 200 }, () => canaryDetection(false));
const jumpy = Array.from({ length: 200 }, () => canaryDetection(false, false));
console.log(`  canary analysis on 200 GOOD releases: ${goodRuns.filter((r) => r.rolledBack).length} rolled back by mistake. Any error above the baseline, from the first request on: ${jumpy.filter((r) => r.rolledBack).length}`);
assert.ok(goodRuns.filter((r) => r.rolledBack).length <= 5 && jumpy.filter((r) => r.rolledBack).length > 20);

// 3
console.log("\nrename name → first_name + last_name      old app   new app");
const show = (title: string, rows: ReturnType<typeof phases>) => { console.log(`  ${title}`); for (const r of rows) console.log(`    ${r.phase.padEnd(38)}${(r.old ? "works" : "BROKEN").padEnd(10)}${r.neu ? "works" : "BROKEN"}`); };
const oneStep = phases([["migrate: rename, deploy v2", ["first_name", "last_name"], ["name"]]]);
const expandContract = phases([
  ["1 expand: add columns, backfill", ["first_name", "last_name"], []],
  ["2 deploy v2 (writes both)", [], []],
  ["3 contract: drop name, days later", [], ["name"]],
]);
show("in one step:", oneStep);
show("expand and contract:", expandContract);
assert.equal(oneStep[0].old, false); // old pods still running during the rollout fail, and a rollback is impossible
assert.ok(expandContract.slice(0, 2).every((r) => r.old && r.neu));

// ── 4. GitOps: git holds the desired state, an agent makes the cluster match it, again and again ──
{
  const git = { replicas: 3, image: "api:3f9c2a1", config: { LOG_LEVEL: "info" } };
  const configName = (c: object, hashed: boolean) => (hashed ? `api-config-${sha(JSON.stringify(c)).slice(0, 6)}` : "api-config");
  const render = (hashed: boolean) => ({ replicas: git.replicas, image: git.image, configRef: configName(git.config, hashed) });
  const live = render(true);
  Object.assign(live, { replicas: 10, image: "api:hotfix-on-laptop" }); // somebody runs kubectl edit at night
  const drift = Object.keys(live).filter((k) => live[k as keyof typeof live] !== render(true)[k as keyof typeof live]);
  Object.assign(live, render(true)); // the next sync
  console.log(`\nkubectl edit at night: drift in ${drift.join(", ")} found and reverted at the next sync`);
  assert.deepEqual(live, render(true));
  // Changing a ConfigMap does not restart pods. A name with the content's hash changes the pod template, so it rolls out
  const before = [render(false), render(true)];
  git.config = { LOG_LEVEL: "debug" };
  const after = [render(false), render(true)];
  const rollsOut = before.map((b, i) => JSON.stringify(b) !== JSON.stringify(after[i]));
  console.log(`LOG_LEVEL changed: fixed name "api-config" → pods ${rollsOut[0] ? "restart" : "keep the old value until they happen to restart"}. Hashed name → ${rollsOut[1] ? "a normal rollout" : "nothing"}`);
  assert.deepEqual(rollsOut, [false, true]);
}
