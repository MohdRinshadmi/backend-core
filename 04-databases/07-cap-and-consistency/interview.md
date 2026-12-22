# CAP and Consistency Models — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. State the CAP theorem.
2. What is eventual consistency?
3. What is a quorum?

## Intermediate

4. Why is "pick two of three" misleading?
5. What does R + W > N give you?
6. How do you provide read-your-writes with replicas?

## Advanced

7. Why does R + W > N not guarantee linearizability?
8. Explain Raft in a minute.
9. Linearizable or serializable?

---

## Answer sketches

<details><summary>Show</summary>

**1.** During a network partition, a distributed store cannot be both fully consistent and fully available.

**2.** If writes stop, all copies become equal after some time.

**3.** The minimum number of replicas that must answer for an operation to count.

**4.** Partitions cannot be ruled out. The choice arises only during one, and may differ per operation.

**5.** Each read set overlaps the latest successful write set in at least one replica.

**6.** Read from the primary after a write, or wait until the replica has reached the position of that write.

**7.** Concurrent and partly failed writes can make one reader see the new value and a later reader the old one. Read repair and consensus are needed.

**8.** A leader is elected by majority for a term. It appends entries to a log and replicates them. An entry is committed once a majority has stored it. If the leader fails, only a candidate with an up-to-date log can win.

**9.** Linearizable concerns single objects in real time. Serializable concerns transactions over many objects, in some order. Both together are called strict serializable.

</details>
