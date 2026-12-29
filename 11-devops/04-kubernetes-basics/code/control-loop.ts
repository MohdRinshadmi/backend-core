/**
 * Kubernetes in miniature: controllers that compare desired and actual state, a scheduler that packs by requests,
 * and a Service that finds pods by labels. Why "level-triggered" survives lost events.
 * Run: npx tsx 11-devops/04-kubernetes-basics/code/control-loop.ts
 */
import assert from "node:assert/strict";

let seed = 7;
const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;

type Pod = { name: string; labels: Record<string, string>; cpu: number; node?: string; phase: "Pending" | "Running"; ready: boolean };
type Node = { name: string; cpu: number; up: boolean; downFor: number };

class Cluster {
  nodes: Node[];
  pods = new Map<string, Pod>();
  private next = 0;
  constructor(nodes: number, cpuPerNode = 4000) { this.nodes = Array.from({ length: nodes }, (_, i) => ({ name: `node-${i + 1}`, cpu: cpuPerNode, up: true, downFor: 0 })); }
  create(labels: Record<string, string>, cpu: number) { const p: Pod = { name: `${labels.app}-${(this.next++).toString(36).padStart(4, "0")}`, labels, cpu, phase: "Pending", ready: false }; this.pods.set(p.name, p); return p; }
  matching(selector: Record<string, string>) { return [...this.pods.values()].filter((p) => Object.entries(selector).every(([k, v]) => p.labels[k] === v)); }
  free(node: Node) { return node.cpu - [...this.pods.values()].filter((p) => p.node === node.name).reduce((s, p) => s + p.cpu, 0); }

  // The scheduler: a node with enough unreserved CPU, the emptiest first. Otherwise the pod stays Pending
  schedule() {
    const pending: string[] = [];
    for (const p of this.pods.values()) {
      if (p.node) continue;
      const fit = this.nodes.filter((n) => n.up && this.free(n) >= p.cpu).sort((a, b) => this.free(b) - this.free(a))[0];
      if (fit) p.node = fit.name; else pending.push(p.name);
    }
    return pending;
  }
  // The kubelet on each node starts what was scheduled there
  kubelet() { for (const p of this.pods.values()) if (p.node && p.phase === "Pending") { p.phase = "Running"; p.ready = true; } }
  // The node controller: after a grace period without heartbeats, pods on the node are deleted, so that their owners create new ones
  nodeController() {
    for (const n of this.nodes) n.downFor = n.up ? 0 : n.downFor + 1;
    for (const p of [...this.pods.values()]) if (p.node && this.nodes.find((n) => n.name === p.node)!.downFor >= 2) this.pods.delete(p.name);
  }
}

// The ReplicaSet controller is LEVEL-triggered: every loop it counts, compares with the wish, and acts on the difference
const reconcile = (c: Cluster, selector: Record<string, string>, replicas: number, cpu: number) => {
  const have = c.matching(selector);
  for (let i = have.length; i < replicas; i++) c.create(selector, cpu);
  for (const p of have.slice(replicas)) c.pods.delete(p.name);
};
const loop = (c: Cluster, replicas: number, cpu = 500) => { c.nodeController(); reconcile(c, { app: "api" }, replicas, cpu); const pending = c.schedule(); c.kubelet(); return pending; };
const running = (c: Cluster) => c.matching({ app: "api" }).filter((p) => p.phase === "Running" && c.nodes.find((n) => n.name === p.node)!.up).length;

// 1. Desired: 3 replicas. A node dies, and the loop repairs it without anybody being asked
{
  const c = new Cluster(3);
  const timeline: string[] = [];
  for (let tick = 1; tick <= 6; tick++) {
    if (tick === 3) c.nodes[1].up = false; // node-2 loses power
    loop(c, 3);
    timeline.push(`${tick}:${running(c)}`);
  }
  const placement = c.matching({ app: "api" }).map((p) => p.node).sort().join(", ");
  console.log(`3 replicas, node-2 dies at tick 3. Serving per tick: ${timeline.join("  ")}. Now on: ${placement}`);
  assert.equal(running(c), 3);
  assert.ok(!placement.includes("node-2"));
}

// 2. Watch events get lost (reconnects, restarts). Edge-triggered reacts to events, level-triggered to the state
{
  const edge = new Cluster(5, 1e9), level = new Cluster(5, 1e9);
  for (const c of [edge, level]) { reconcile(c, { app: "api" }, 20, 500); c.schedule(); c.kubelet(); }
  let lost = 0;
  for (let i = 0; i < 100; i++) {
    for (const c of [edge, level]) { const victims = c.matching({ app: "api" }); if (victims.length) c.pods.delete(victims[random(victims.length)].name); } // a pod crashes
    if (random(10) === 0) lost++; else edge.create({ app: "api" }, 500); // edge: "a pod was deleted → create one", if the event arrives
    loop(level, 20);
    edge.schedule(); edge.kubelet();
  }
  console.log(`\n100 crashes, ${lost} events lost:  edge-triggered ends with ${running(edge)} of 20 pods, level-triggered with ${running(level)}`);
  assert.equal(running(edge), 20 - lost);
  assert.ok(lost > 0 && running(level) === 20);
}

// 3. The scheduler counts requests, not real usage. 3 nodes × 4 CPU
{
  const c = new Cluster(3);
  const pendingAt = (replicas: number, cpu: number) => { c.pods.clear(); return loop(c, replicas, cpu).length; };
  console.log("\nreplicas × request          scheduled   pending");
  const rows: [number, number][] = [[10, 1000], [12, 1000], [14, 1000], [3, 5000]];
  const pend = rows.map(([n, cpu]) => { const p = pendingAt(n, cpu); console.log(`  ${String(n).padStart(2)} × ${(cpu / 1000).toFixed(0)} CPU`.padEnd(28) + `${String(n - p).padStart(5)}   ${String(p).padStart(7)}${p ? "   ← 0/3 nodes available: insufficient cpu" : ""}`); return p; });
  assert.deepEqual(pend, [0, 0, 2, 3]); // a 5-CPU pod fits on no 4-CPU node, though 12 are free in total
  console.log("  (the pods may use only 10% of what they requested: the scheduler does not know)");
}

// 4. A Service sends traffic to pods that match its selector AND are ready
{
  const c = new Cluster(3, 1e9);
  for (let i = 0; i < 3; i++) c.create({ app: "api", version: "v1" }, 500);
  c.create({ app: "api", version: "v2" }, 500); // a new version, still starting
  c.create({ app: "API" }, 500); // a typo in the label
  c.schedule(); c.kubelet();
  c.matching({ version: "v2" })[0].ready = false;
  const endpoints = (selector: Record<string, string>) => c.matching(selector).filter((p) => p.ready).length;
  const cases: [string, Record<string, string>][] = [["app: api", { app: "api" }], ["app: api, version: v1", { app: "api", version: "v1" }], ["app: apl  (typo)", { app: "apl" }]];
  console.log("\nService selector             endpoints");
  for (const [name, sel] of cases) console.log(`  ${name.padEnd(28)} ${endpoints(sel)}${endpoints(sel) ? "" : "   ← every request fails, and no error says why"}`);
  assert.deepEqual(cases.map(([, s]) => endpoints(s)), [3, 3, 0]);
}
