# Topic 06 — Kafka and Event Logs

> Kafka is not a queue but a **log**: messages are written down in order and stay there. Every reader remembers how far it has read.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A queue is a **pile of letters** to be dealt with. Whoever takes one off the pile has it, and the pile shrinks.

Kafka is a **ship's logbook**. Everything is written down in order, and nothing is torn out. The captain reads it, so does the engineer, and so does an inspector a week later. Each has their own **bookmark** (offset). If you are unsure, you turn back three pages and read again.

So that several people can write at the same time, there are several books (**partitions**). Within a book the order is certain. Between two books it is not, so everything about one voyage belongs in the same book (**key**).

## Queue or log

| | Queue | Log |
|---|---|---|
| After reading | Message is deleted | Message stays (days, or for ever) |
| Who keeps track | The broker, per message | The reader, with one number (**offset**) |
| Several kinds of readers | Need copies | Each reads on its own |
| Read again | Not possible | Set the offset back |
| Order | Per queue, lost with several workers | Guaranteed per partition |

## Partitions

A **topic** is divided into partitions, each a log of its own:

```
topic "orders"
 partition 0:  [0][1][2][3][4][5]          offset = position in the partition
 partition 1:  [0][1][2][3]
 partition 2:  [0][1][2][3][4]
 partition = hash(key) % number of partitions
```

- **Order holds only within a partition.** Choose the **key** so that everything that must stay in order has the same one, for example the order ID.
- Partitions are the unit of parallel work. They can lie on different servers.

## Consumer groups

```
group "billing":   consumer 1 ← p0, p1      consumer 2 ← p2
group "search":    consumer 1 ← p0, p1, p2              independent of billing
```

Within a group, each partition belongs to exactly one consumer. With three partitions, a fourth consumer has nothing to do. So the number of partitions is the **upper limit for parallel consumers**. If a consumer joins or leaves, the partitions are shared out anew (**rebalance**).

## Offsets

The consumer **commits** how far it has got.

```
read 10–19 → process → commit 20        crash before the commit → 10–19 again (at least once)
read 10–19 → commit 20 → process        crash in between → 10–19 are lost (at most once)
```

The first is normal, so handlers must be idempotent here as well. Kafka's "exactly once" covers reading from Kafka and writing back to Kafka in one transaction. It does not cover your database or an email.

## Safe writing

- `acks=all`: confirmed only after all in-sync replicas have it.
- `min.insync.replicas=2` with three copies: one server may fail without losing confirmed messages.
- The **idempotent producer** prevents duplicates caused by the producer's own retries. It is the default in current versions.

## Keeping data

- **By time or size**: "seven days".
- **Compaction**: for each key only the newest value stays. The topic then holds the current state, and a new service can build its copy from it. A message with the value `null` (**tombstone**) deletes the key.

## Why it is fast

It appends at the end of files, lets the operating system cache, sends messages in batches, and keeps no record per message and reader.

## In production

- **Consumer lag**, the distance between the end of the log and the committed offset, is the most important number. If it grows, the consumers are too slow.
- Choose the number of partitions generously at the start. Adding some later changes `hash % N`, and with it the order for existing keys.
- **Register schemas** (Avro, Protobuf, JSON Schema) and check compatibility in CI. Messages live longer than the code that wrote them.
- A consumer that takes too long for one batch is thrown out of the group (`max.poll.interval.ms`), and its partitions are read again by another.

## Common mistakes

- No key, although order matters.
- A key with few values, such as the country. One partition gets nearly everything.
- Skipping a faulty message silently, or letting it block its partition for ever. Put it in a separate topic and continue.
- Using Kafka for 100 jobs a day. A table would do.

## Advantages and disadvantages

**Advantages**

- Many independent readers, at any time, even years later.
- Very high throughput, with order per key.
- History can be replayed to repair mistakes or build new services.

**Disadvantages**

- Demanding to operate, with many settings.
- No priorities, no delay, no ack per message.
- Parallelism is limited by the number of partitions.

## When to use it, and when not

**Use it when**

- Streams of events read by several systems: clicks, orders, sensor data, changes in databases.
- You need to read history again.

**Avoid it when**

- Simple background jobs: use a queue.
- A few hundred messages per day.

## Interview questions

**How do you guarantee that events of one order are processed in order?** Same key, therefore the same partition, therefore one consumer at a time.

**What happens when a consumer dies?** The group notices the missing heartbeat, gives its partitions to others, and they continue from the last commit. Messages since then come again.

## Exercises

1. A topic has 6 partitions. How many consumers of a group can work at once?
2. Orders are keyed by customer. One customer makes 40% of them. What is the effect?

<details><summary>Answers</summary>

1. Six. Further ones wait as a reserve.
2. One partition receives at least 40%, and its consumer falls behind. Use the order ID as the key, if order is needed only within an order.
</details>

## Summary

Kafka stores messages in partitioned, ordered logs. Readers keep an offset per partition and can start again at any point. Order holds per partition, so choose the key carefully. A group divides the partitions among its consumers. Commit after processing, expect repeats, and watch the lag.

## Quiz

1. Where is order guaranteed?
2. What is an offset?
3. What limits the number of active consumers in a group?
4. What does compaction keep?
5. What is consumer lag?

<details><summary>Quiz answers</summary>

1. Within one partition.
2. The position of a message in its partition.
3. The number of partitions.
4. The newest value for each key.
5. How far a group is behind the end of the log.

</details>

## Runnable code

- [code/log.ts](code/log.ts): A partitioned log with keys, consumer groups, offsets, replay and compaction

---

← [Message Queues](../05-message-queues/) · [Event-Driven Architecture](../07-event-driven-architecture/) →
