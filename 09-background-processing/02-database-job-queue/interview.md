# A Job Queue in Your Database — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does `FOR UPDATE SKIP LOCKED` do?
2. What is a lease?
3. Why is a partial index useful for a jobs table?

## Intermediate

4. How do you prevent two workers from taking the same job?
5. What advantage has a queue in the database over Redis?
6. How do you notice that a worker has died?

## Advanced

7. What is fencing, and what does it not protect against?
8. Where are the limits of a queue in Postgres?
9. How would you design unique jobs?

---

## Answer sketches

<details><summary>Show</summary>

**1.** It locks the rows found, and skips those already locked by others, without waiting.

**2.** A claim that ends by itself. The owner has to extend it regularly.

**3.** It contains only open jobs. So it stays small and fast, however many finished ones there are.

**4.** Find and mark in a single statement, with `SKIP LOCKED` so that others take the next one.

**5.** The job is part of the transaction with the data. No dual write, no outbox, and one system fewer.

**6.** Its lease expires because no heartbeat comes. A rescuer sets the job back to ready, or to dead after too many attempts.

**7.** A token that grows with each claim, checked on every write. It protects your own storage, but not effects in foreign systems. Those need idempotency keys.

**8.** Many writes, dead rows, autovacuum, and the load on the main database. With batches and partitions, several thousand jobs per second are realistic.

**9.** A partial unique index on a key, over ready and running or only over ready, depending on whether a new request during the run has to count. Insert with `ON CONFLICT DO NOTHING`.

</details>
