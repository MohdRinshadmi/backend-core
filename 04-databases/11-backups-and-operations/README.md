# Topic 11 — Backups and Daily Operations

> Nobody wants backups. Everybody wants restores. An untested backup is a hope.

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

A backup is a **fire extinguisher**. Having one on the wall feels good. But has anybody checked that it works? Does anyone know how to use it? Is it in the same room that is going to burn?

A **replica** is a twin who copies everything you do, at once. Very useful if you fall ill. Useless if you burn your own papers, because your twin burns theirs in the same second.

**Point-in-time recovery** is a security camera: you can rewind to the moment just before it happened.

## Two numbers to agree with the business

- **RPO**: how much data may we lose? (recovery *point*)
- **RTO**: how long may we be down? (recovery *time*)

| Method | RPO | RTO | Notes |
|---|---|---|---|
| Nightly `pg_dump` | Up to 24 h | Hours | Portable, slow for big data |
| Snapshot + log archive (PITR) | Seconds to minutes | Minutes to hours | Restore to any moment, such as just before the `DELETE` |
| Replica | Near zero | Minutes | Covers hardware failure, **not** mistakes |

Use at least PITR plus replicas. Follow **3-2-1**: three copies, on two kinds of storage, one off site. Keep one copy in a separate account that production credentials cannot delete, so ransomware or a stolen key cannot destroy everything.

**Restore automatically every week** into a scratch environment, run a few checks, and record how long it took. That is your true RTO.

## What to watch

| Signal | Why |
|---|---|
| Connections in use ÷ limit | Exhaustion stops everything |
| Slowest queries by total time | Where the effort goes |
| Replication lag | Stale reads, failover loss |
| Longest open transaction | Blocks vacuum, holds locks |
| Cache hit ratio | Below about 99% for hot data may mean too little memory |
| Disk free, and growth rate | Full disk means a full stop |
| Dead rows, last vacuum | Bloat |

## PostgreSQL specifics

- **Vacuum** removes dead row versions. Do not turn autovacuum off. On busy tables make it *more* aggressive.
- **Transaction ID wraparound**: IDs are 32-bit. If vacuum cannot keep up for long enough, the server refuses writes to protect the data. Alert on `age(datfrozenxid)`.

## Handling production safely

```sql
BEGIN;
UPDATE users SET plan = 'free' WHERE id = 42;   -- "UPDATE 1"? Good. "UPDATE 500000"? ROLLBACK.
COMMIT;
```

- Daily access is read-only. Changes go through reviewed scripts.
- `statement_timeout` on every role, longer for batch work.
- The application's user should not own the tables or be able to drop them.
- Anonymise data before copying production to staging.

## In production

- Alert on the **age of the last good backup**, not only on failed jobs. A job that never started reports nothing.
- Keep the runbook where you can reach it when the system is down.
- Encrypt backups, and store the key somewhere other than the server.
- Hold a restore exercise twice a year with someone who has never done it.

## Common mistakes

- Never having tried a restore.
- Storing backups in the same account, region or disk as the database.
- Restoring over the live database and losing everything written since.
- Copying a database file while it is in use, instead of using the backup tool.
- Letting every developer use the owner's account for daily work.

## Advantages and disadvantages

**Advantages**

- Mistakes, bugs, broken disks and attacks become recoverable.
- Regular restores also give you test environments and practice.

**Disadvantages**

- Costs storage, and effort for testing.
- Restoring large databases takes hours.
- Backups hold private data and need the same protection as production.

## When to use it, and when not

**Use it when**

- Any data you would miss. From the first day, before the first customer.

**Avoid it when**

- Data that can be rebuilt, such as caches and search indexes. Rather document how to rebuild them.

## Interview questions

**Someone ran `DELETE` without `WHERE`. What now?** Stop writes if they make it worse. Restore with PITR to just before it *on a separate server*, then copy the missing rows back. Note the exact time.

**Why can a table stay huge after deleting most rows?** Deletion marks the space reusable inside the file but does not return it to the disk. `pg_repack` or `VACUUM FULL` (which locks) does.

## Exercises

1. Write the restore runbook for a database you use. Time it.
2. The business says "zero data loss, zero downtime". How do you answer?

<details><summary>Answers</summary>

1. Include who decides, where credentials are, the commands, and how to verify.
2. Give options with prices: synchronous replicas in several zones, then several regions. Each step costs money and latency. Zero is not on the menu.
</details>

## Summary

Agree how much data may be lost (RPO) and how long recovery may take (RTO). Combine snapshots with an archived log so that you can return to any moment, keep a copy that production credentials cannot delete, and restore regularly to prove it works. Watch connections, lag, long transactions, disk and vacuum.

## Quiz

1. What is RPO?
2. What is RTO?
3. Why is a replica not a backup?
4. What does PITR let you do?
5. How do you know that a backup works?

<details><summary>Quiz answers</summary>

1. The maximum amount of data you may lose, measured in time.
2. The maximum time recovery may take.
3. Mistakes are copied to it at once.
4. Restore the state at any chosen moment.
5. Only by restoring it.

</details>

## Runnable code

- [code/restore.ts](code/restore.ts): Backup, log replay to the moment before a bad DELETE, and rescue of the lost rows without losing newer ones

---

← [Replication and Sharding](../10-replication-and-sharding/) · [Module index](../) →
