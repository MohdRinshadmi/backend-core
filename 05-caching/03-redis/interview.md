# Redis — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is Redis?
2. Name five data types with a use for each.
3. How do keys expire?

## Intermediate

4. RDB or AOF?
5. How do you avoid race conditions?
6. What is pipelining?

## Advanced

7. Is a Redis lock safe?
8. How does Redis Cluster divide keys?
9. How do you handle a hot key?

---

## Answer sketches

<details><summary>Show</summary>

**1.** An in-memory data-structure server, used for caching, counters, queues and more.

**2.** String for caches, hash for objects, set for membership, sorted set for rankings, stream for event logs.

**3.** With a TTL. Redis removes them when they are accessed, and by regular sampling in the background.

**4.** RDB writes snapshots: compact, but loses minutes. AOF logs every write: usually loses a second at most. Both can be combined.

**5.** With single atomic commands or Lua scripts, rather than reading, calculating and writing in the client.

**6.** Sending many commands without waiting for each answer. It saves round trips, and does not make them atomic.

**7.** It prevents most double work. It is not strictly safe: pauses, expiry and asynchronous failover can give two holders. Protect critical data with fencing or constraints.

**8.** `CRC16(key) mod 16384` gives a slot, and each node owns a range of slots. Hash tags keep related keys together.

**9.** Cache it in process for a second or use Redis client-side caching, read from replicas, or store several copies under different names.

</details>
