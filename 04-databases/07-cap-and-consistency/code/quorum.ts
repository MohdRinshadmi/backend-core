/**
 * Quorums, a network partition, and what happens to conflicting writes. A simulation in memory.
 * Run: npx tsx 04-databases/07-cap-and-consistency/code/quorum.ts
 */
import assert from "node:assert/strict";

/** A small seeded generator, so every run gives the same result. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// 1. Write to W replicas, then read from R. The other replicas have not caught up yet.
function staleReads(N: number, W: number, R: number, trials = 10_000): number {
  const rnd = random(42);
  const pick = (k: number) => Array.from({ length: N }, (_, i) => ({ i, r: rnd() })).sort((a, b) => a.r - b.r).slice(0, k).map((x) => x.i);
  let stale = 0;
  for (let version = 1; version <= trials; version++) {
    const replicas = new Array<number>(N).fill(version - 1);
    for (const i of pick(W)) replicas[i] = version;
    const newestSeen = Math.max(...pick(R).map((i) => replicas[i]));
    if (newestSeen < version) stale++;
  }
  return stale / trials;
}
console.log("N=3: share of reads that miss the latest write");
for (const [W, R] of [[1, 1], [2, 1], [2, 2], [3, 1]]) {
  const share = staleReads(3, W, R);
  console.log(`  W=${W} R=${R}  R+W${R + W > 3 ? " > " : " <= "}N  ${(share * 100).toFixed(1).padStart(5)}% stale`);
  assert.equal(share === 0, R + W > 3); // overlap is what decides
}

// 2. A partition: nodes 0 and 1 on one side, nodes 2, 3 and 4 on the other
type Cell = { value: string; time: number };
class Store {
  nodes: (Cell | undefined)[] = new Array(5).fill(undefined);
  constructor(private mode: "CP" | "AP") {}
  write(reachable: number[], cell: Cell): boolean {
    if (this.mode === "CP" && reachable.length <= this.nodes.length / 2) return false; // no majority: refuse
    for (const i of reachable) this.nodes[i] = cell;
    return true;
  }
}
const small = [0, 1], large = [2, 3, 4];
const cp = new Store("CP"), ap = new Store("AP");
assert.deepEqual([cp.write(small, { value: "x", time: 1 }), cp.write(large, { value: "y", time: 2 })], [false, true]);
assert.deepEqual([ap.write(small, { value: "x", time: 1 }), ap.write(large, { value: "y", time: 2 })], [true, true]);
console.log("\nduring a partition");
console.log("  CP: the smaller side refused the write, so there is one truth");
console.log("  AP: both sides accepted, and now hold", [...new Set(ap.nodes.map((c) => c!.value))].join(" and "));

// 3. The link is back. How should AP merge?
// 3a. Last write wins: one accepted write disappears. With a wrong clock it may be the newer one.
const lastWriteWins = (a: Cell, b: Cell) => (a.time >= b.time ? a : b);
const really_first = { value: "old address", time: 1_005 }; // this machine's clock runs 5 seconds fast
const really_second = { value: "new address", time: 1_002 };
assert.equal(lastWriteWins(really_first, really_second).value, "old address");
console.log("\nmerging");
console.log("  last write wins with a fast clock kept:", lastWriteWins(really_first, really_second).value);

// 3b. Version vectors: count the writes of each node, and notice when neither side knew of the other
type Vector = Record<string, number>;
function compare(a: Vector, b: Vector): "equal" | "before" | "after" | "concurrent" {
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const less = keys.some((k) => (a[k] ?? 0) < (b[k] ?? 0));
  const more = keys.some((k) => (a[k] ?? 0) > (b[k] ?? 0));
  return less && more ? "concurrent" : less ? "before" : more ? "after" : "equal";
}
assert.equal(compare({ A: 1 }, { A: 2 }), "before"); // safe to replace
assert.equal(compare({ A: 2 }, { A: 1, B: 1 }), "concurrent"); // a real conflict: ask, or merge
console.log("  version vectors: {A:2} and {A:1,B:1} are", compare({ A: 2 }, { A: 1, B: 1 }));

// 3c. A CRDT counter: each node counts its own likes, and merging takes the maximum of each entry
const merge = (a: Vector, b: Vector): Vector =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, Math.max(a[k] ?? 0, b[k] ?? 0)]));
const total = (v: Vector) => Object.values(v).reduce((x, y) => x + y, 0);
const left = { A: 10, B: 4 }, right = { A: 7, B: 9 }; // each side kept counting alone
assert.equal(total(merge(left, right)), 19);
assert.deepEqual(merge(left, right), merge(right, left)); // order does not matter
assert.deepEqual(merge(merge(left, right), right), merge(left, right)); // repeating does not matter
console.log("  CRDT counter: both sides agree on", total(merge(left, right)), "likes, with none lost");
