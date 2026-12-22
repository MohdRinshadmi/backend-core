# Topic 05 — Transactions and ACID

> A transaction turns several statements into one all-or-nothing change.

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

Buying a house through a **notary**.

The buyer's money and the seller's keys both lie on the notary's desk. Either everything is exchanged, or everyone takes their own things home (**atomicity**). The notary refuses a contract that breaks the law (**consistency**). Another buyer cannot walk in halfway through (**isolation**). And once it is signed and in the register, it counts, even if the office burns down tonight (**durability**).

Now imagine the notary phoning your cousin in the middle and waiting an hour on the line. Everyone else has to wait. That is an HTTP call inside a transaction.

## ACID

| | Promise | How |
|---|---|---|
| **A**tomicity | All or none | The log allows rollback |
| **C**onsistency | Constraints hold at commit | Checks, foreign keys, unique |
| **I**solation | Concurrent transactions do not see each other's half-done work | MVCC and locks (Topic 06) |
| **D**urability | Committed means it survives a crash | The log is flushed before COMMIT returns |

The classic example is a transfer: debit one account, credit the other. A crash in between must not destroy money.

## Write-ahead logging

```
1. Describe the change in the log (sequential write, fast)
2. fsync the log                       ← COMMIT waits for this
3. Update the real pages later, in the background
Crash → replay the log from the last checkpoint
```

The same log feeds replication (Topic 10) and point-in-time recovery. `synchronous_commit = off` in Postgres skips the wait: much faster, and a crash may lose the last fraction of a second of commits, though it will not corrupt data.

## Using transactions well

```ts
async function withTransaction<T>(pool: Pool, fn: (tx: PoolClient) => Promise<T>): Promise<T> {
  const tx = await pool.connect();           // one connection for the whole transaction
  try {
    await tx.query("BEGIN");
    const result = await fn(tx);
    await tx.query("COMMIT");
    return result;
  } catch (e) {
    await tx.query("ROLLBACK");
    throw e;
  } finally {
    tx.release();
  }
}
```

**Never call an external service inside a transaction.** It holds a connection and locks while you wait on somebody else's network, and it cannot be rolled back. Commit an intention, do the call, then record the outcome.

Keep transactions **short**. In Postgres, one left open also stops vacuum from removing dead rows anywhere in the database, so tables swell. Set `idle_in_transaction_session_timeout`.

## In production

- Alert on any transaction older than a few minutes, and set `idle_in_transaction_session_timeout`.
- Retry whole transactions on serialization failures and deadlocks, with a limit.
- Move side effects such as email, webhooks and queue messages to an outbox.
- Split mass changes into batches, each in its own transaction, and safe to repeat.

## Common mistakes

- `pool.query("BEGIN")` followed by `pool.query("UPDATE…")`. Each call may use a **different** connection, so there is no transaction.
- Catching an error inside and carrying on. In Postgres the transaction is already aborted. Use `SAVEPOINT` if you must.
- Sending email before commit. If it rolls back, the email is still sent.

## Advantages and disadvantages

**Advantages**

- Several changes succeed or fail as one.
- A crash at any moment leaves the data correct.
- Error handling is simple: roll back.

**Disadvantages**

- Locks and connections are held until the end.
- Works inside one database only.
- Long transactions hurt everybody else.

## When to use it, and when not

**Use it when**

- Two or more writes that belong together.
- A check and the write that depends on it, with the right locking (Topic 06).

**Avoid it when**

- Around calls to other services.
- Around work that takes minutes: split it into small steps that can be repeated.

## Interview questions

**The "C" in ACID versus the "C" in CAP?** ACID: your constraints hold. CAP: every read sees the latest write. Unrelated ideas sharing a word.

**How do you update a database and publish an event atomically?** You cannot do both directly. Write the event to an outbox table in the same transaction (Module 06).

## Exercises

1. Write a transfer that cannot overdraw, without reading the balance first.
2. The process dies after `COMMIT` is sent but before the reply arrives. What does the client know?

<details><summary>Answers</summary>

1. `UPDATE accounts SET balance = balance - 50 WHERE id = 1 AND balance >= 50`, then check that one row changed.
2. Nothing. It may or may not have committed. This is why retries need idempotency keys.
</details>

## Summary

A transaction makes several statements all-or-nothing. The database writes to a log first, so a committed change survives a crash and an unfinished one disappears. Use one connection for the whole transaction, keep it short, and never wait for another system inside it.

## Quiz

1. What does each letter in ACID stand for?
2. What must reach the disk before COMMIT returns?
3. Why can you not use `pool.query("BEGIN")`?
4. Why no HTTP calls inside a transaction?
5. What is a savepoint?

<details><summary>Quiz answers</summary>

1. Atomicity, consistency, isolation, durability.
2. The write-ahead log.
3. Each call may use a different connection.
4. Locks and a connection are held, and the call cannot be rolled back.
5. A point inside a transaction that you can roll back to.

</details>

## Runnable code

- [code/transfer.ts](code/transfer.ts): A money transfer that survives a killed process, refuses an overdraft and can be retried safely

---

← [Query Plans and Optimization](../04-query-plans/) · [Isolation Levels and Locking](../06-isolation-and-locking/) →
