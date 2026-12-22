# Topic 09 — Schema Migrations

> A migration is a versioned schema change. The difficulty is not the SQL but applying it while the application is running.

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

Replacing a **railway bridge while trains are running**.

You cannot close the line for a week. So you build the new bridge beside the old one (**expand**), move the trains over track by track (**migrate**), and tear down the old bridge only when no train uses it (**contract**).

Replacing it "in one go" means, for a moment, no bridge. In a rolling deploy there is always a train on each track: old code and new code at the same time.

## Basics

- Numbered files in Git, applied in order, recorded in a table. Each runs once.
- Never edit one that has been applied anywhere. Write a new one.
- Run them as a separate deploy step, not at application startup, where ten instances race each other.

## Why downtime happens: locks

In Postgres most `ALTER TABLE` forms need an `ACCESS EXCLUSIVE` lock, even if only for a millisecond. The trap is the **lock queue**:

```
long report running (reads orders)
   └ ALTER TABLE orders waits for it
        └ every new query on orders waits behind the ALTER   ← outage
```

Always set a limit, then retry:

```sql
SET lock_timeout = '2s';
```

## Safe and unsafe operations (PostgreSQL)

| Operation | Risk | Safe way |
|---|---|---|
| Add nullable column | none | Just do it |
| Add column with a constant default | none since v11 | Just do it |
| Add `NOT NULL` | Scans under lock | Add `CHECK (x IS NOT NULL) NOT VALID`, `VALIDATE`, then `SET NOT NULL` |
| Create index | Blocks writes | `CREATE INDEX CONCURRENTLY`, outside a transaction |
| Add foreign key | Scans under lock | `NOT VALID`, then `VALIDATE CONSTRAINT` |
| Change column type | Often rewrites the table | New column + backfill |
| Rename or drop a column | Breaks running code | Expand and contract |

## Expand and contract

During a rolling deploy, **old and new code run together**. Every schema must work with both.

Renaming `email` to `contact_email`:

```
1. Migration  add contact_email
2. Deploy     write both, read email
3. Backfill   copy old rows in batches
4. Deploy     read contact_email, still write both
5. Deploy     stop writing email
6. Migration  drop email
```

Six steps for a rename. Often the right answer is not to rename.

## Backfilling

```sql
UPDATE users SET contact_email = email
WHERE id > $last AND id <= $last + 5000 AND contact_email IS NULL;
-- commit, pause, watch replication lag, repeat
```

One giant `UPDATE` holds locks for hours, bloats the table and delays replicas. Batches can be paused and resumed.

## Rolling back

"Down" migrations are useful in development. In production, dropping a column you just added also drops the data written to it. Prefer to **roll forward**. Because each step is compatible with the previous code, you can always roll back the *application* safely.

## In production

- Rehearse on a copy with production size, and note how long each statement takes.
- Keep schema changes small and separate from feature code, so each can be released alone.
- Remove `NOT NULL` from the old column before the release that stops writing it. Otherwise the new version's inserts fail.
- Before dropping a column, search other users of the database: reports, data exports, scripts.
- Take a backup, or check that point-in-time recovery works, before anything that destroys data.

## Common mistakes

- Dropping a column in the same release that stops using it.
- Testing on an empty database. Time it against production-sized data.
- Mixing a data backfill and a schema change in one transaction.

## Advantages and disadvantages

**Advantages**

- The schema is versioned with the code and can be rebuilt anywhere.
- With expand and contract, releases need no downtime, and the application can always go back one version.

**Disadvantages**

- A simple rename becomes several releases.
- Large tables need care with locks, time and disk.

## When to use it, and when not

**Use it when**

- Every schema change, from the first day of a project.
- Expand and contract: whenever old and new code overlap, which means any rolling deploy.

**Avoid it when**

- Changing production by hand.
- Automatic schema sync by an ORM in production.

## Interview questions

**How do you add a required column to a table with 500 million rows?** Nullable column, deploy code that fills it, backfill in batches, add a `NOT VALID` check, validate it, set `NOT NULL`.

**What is an online schema change tool?** `gh-ost` and `pt-online-schema-change` (MySQL) build a copy of the table, keep it in step, and swap it in.

## Exercises

1. Plan splitting `name` into `first_name` and `last_name`.
2. `CREATE INDEX CONCURRENTLY` failed halfway. What is left behind?

<details><summary>Answers</summary>

1. The six steps above. Splitting names is also lossy, so ask whether you need it.
2. An `INVALID` index that still costs writes. Drop it and try again.
</details>

## Summary

Put every schema change in a numbered file that runs once. Because old and new code run together during a deploy, change in compatible steps: add, write both, backfill in batches, switch reads, stop old writes, remove. Set a lock timeout so that a waiting migration cannot block everyone.

## Quiz

1. Why should you never edit an applied migration?
2. What are the phases of a safe schema change?
3. Why set `lock_timeout`?
4. Why backfill in batches?
5. Which is safer in production, rolling back or forward?

<details><summary>Quiz answers</summary>

1. Databases that already ran it would differ from new ones.
2. Expand, migrate, contract.
3. A waiting `ALTER` blocks every query behind it.
4. Short locks, less bloat and lag, and it can be paused.
5. Forward. Down migrations can destroy data.

</details>

## Runnable code

- [code/migrate.ts](code/migrate.ts): A migration runner, and a column rename in which old and new versions work side by side at every step

---

← [ORMs, N+1 and Connection Pools](../08-orms-and-connection-pools/) · [Replication and Sharding](../10-replication-and-sharding/) →
