# Replication and Sharding — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Replication or sharding?
2. Why have replicas?
3. What is partitioning?

## Intermediate

4. Synchronous or asynchronous replication?
5. How do you deal with replication lag?
6. How do you choose a shard key?

## Advanced

7. How do you prevent split brain?
8. How do you reshard without downtime?
9. How do you handle a transaction over two shards?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Replication copies all data to several servers. Sharding divides it among them.

**2.** For failover and to spread reads.

**3.** Dividing one table into parts on the same server.

**4.** Synchronous loses no confirmed writes but is slower and depends on the replica. Asynchronous is fast and may lose the last moments.

**5.** Read from the primary after writes, or wait for the replica to reach the write's position.

**6.** Queries should need only one shard, and load should be even. It must hardly ever change.

**7.** Elect by majority, fence the old primary, and use leases or terms so that outdated leaders are refused.

**8.** Use logical shards. Copy one, follow its changes, switch the mapping after a short pause, then clean up.

**9.** Avoid it through the key. Otherwise a saga with compensation, or two-phase commit, knowing that it can block.

</details>
