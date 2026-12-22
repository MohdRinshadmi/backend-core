/**
 * Kafka's ideas in memory: partitions, keys, groups, offsets, replay and compaction.
 * Run: npx tsx 06-backend-architecture/06-kafka/code/log.ts
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

type Message = { key: string; value: string | null; offset: number };
const hash = (s: string) => createHash("md5").update(s).digest().readUInt32BE(0);

class Topic {
  partitions: Message[][];
  constructor(n: number) { this.partitions = Array.from({ length: n }, () => []); }
  partitionOf(key: string) { return hash(key) % this.partitions.length; }
  produce(key: string, value: string | null) {
    const p = this.partitions[this.partitionOf(key)];
    p.push({ key, value, offset: p.length }); // only ever appended
  }
}

class Group {
  committed: number[]; // one number per partition: that is all the bookkeeping there is
  members: string[] = [];
  constructor(private topic: Topic) { this.committed = topic.partitions.map(() => 0); }
  join(member: string) { this.members.push(member); }
  leave(member: string) { this.members = this.members.filter((m) => m !== member); }
  /** Each partition belongs to exactly one member. */
  assigned(member: string) {
    const i = this.members.indexOf(member);
    return i < 0 ? [] : this.topic.partitions.map((_, p) => p).filter((p) => p % this.members.length === i);
  }
  poll(member: string, max = 100) {
    return this.assigned(member).map((p) => ({ partition: p, messages: this.topic.partitions[p].slice(this.committed[p], this.committed[p] + max) }));
  }
  commit(partition: number, next: number) { this.committed[partition] = next; }
  get lag() { return this.topic.partitions.reduce((n, p, i) => n + p.length - this.committed[i], 0); }
}
/** Processes everything, and commits afterwards. */
function drain(group: Group, member: string, handle: (m: Message) => void) {
  for (const { partition, messages } of group.poll(member)) {
    messages.forEach(handle);
    if (messages.length) group.commit(partition, messages.at(-1)!.offset + 1);
  }
}

const STEPS = ["placed", "paid", "shipped"];
const orders = new Topic(3);
for (const step of STEPS) for (let i = 1; i <= 8; i++) orders.produce(`order-${i}`, step);
console.log("messages per partition:", orders.partitions.map((p) => p.length).join(", "));

// 1. A group shares the partitions, and the order per key survives
const billing = new Group(orders);
["b1", "b2"].forEach((m) => billing.join(m));
const history: Record<string, string[]> = {};
for (const m of billing.members) drain(billing, m, ({ key, value }) => { (history[key] ??= []).push(value!); });
for (const steps of Object.values(history)) assert.deepEqual(steps, STEPS);
assert.equal(Object.keys(history).length, 8);
assert.equal(billing.lag, 0);
console.log("billing read everything, each order in the right sequence");

// 2. Another group is independent: nothing was deleted
const search = new Group(orders);
search.join("s1");
assert.equal(search.lag, 24);
let seen = 0;
drain(search, "s1", () => seen++);
assert.equal(seen, 24);
console.log(`search read the same ${seen} messages later`);

// 3. More consumers than partitions: the rest have nothing to do
["b3", "b4"].forEach((m) => billing.join(m));
console.log("assignment with four consumers:", billing.members.map((m) => `${m}=[${billing.assigned(m)}]`).join(" "));
assert.deepEqual(billing.assigned("b4"), []);

// 4. A crash between processing and commit: the messages come again
const emails = new Group(orders);
["e1", "e2"].forEach((m) => emails.join(m));
const sent: string[] = [];
const [{ partition, messages }] = emails.poll("e1", 4);
for (const m of messages) sent.push(`${partition}:${m.offset}`); // the mails are out…
emails.leave("e1"); // …and e1 dies without committing. e2 takes over all partitions.
drain(emails, "e2", (m) => sent.push(`${orders.partitionOf(m.key)}:${m.offset}`));
const twice = sent.length - new Set(sent).size;
console.log(`after the crash, ${twice} messages were processed twice, and none was lost`);
assert.equal(twice, messages.length);
assert.equal(new Set(sent).size, 24);

// 5. Replay: a bug was fixed, so calculate everything again from the start
billing.committed = billing.committed.map(() => 0);
assert.equal(billing.lag, 24);

// 6. More partitions: the same key may now land elsewhere
const bigger = new Topic(4);
const keys = Array.from({ length: 1000 }, (_, i) => `order-${i}`);
const moved = keys.filter((k) => orders.partitionOf(k) !== bigger.partitionOf(k)).length;
console.log(`from 3 to 4 partitions: ${Math.round(moved / 10)}% of keys change their partition, so their order is no longer certain`);
assert.ok(moved > 650);

// 7. Compaction: the newest value per key stays; null deletes
function compact(log: Message[]): Message[] {
  const newest = new Map(log.map((m) => [m.key, m.offset]));
  return log.filter((m) => newest.get(m.key) === m.offset && m.value !== null); // offsets keep their numbers
}
const addresses = new Topic(1);
for (const [k, v] of [["ada", "Paris"], ["bob", "Oslo"], ["ada", "Rome"], ["cy", "Bonn"], ["bob", null]] as const) addresses.produce(k, v);
const state = compact(addresses.partitions[0]);
console.log("compacted:", state.map((m) => `${m.offset}:${m.key}=${m.value}`).join(" "));
assert.deepEqual(state.map((m) => [m.offset, m.key, m.value]), [[2, "ada", "Rome"], [3, "cy", "Bonn"]]);
