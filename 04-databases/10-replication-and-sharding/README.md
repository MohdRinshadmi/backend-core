# Topic 10 — Replication and Sharding

> Replication copies the same data to several machines. Sharding splits different data across machines. They solve different problems.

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

**Replication** is photocopying one cookbook for every cook. Many can read at once, and if one copy burns, others remain. But each correction must be made in every copy, and some cooks will read the old page for a moment (**lag**).

**Sharding** is dividing an encyclopaedia into volumes: A–F here, G–M there. Each shelf now holds and updates less. But "how many articles mention Paris?" means asking every shelf. And if everyone wants volume S, one shelf is crowded while the others are empty (a **hot shard**).

## Replication

```
writes ─► primary ──log──► replica 1 ◄─ reads
                  └─log──► replica 2 ◄─ reads
```

It provides failover and read capacity. It does **not** provide write capacity: every replica applies every write.

| | Asynchronous | Synchronous |
|---|---|---|
| Commit waits for | Only the primary | At least one replica |
| Failover may lose | The last moments | Nothing acknowledged |
| Cost | Fast | Adds a round trip; stalls if the replica dies |

**Replication lag** causes this bug: the user saves, the page reloads from a replica, and the change is missing. Fixes:

- Read from the primary for a few seconds after a write by that user.
- Remember the log position of the write, and wait until the replica reaches it.
- Always read your own data from the primary.

**Failover** is the risky part. If the old primary is alive but isolated, both may accept writes: **split brain**. Use proven tools (Patroni, or a managed service) with quorum and fencing, and rehearse it.

A replica is **not a backup**. `DROP TABLE` replicates in milliseconds.

## Partitioning

Splitting one table into pieces **on the same server**, usually by month. Queries skip irrelevant pieces, and old data is removed by dropping a partition, which is instant, instead of deleting millions of rows.

## Sharding

Splitting across servers. Do it last. First try: better indexes, a bigger machine, read replicas, caching, partitioning, archiving, and moving one heavy table to its own database.

| Strategy | Good | Bad |
|---|---|---|
| Range (A–F, G–M) | Range scans | Hot spots |
| Hash | Even spread | Range queries hit every shard |
| Directory | Flexible, can move tenants | An extra lookup to keep available |

**Choose a key that keeps related data together**, such as `tenant_id` in B2B. Then most queries touch one shard.

What you lose: cross-shard joins, cross-shard transactions, global unique constraints, and auto-increment IDs.

**Resharding:** `hash(key) % N` moves almost everything when N changes. Use many *logical* shards (say 1,024) mapped onto a few servers, and move logical shards. Or use consistent hashing (Module 07).

One huge customer can still overload a shard. Give them their own.

## In production

- Alert on lag, and take replicas that are too far behind out of rotation automatically.
- Practise failover on an ordinary morning, not for the first time during an incident.
- Make sure the remaining servers can carry the load when one is gone.
- Watch each shard separately. An average hides the one that is on fire.

## Common mistakes

- Sending all `SELECT`s to replicas, including those that decide about a write.
- Treating a replica as a backup.
- Choosing a shard key that changes, or one with few different values, such as country.
- Sharding before trying an index, a bigger machine or an archive.
- Too few logical shards, so that they must be split later.

## Advantages and disadvantages

**Advantages**

- **Replication**: survives a server failure and adds read capacity.
- **Sharding**: adds write capacity and storage beyond one machine.

**Disadvantages**

- **Replication**: stale reads, and delicate failover.
- **Sharding**: no simple joins, transactions or unique rules across shards, and much more operational work.

## When to use it, and when not

**Use it when**

- **Replication**: every production database, at least for failover.
- **Sharding**: when writes or data exceed one large machine, after everything simpler.

**Avoid it when**

- Replicas as a cure for bad queries, or as backups.
- Sharding because you might grow one day.

## Interview questions

**Reads are slow. Do you add replicas?** Only if the primary is short of capacity. A bad query is bad on replicas too.

**How do you generate IDs across shards?** UUIDv7, or Snowflake-style IDs: timestamp + machine + sequence.

## Exercises

1. Choose a shard key for a chat app, a SaaS CRM and a ride-hailing app.
2. Measure how many keys move from 4 to 5 shards with `hash % N`.

<details><summary>Answers</summary>

1. Conversation ID; tenant ID; city or region for matching, rider ID for history.
2. About 80%. Consistent hashing moves about 20%. See Module 07, Topic 07.
</details>

## Summary

Replicas copy the whole database: good for failover and reads, useless for write capacity, and slightly behind. Plan for read-your-writes and for safe failover. Sharding splits data by key for write capacity, at the price of joins and transactions. Choose the key so that related data stays together, and use many logical shards.

## Quiz

1. Does a replica increase write capacity?
2. What is replication lag?
3. What is split brain?
4. How much data moves from 4 to 5 shards with `hash % N`?
5. What makes a good shard key?

<details><summary>Quiz answers</summary>

1. No. It applies every write as well.
2. The time by which a replica is behind the primary.
3. Two servers both believe they are the primary and accept writes.
4. About 80%.
5. Related data stays together, and load spreads evenly.

</details>

## Runnable code

- [code/replicas-and-shards.ts](code/replicas-and-shards.ts): Replication lag and its cure, writes lost in a failover, and how much data moves when a shard is added

---

← [Schema Migrations](../09-migrations/) · [Backups and Daily Operations](../11-backups-and-operations/) →
