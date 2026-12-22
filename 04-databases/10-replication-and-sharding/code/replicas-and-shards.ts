/**
 * Stale reads, a lossy failover, and the cost of adding a shard. A simulation in memory.
 * Run: npx tsx 04-databases/10-replication-and-sharding/code/replicas-and-shards.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

// ── Replication: a primary writes a log, and replicas apply it later ────
type Entry = { key: string; value: string };
class Node {
  data = new Map<string, string>();
  applied = 0; // position in the log
  constructor(public name: string) {}
  apply(log: Entry[], upTo = log.length) {
    for (; this.applied < upTo; this.applied++) this.data.set(log[this.applied].key, log[this.applied].value);
  }
}
class Cluster {
  log: Entry[] = [];
  primary = new Node("primary");
  replicas = [new Node("replica 1"), new Node("replica 2")];
  constructor(private synchronous = false) {}

  /** Returns the log position of the write. */
  write(key: string, value: string): number {
    this.log.push({ key, value });
    this.primary.apply(this.log);
    if (this.synchronous) this.replicas[0].apply(this.log); // wait for one replica before confirming
    return this.log.length;
  }
  readFromReplica(key: string) { return this.replicas[0].data.get(key); }
  /** Read-your-writes: use a replica only if it has reached the caller's own last write. */
  read(key: string, atLeast = 0): { value?: string; from: string } {
    const node = this.replicas.find((r) => r.applied >= atLeast) ?? this.primary;
    return { value: node.data.get(key), from: node.name };
  }
  /** The primary is gone for good. The most advanced replica takes over with what it has. */
  failover(): Entry[] {
    const best = this.replicas.reduce((a, b) => (b.applied > a.applied ? b : a));
    this.primary = best;
    return this.log.splice(best.applied); // confirmed to clients, and now lost
  }
}

const c = new Cluster();
c.write("name", "Ada");
c.replicas.forEach((r) => r.apply(c.log));
const position = c.write("name", "Ada Lovelace"); // the replicas have not caught up
assert.equal(c.readFromReplica("name"), "Ada"); // "I saved it, and it is gone!"
console.log("any replica:            ", c.readFromReplica("name"));
const own = c.read("name", position);
console.log("with the write position:", own.value, `(from the ${own.from})`);
assert.deepEqual(own, { value: "Ada Lovelace", from: "primary" });
c.replicas[1].apply(c.log); // replica 2 catches up
assert.deepEqual(c.read("name", position), { value: "Ada Lovelace", from: "replica 2" });

for (const synchronous of [false, true]) {
  const f = new Cluster(synchronous);
  for (let i = 1; i <= 100; i++) {
    f.write(`order ${i}`, "paid");
    if (i === 97) f.replicas.forEach((r) => r.apply(f.log)); // asynchronous shipping is a little behind
  }
  const lost = f.failover();
  console.log(`failover, ${synchronous ? "synchronous: " : "asynchronous:"} ${lost.length} confirmed orders lost`);
  assert.equal(lost.length, synchronous ? 0 : 3);
}

// ── Sharding: what moves when a fifth server is added? ──────────────────
const hash = (key: string) => createHash("sha256").update(key).digest().readUInt32BE(0); // stable on every machine
const keys = Array.from({ length: 100_000 }, (_, i) => `customer-${i}`);
const moved = (before: (k: string) => number, after: (k: string) => number) => keys.filter((k) => before(k) !== after(k)).length / keys.length;

const modulo = moved((k) => hash(k) % 4, (k) => hash(k) % 5);

// 1,024 logical shards, and a table saying which server holds each. Only the table changes.
const LOGICAL = 1024;
const table = Array.from({ length: LOGICAL }, (_, s) => s % 4);
const newTable = [...table];
const target = Math.floor(LOGICAL / 5);
for (let s = 0, taken = 0; taken < target; s = (s + 5) % LOGICAL) // a step of 5 takes evenly from all four servers
  if (newTable[s] !== 4) { newTable[s] = 4; taken++; }
const logical = moved((k) => table[hash(k) % LOGICAL], (k) => newTable[hash(k) % LOGICAL]);

console.log(`\nfrom 4 to 5 servers: hash % N moves ${(modulo * 100).toFixed(0)}% of keys, logical shards move ${(logical * 100).toFixed(0)}%`);
assert.ok(modulo > 0.78 && modulo < 0.82);
assert.ok(logical > 0.18 && logical < 0.22);

const load = [0, 0, 0, 0, 0];
for (const k of keys) load[newTable[hash(k) % LOGICAL]]++;
console.log("keys per server after the move:", load.join(", "));
assert.ok(Math.max(...load) / Math.min(...load) < 1.15);
