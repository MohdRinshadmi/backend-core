# BullMQ — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is BullMQ, and where does it store its jobs?
2. Which states can a job have?
3. What is the default number of attempts?

## Intermediate

4. What is a stalled job?
5. What do you configure in Redis for BullMQ?
6. How do you prevent the same job from being added twice?

## Advanced

7. How do you run CPU-heavy jobs?
8. What consistency problem arises between a SQL database and BullMQ?
9. A queue is growing, but all workers look busy. How do you proceed?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A Node library for job queues. Everything is stored in Redis, and changes are made by atomic Lua scripts.

**2.** Waiting, delayed, prioritised, active, completed, failed, and waiting-children for flows.

**3.** One. Retries and their pauses have to be switched on.

**4.** An active job whose lock ran out, through a crash or a blocked event loop. It goes back to waiting, and fails if that happens too often.

**5.** `noeviction`, persistence with AOF, and an instance separate from the cache.

**6.** With `jobId` or `deduplication`. Both only last for a time, so the handler must be idempotent as well.

**7.** In a sandboxed processor, as a process or thread of its own, with a concurrency close to the number of cores.

**8.** Two writes without a shared transaction. After a crash in between, the job is missing. An outbox solves it.

**9.** Look at the duration per job first, and what it waits for: database pool, partner, CPU. Then raise concurrency or the number of processes accordingly, and check the arrival rate.

</details>
