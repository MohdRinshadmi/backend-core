/**
 * Pods that leave without dropping requests, rollouts that stop on a broken version, and probes that cause outages.
 * Part 1 uses real HTTP servers behind a small load balancer whose endpoint list updates late, as in a cluster.
 * Run: npx tsx 11-devops/05-probes-and-rolling-updates/code/rollout.ts
 */
import http from "node:http";
import { once } from "node:events";
import { type AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

// ── 1. The termination race: SIGTERM and "remove from endpoints" happen at the same time, but the second needs a while ──
type Mode = "exits at once" | "closes the server at once" | "preStop sleep, then drains";
async function pod(name: string) {
  const server = http.createServer((_req, res) => setTimeout(() => res.end(name), 5));
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { name, port: (server.address() as AddressInfo).port, server };
}
async function terminationRace(mode: Mode) {
  const pods = await Promise.all(["pod-1", "pod-2", "pod-3"].map(pod));
  let endpoints = pods.map((p) => p.port), next = 0;
  const PROPAGATION_MS = 300, PRESTOP_MS = 600; // until every node and proxy knows; and the preStop sleep
  const call = (port: number) => new Promise<boolean>((resolve) => {
    http.get({ host: "127.0.0.1", port, agent: false }, (res) => { res.resume(); res.on("end", () => resolve(res.statusCode === 200)); }).on("error", () => resolve(false));
  });
  const results: Promise<boolean>[] = [];
  const t0 = Date.now();
  setTimeout(async () => { // the pod gets SIGTERM at 200 ms…
    const victim = pods[1];
    setTimeout(() => { endpoints = endpoints.filter((p) => p !== victim.port); }, PROPAGATION_MS); // …and the proxies learn of it later
    if (mode === "preStop sleep, then drains") await sleep(PRESTOP_MS); // keep serving until nobody sends any more
    victim.server.close(); // no new connections. In-flight requests may finish
    if (mode === "exits at once") victim.server.closeAllConnections();
  }, 200);
  while (Date.now() - t0 < 1200) { results.push(call(endpoints[next++ % endpoints.length])); await sleep(5); }
  const ok = await Promise.all(results);
  for (const p of pods) { p.server.close(); p.server.closeAllConnections(); }
  return { sent: ok.length, failed: ok.filter((x) => !x).length };
}

// ── 2. A rolling update, 4 replicas, maxSurge 1, maxUnavailable 0. Version 2 is broken: it never answers correctly ──
function rollout(readinessProbe: boolean) {
  type P = { version: 1 | 2; ready: boolean };
  let pods: P[] = Array.from({ length: 4 }, () => ({ version: 1, ready: true }));
  let failed = 0, served = 0;
  for (let second = 0; second < 120; second++) {
    const old = pods.filter((p) => p.version === 1), fresh = pods.filter((p) => p.version === 2);
    if (old.length && fresh.every((p) => p.ready)) { // the controller waits until the new pod counts as ready
      if (fresh.length) pods.splice(pods.indexOf(old[0]), 1); // then removes an old one…
      if (pods.filter((p) => p.version === 1).length) pods.push({ version: 2, ready: !readinessProbe }); // …and surges a new one
    }
    for (const p of pods.filter((p) => p.ready)) { served += 10; if (p.version === 2) failed += 10; } // 10 requests per ready pod per second
  }
  return { failed: (failed / served) * 100, v1Left: pods.filter((p) => p.version === 1).length };
}

// ── 3. The database is slow for 30 s. What does a liveness probe that checks the database do? ──
function dbSlowdown(livenessChecksDb: boolean) {
  const PODS = 10, COLD_START = 25; // seconds until a restarted pod is ready again
  const restartedAt = new Array<number>(PODS).fill(-Infinity), failures = new Array<number>(PODS).fill(0);
  let outage = 0, restarts = 0;
  for (let t = 0; t < 240; t++) {
    const dbSlow = t >= 60 && t < 90;
    if (t % 10 === 0) for (let i = 0; i < PODS; i++) { // the probe every 10 s, failureThreshold 3
      if (t - restartedAt[i] < COLD_START) continue;
      failures[i] = livenessChecksDb && dbSlow ? failures[i] + 1 : 0;
      if (failures[i] >= 3) { restartedAt[i] = t; failures[i] = 0; restarts++; } // the kubelet kills and restarts the container
    }
    const ready = restartedAt.filter((r) => t - r >= COLD_START).length;
    if (dbSlow || ready === 0) outage++; // nothing works while the db is slow, or while no pod is up
  }
  return { outage, restarts };
}

async function main() {
  console.log("pod removed during traffic, every 5 ms a request    sent   failed");
  const race: number[] = [];
  for (const mode of ["exits at once", "closes the server at once", "preStop sleep, then drains"] as const) {
    const r = await terminationRace(mode);
    race.push(r.failed);
    console.log(`  ${mode.padEnd(48)}  ${String(r.sent).padStart(4)}   ${String(r.failed).padStart(6)}`);
  }
  assert.ok(race[0] > 5 && race[1] > 5, "closing at once must drop requests that are still being routed to it");
  assert.equal(race[2], 0);

  const [without, withProbe] = [rollout(false), rollout(true)];
  console.log(`\nbroken v2, rolling update:   without readiness probe ${without.failed.toFixed(0)}% failed, ${without.v1Left} old pods left`);
  console.log(`                             with readiness probe    ${withProbe.failed.toFixed(0)}% failed, ${withProbe.v1Left} old pods left (rollout stuck: an alert, not an outage)`);
  assert.ok(without.failed > 50 && without.v1Left === 0);
  assert.equal(withProbe.failed, 0);
  assert.equal(withProbe.v1Left, 4);

  const [checksDb, processOnly] = [dbSlowdown(true), dbSlowdown(false)];
  console.log(`\ndatabase slow for 30 s:      liveness checks the db: ${checksDb.outage} s outage, ${checksDb.restarts} restarts`);
  console.log(`                             liveness checks only the process: ${processOnly.outage} s outage, ${processOnly.restarts} restarts`);
  assert.equal(processOnly.outage, 30);
  assert.ok(checksDb.outage > processOnly.outage && checksDb.restarts === 10);

  // ── 4. An app that needs 40 s to start, and a liveness probe that starts checking after 10 s ──
  const survives = (startSeconds: number, firstCheckAfter: number, allowedFailures: number, period: number) => firstCheckAfter + allowedFailures * period > startSeconds;
  const plain = survives(40, 10, 3, 10), startup = survives(40, 0, 30, 2);
  console.log(`\nslow start (40 s): liveness after 10 s, 3 × 10 s: ${plain ? "starts" : "killed before it is up, CrashLoopBackOff"}. startupProbe 30 × 2 s: ${startup ? "starts" : "killed"}`);
  assert.deepEqual([plain, startup], [false, true]);
}
await main();
