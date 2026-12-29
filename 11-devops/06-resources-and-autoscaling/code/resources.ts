/**
 * Requests, limits and the autoscaler: CPU throttling at 64% average use, a heap that does not know the container's limit,
 * an HPA that flaps without a stabilization window, and who is evicted first.
 * Run: npx tsx 11-devops/06-resources-and-autoscaling/code/resources.ts
 */
import assert from "node:assert/strict";

const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))];

// ── 1. A CPU limit is a quota per 100 ms period, shared by ALL threads of the container (CFS) ──
// Requests: 10 ms of CPU every 25 ms on the main thread. Every 500 ms, 3 helper threads (GC, libuv) burst for 40 ms each.
function cpu(limit: number | null) {
  const PERIOD = 100, quota = limit === null ? Infinity : limit * PERIOD;
  const queue: { arrived: number; left: number }[] = [], latencies: number[] = [];
  let gc = [0, 0, 0], used = 0, cpuTotal = 0, throttled = 0, wasThrottled = false;
  for (let t = 0; t < 20_000; t++) {
    if (t % PERIOD === 0) { if (wasThrottled) throttled++; used = 0; wasThrottled = false; }
    if (t % 25 === 0) queue.push({ arrived: t, left: 10 });
    if (t % 500 === 0) gc = [40, 40, 40];
    const runnable = (queue.length ? 1 : 0) + gc.filter((g) => g > 0).length;
    if (!runnable) continue;
    const budget = Math.min(runnable, quota - used); // up to one ms of CPU per runnable thread, if quota is left
    if (budget < runnable) wasThrottled = true;
    const share = budget / runnable;
    used += budget; cpuTotal += budget;
    gc = gc.map((g) => (g > 0 ? g - share : 0));
    if (queue.length && (queue[0].left -= share) <= 1e-9) latencies.push(t + 1 - queue.shift()!.arrived);
  }
  return { average: cpuTotal / 20_000, p50: pct(latencies, 50), p99: pct(latencies, 99), throttled: (throttled / 200) * 100 };
}

// ── 2. Memory: the container's RSS = V8 heap + ~80 MiB outside the heap. The kernel kills at the limit ──
function memory(limitMiB: number, maxOldSpace: number, liveMiB: number) {
  const OUTSIDE = 80;
  let heap = 0;
  for (let step = 0; step < 10_000; step++) {
    heap += 2; // garbage from requests. V8 collects harder only as the heap nears ITS OWN limit
    if (heap >= maxOldSpace) { heap = liveMiB; if (heap >= maxOldSpace) return "crash: JavaScript heap out of memory"; }
    if (heap + OUTSIDE > limitMiB) return "OOMKilled (exit 137), no stack trace";
    if (heap < liveMiB) heap = liveMiB;
  }
  return "fine";
}

// ── 3. The HPA: desired = ceil(current × utilization / target). Without a window it follows every bump ──
function hpa(windowSteps: number) {
  let seed = 3;
  const noise = () => ((seed = (seed * 16807) % 2147483647) % 1000) / 1000 - 0.5;
  const TARGET = 60, PER_POD = 100, READY_AFTER = 4; // a pod handles 100 rps at 100% of its request; new pods need 4 steps (60 s)
  let replicas = 4, changes = 0, overloaded = 0, podSteps = 0;
  const starting: number[] = [], recent: number[] = [];
  for (let step = 0; step < 480; step++) { // 2 hours in steps of 15 s
    const rps = (step >= 160 && step < 240 ? 1500 : 400) * (1 + noise() * 0.5);
    while (starting.length && starting[0] <= step) { starting.shift(); }
    const ready = replicas - starting.length;
    const utilization = (rps / (ready * PER_POD)) * 100;
    if (utilization > 100) overloaded++;
    let desired = Math.max(2, Math.min(30, Math.ceil(replicas * (utilization / TARGET))));
    if (Math.abs(utilization / TARGET - 1) <= 0.1) desired = replicas; // tolerance of 10%
    recent.push(desired); if (recent.length > windowSteps) recent.shift();
    const next = desired > replicas ? desired : Math.max(...recent); // scale up at once, scale down to the highest recent wish
    if (next !== replicas) { changes++; for (let i = replicas; i < next; i++) starting.push(step + READY_AFTER); replicas = next; }
    podSteps += replicas;
  }
  return { changes, overloadedMin: overloaded / 4, avgPods: podSteps / 480 };
}

// 1
console.log("CPU limit   average use   p50     p99     periods throttled");
const runs = ([null, 2, 1] as const).map((limit) => {
  const r = cpu(limit);
  console.log(`  ${(limit === null ? "none" : `${limit} CPU`).padEnd(10)}${`${r.average.toFixed(2)} CPU`.padEnd(14)}${`${r.p50} ms`.padEnd(8)}${`${r.p99} ms`.padEnd(8)}${r.throttled.toFixed(0)}%`);
  return r;
});
assert.ok(runs[2].average < 0.7, "on average well below the limit");
assert.ok(runs[2].p99 > 4 * runs[0].p99, "…and still slow, because bursts use up the quota");
assert.equal(runs[1].throttled, 0);

// 2
console.log("\ncontainer limit 512 MiB          live data   result");
const cases: [string, number, number][] = [["--max-old-space-size=1024", 1024, 300], ["--max-old-space-size=384", 384, 300], ["--max-old-space-size=384", 384, 420]];
const outcomes = cases.map(([flag, max, live]) => { const r = memory(512, max, live); console.log(`  ${flag.padEnd(31)}${`${live} MiB`.padEnd(12)}${r}`); return r.split(" ")[0]; });
assert.deepEqual(outcomes, ["OOMKilled", "fine", "crash:"]);

// 3
const [flappy, calm] = [hpa(1), hpa(20)];
console.log(`\nHPA, target 60%, a spike from 400 to 1500 rps for 20 minutes, ±25% noise:`);
console.log(`  no scale-down window:     ${flappy.changes} changes in 2 h, overloaded ${flappy.overloadedMin} min, ${flappy.avgPods.toFixed(1)} pods on average`);
console.log(`  5-minute window:          ${calm.changes} changes in 2 h, overloaded ${calm.overloadedMin} min, ${calm.avgPods.toFixed(1)} pods on average`);
assert.ok(calm.changes < flappy.changes / 2 && calm.overloadedMin <= flappy.overloadedMin);

// 4. Quality of service classes decide who is evicted first when a node runs out of memory
type Spec = { name: string; requests?: number; limits?: number; using: number };
const qos = (s: Spec) => (s.requests === undefined && s.limits === undefined ? "BestEffort" : s.requests === s.limits ? "Guaranteed" : "Burstable");
const pods: Spec[] = [
  { name: "payments", requests: 512, limits: 512, using: 480 },
  { name: "api", requests: 256, limits: 1024, using: 700 },
  { name: "reports", requests: 256, limits: 1024, using: 300 },
  { name: "debug-shell", using: 50 },
];
const rank = { BestEffort: 0, Burstable: 1, Guaranteed: 2 };
const order = [...pods].sort((a, b) => rank[qos(a)] - rank[qos(b)] || (b.using - (b.requests ?? 0)) - (a.using - (a.requests ?? 0)));
console.log(`\nnode out of memory, eviction order: ${order.map((p) => `${p.name} (${qos(p)})`).join(" → ")}`);
assert.deepEqual(order.map((p) => p.name), ["debug-shell", "api", "reports", "payments"]);
