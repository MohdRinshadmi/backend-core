# Topic 06 — Isolation Levels and Locking

> Isolation decides which concurrency bugs the database prevents for you. The default does not prevent them all.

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

Several people edit **one shopping list on the fridge**.

- **Lost update**: you both read "milk: 1", both write "milk: 2", though four people are coming.
- **Pessimistic lock**: you take the pen. Nobody else can write until you return it.
- **Optimistic lock**: everyone copies the list and edits at home. When you return, you check whether the original has changed. If so, you start again.
- **Write skew**: the rule is "one of us stays with the children". You each see the other at home, and you both leave.
- **Deadlock**: you hold the pen and want the paper. I hold the paper and want the pen.

## The anomalies

| Anomaly | What happens |
|---|---|
| Dirty read | You see data that was never committed |
| Non-repeatable read | The same row read twice gives two answers |
| Phantom | The same condition matches new rows |
| Lost update | Two read-modify-write cycles; one disappears |
| **Write skew** | Two transactions each check a rule, change different rows, and break the rule together |

## The levels in PostgreSQL

| Level | Non-repeatable read | Phantom | Lost update | Write skew |
|---|---|---|---|---|
| Read Committed (default) | possible | possible | possible* | possible |
| Repeatable Read (snapshot) | no | no | error, retry | possible |
| Serializable | no | no | error, retry | error, retry |

\* For read-then-write in application code. A single `UPDATE x = x + 1` is safe.

Postgres never allows dirty reads. MySQL's default is Repeatable Read and behaves differently in detail, so check the manual of the database you use.

## MVCC

Updates create a **new version** of the row and keep the old one. Each transaction sees the versions valid for its snapshot. Therefore **readers do not block writers, and writers do not block readers**. Only writers of the same row wait. The price is cleaning up dead versions: vacuum.

## Write skew, the subtle one

The rule: at least one doctor must be on call.

```
Alice's tx: count on call = 2, fine → set Alice off
Bob's tx:   count on call = 2, fine → set Bob off
Both commit. Nobody is on call.
```

They changed different rows, so there was no conflict to detect. Fixes: `SERIALIZABLE`, lock the rows you *read* with `FOR UPDATE`, or lock one parent row.

## Four ways to fix a lost update

```sql
-- 1. Atomic update: best when it fits
UPDATE products SET stock = stock - 1 WHERE id = 7 AND stock >= 1;

-- 2. Pessimistic: lock, then think
BEGIN; SELECT stock FROM products WHERE id = 7 FOR UPDATE; … UPDATE …; COMMIT;

-- 3. Optimistic: check a version when writing
UPDATE products SET stock = 4, version = 8 WHERE id = 7 AND version = 7;   -- 0 rows → retry

-- 4. SERIALIZABLE, and retry on error 40001
```

## Deadlocks

Transaction 1 locks A then wants B. Transaction 2 locks B then wants A. The database kills one. **Always take locks in the same order**, for example by ascending ID, and retry when chosen as the victim.

`FOR UPDATE SKIP LOCKED` takes the next free row and ignores locked ones. It turns a table into a job queue (Module 09).

## In production

- Set `lock_timeout`, so that requests fail clearly instead of queueing without limit.
- Count deadlocks and serialization failures. A few are normal. A rising number means that transactions overlap too long.
- Test critical operations with two real connections. A single-threaded test can never find a race.
- Log blocked queries together with the query that blocks them (`log_lock_waits = on`).

## Common mistakes

- Believing that `BEGIN … COMMIT` alone prevents races. In Read Committed it does not.
- `SELECT … FOR UPDATE` outside a transaction: the lock is released at once.
- Retrying only the failed statement instead of the whole transaction.
- Holding a lock while calling another service.

## Advantages and disadvantages

**Advantages**

- Many users can work at the same time, with correct results.
- The database offers tools for each case, from a single statement to full serializability.

**Disadvantages**

- The default level leaves some bugs to you.
- Such bugs rarely appear in tests, only under load.
- Stronger guarantees mean waiting or retrying.

## When to use it, and when not

**Use it when**

- Whenever a decision depends on data that someone else may change: stock, seats, balances, limits.

**Avoid it when**

- Do not lock for pure reads of independent data.
- Do not lock while a person is thinking in front of a form. Use a version number.

## Interview questions

**How do you stop two people booking the same seat?** A unique constraint on `(showing, seat)`. It is correct whatever the isolation level.

**Why not always use Serializable?** It is a good choice for complex invariants. It costs some throughput, and every transaction must be ready to retry.

## Exercises

1. Run the code and follow each interleaving.
2. Transfers between accounts sometimes deadlock. Fix it.

<details><summary>Answers</summary>

1. See the comments.
2. Lock both rows first in ID order: `SELECT … WHERE id IN (1, 2) ORDER BY id FOR UPDATE`.
</details>

## Summary

Read Committed, the usual default, allows lost updates and write skew in read-then-write code. Prefer constraints and atomic updates. Otherwise lock rows with `FOR UPDATE`, check a version, or use Serializable and retry. Take locks in a fixed order to avoid deadlocks.

## Quiz

1. What is a lost update?
2. Which anomaly does Repeatable Read in Postgres still allow?
3. In MVCC, do readers block writers?
4. How do you avoid deadlocks?
5. What does `SKIP LOCKED` enable?

<details><summary>Quiz answers</summary>

1. Two read-then-write cycles where one overwrites the other.
2. Write skew.
3. No.
4. Take locks in the same order everywhere, and retry.
5. A table used as a job queue by many workers.

</details>

## Runnable code

- [code/concurrency.ts](code/concurrency.ts): Lost update and write skew reproduced with two connections, then fixed in three ways

---

← [Transactions and ACID](../05-transactions-and-acid/) · [CAP and Consistency Models](../07-cap-and-consistency/) →
