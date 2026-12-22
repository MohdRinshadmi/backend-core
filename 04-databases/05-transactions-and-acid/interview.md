# Transactions and ACID — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a transaction?
2. Explain ACID.
3. What does ROLLBACK do?

## Intermediate

4. How does the database survive a crash?
5. Why keep transactions short?
6. How do you use transactions with a connection pool?

## Advanced

7. How do you make a change in two systems consistently?
8. The connection breaks during COMMIT. What do you do?
9. What does `synchronous_commit = off` risk?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A group of statements that takes effect completely or not at all.

**2.** All or nothing; rules hold; concurrent work is separated; committed data survives a crash.

**3.** It undoes everything since BEGIN.

**4.** It flushes a log before confirming. On restart it replays the log.

**5.** They hold locks and a connection, and in Postgres they stop old row versions from being cleaned up.

**6.** Take one connection, run everything on it, then release it in `finally`.

**7.** An outbox with idempotent consumers, or a saga with compensating steps. Two-phase commit exists, but blocks when the coordinator fails.

**8.** The result is unknown. Look it up by a unique request ID, or retry an idempotent operation.

**9.** Losing the latest commits in a crash, without corrupting data. Acceptable for metrics, not for payments.

</details>
