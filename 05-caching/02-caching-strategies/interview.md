# Caching Strategies — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Explain cache-aside.
2. What is write-through?
3. What is write-behind?

## Intermediate

4. Why delete instead of update?
5. Why write the database first?
6. What do you do when Redis is down?

## Advanced

7. Which race remains in cache-aside, and how do you close it?
8. How do you keep two cache levels consistent?
9. How would you introduce caching in a system with several services writing one table?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Look in the cache. On a miss, read the database and store the result. On a write, update the database and delete the key.

**2.** Each write goes to the cache and the database together.

**3.** Writes go to the cache and reach the database later, in batches.

**4.** Deleting can be repeated without harm and cannot store values in the wrong order. The next read fetches the truth.

**5.** Otherwise a reader can put the old value back between your delete and your write.

**6.** Short timeout, treat it as a miss, protect the database with a concurrency limit, and raise an alert.

**7.** A slow reader stores an old value after the delete. Use versions, leases, or a delayed second delete, with a TTL as a limit.

**8.** Short TTL in memory, plus a broadcast on change. Broadcasts can be lost, so the TTL is still needed.

**9.** Invalidate from the database log (CDC), because no single service sees every write.

</details>
