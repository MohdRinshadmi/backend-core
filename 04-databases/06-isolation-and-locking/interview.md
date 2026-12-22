# Isolation Levels and Locking — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is an isolation level?
2. What is a deadlock?
3. What is optimistic locking?

## Intermediate

4. Optimistic or pessimistic?
5. What is MVCC?
6. How do you prevent overselling?

## Advanced

7. Explain write skew with an example.
8. How does Serializable Snapshot Isolation work?
9. How do you design a retry for serialization failures?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A setting that decides how much concurrent transactions can affect one another.

**2.** Two transactions each waiting for a lock the other holds. The database aborts one.

**3.** Checking on write that the version has not changed since reading.

**4.** Optimistic when conflicts are rare or people are slow. Pessimistic when many fight over the same rows.

**5.** Keeping several versions of a row, so that readers see a consistent snapshot without blocking writers.

**6.** An atomic update with a condition, or a row lock, plus a check constraint as a last barrier.

**7.** Two doctors each see two on call and both sign off. They change different rows, so there is no conflict. Use Serializable, or lock what you read.

**8.** It runs on snapshots, tracks which reads would be affected by concurrent writes, and aborts a transaction when a dangerous pattern appears.

**9.** Repeat the whole transaction from the start, with backoff, jitter and a limit, and with no side effects outside the database.

</details>
