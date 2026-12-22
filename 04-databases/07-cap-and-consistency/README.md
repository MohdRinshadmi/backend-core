# Topic 07 — CAP and Consistency Models

> Once data lives on more than one machine, you must decide what happens when those machines cannot talk to each other.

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

Two branches of a bank share one account book **by telephone**. One day the line is cut (a **partition**). A customer walks into each branch and wants to withdraw the last £100.

- **CP**: "Sorry, we cannot reach the other branch. Please come back later." Nobody gets wrong money, but a customer leaves annoyed.
- **AP**: both branches pay out. Everyone is happy, until the line returns and the books disagree. Then somebody must sort it out.

There is no third option *while the line is cut*. And on ordinary days there is a quieter choice: ring the other branch before every payment (slow and safe), or tell them later (fast, and slightly out of date).

## CAP

During a network **partition**, a distributed store must choose:

- **CP**: refuse some requests, so nobody sees wrong data. (etcd, ZooKeeper, most leader-based databases)
- **AP**: keep answering, and accept that answers may disagree for a while. (Cassandra and DynamoDB in their default modes)

"Pick two of three" is misleading. Partitions happen whether you like it or not, so the real choice is C or A **while one is happening**.

**PACELC** completes the picture: if **P**artitioned, choose **A** or **C**; **E**lse choose **L**atency or **C**onsistency. The second half matters more, because it applies every day. Waiting for a replica in another region costs tens of milliseconds on every write.

## The spectrum

```
strong ◄────────────────────────────────────────────────► weak
linearizable   sequential   causal   read-your-writes   eventual
slower, less available                       faster, more available
```

| Model | Promise | Good for |
|---|---|---|
| Linearizable | Acts like a single copy | Locks, balances, unique names |
| Causal | Replies never appear before the message | Comments, chat |
| Read-your-writes | You see your own changes | Profile edits |
| Monotonic reads | You never go back in time | Feeds |
| Eventual | Copies converge if writes stop | Like counts, DNS |

## Quorums

With N copies, W acknowledgements per write and R copies read: if **R + W > N**, every read overlaps the latest successful write.

```
N=3, W=2, R=2 → overlap, tolerates one failed node
N=3, W=1, R=1 → fast, may be stale
```

Quorums alone still allow odd cases with concurrent writes and partial failures, so do not equate them with linearizability.

## Resolving conflicts

- **Last write wins**: simple, silently discards data, and depends on clocks agreeing.
- **Version vectors**: detect that two writes were concurrent, then ask the application.
- **CRDTs**: types that merge automatically (counters, sets, text).

## Consensus

Raft and Paxos let a majority agree on an ordered log even when nodes fail. They elect a leader, and a write is committed when a majority has stored it. Five nodes survive two failures. An even number adds cost and no extra tolerance.

**Use etcd, ZooKeeper or Consul. Do not write your own.**

## In production

Decide per feature, not per company. Stock at checkout needs strong consistency. The "127 people are viewing this" label does not.

## Common mistakes

- Choosing "strong everywhere" or "eventual everywhere" for a whole system.
- Reading from a replica to decide about a write.
- Ordering events by the clocks of different machines.
- Running two or four consensus nodes. Use three or five.
- Building a distributed lock on a store without fencing tokens, and trusting it with money.

## Advantages and disadvantages

**Advantages**

- **Strong consistency**: simple to reason about, with no surprises for users or developers.
- **Weak consistency**: fast answers close to the user, and the service stays up when links fail.

**Disadvantages**

- **Strong**: slower writes over distance, and refusals during a partition.
- **Weak**: stale reads, and conflicts that your code must resolve.

## When to use it, and when not

**Use it when**

- **Strong**: money, stock at checkout, unique names, locks.
- **Weak**: likes, views, feeds, presence, recommendations.

**Avoid it when**

- One choice for a whole product. Decide for each feature.
- Building your own consensus.

## Interview questions

**Is a single-node Postgres CA?** The question does not really apply, since nothing is distributed. Add replicas and the choice appears.

**Why is wall-clock time dangerous for ordering?** Clocks drift and jump. Two machines can order the same events differently. Use logical clocks or a single sequencer.

## Exercises

1. Choose a model for: a bank transfer, a follower count, a username registration, a shopping cart.
2. N=5: choose W and R for cheap reads with overlap.

<details><summary>Answers</summary>

1. Linearizable or serializable; eventual; linearizable; read-your-writes with a merge on conflict.
2. W=5, R=1 gives the cheapest reads but any failed node stops writes. W=4, R=2 is more sensible.
</details>

## Summary

When machines cannot reach each other, a system must either refuse some requests or risk different answers. On normal days the choice is between latency and consistency. Quorums with R + W > N make reads overlap writes, conflicts need a rule for merging, and consensus should come from proven software.

## Quiz

1. What must a system choose during a partition?
2. What does PACELC add to CAP?
3. Which condition makes read and write quorums overlap?
4. What does last-write-wins silently do?
5. How many failures do five consensus nodes survive?

<details><summary>Quiz answers</summary>

1. Consistency or availability.
2. Without a partition, you still choose between latency and consistency.
3. R + W > N.
4. It discards one of two concurrent writes.
5. Two.

</details>

## Runnable code

- [code/quorum.ts](code/quorum.ts): Stale reads for different R and W, a partition handled by CP and AP stores, and three ways of merging

---

← [Isolation Levels and Locking](../06-isolation-and-locking/) · [ORMs, N+1 and Connection Pools](../08-orms-and-connection-pools/) →
