# Backups and Daily Operations — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Without: 15 hours. With: usually the last seconds to minutes.

**2.** Orders written after the mistake would be lost. Only the missing rows are copied back.

**3.** Keep a replica for hardware failures, restore from snapshots rather than dumps, use faster storage, split off old data, or agree on another RTO.

## B. Build

**4.** Dump, restore into an empty database, compare row counts and the newest timestamps, record the duration, and raise an alert on any failure.

**5.** `BEGIN`, run it, read the number of rows, then `COMMIT` or `ROLLBACK`. Better: scripts with review, and a read-only role by default.

**6.**

```sql
CREATE ROLE app LOGIN;
GRANT USAGE ON SCHEMA public TO app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app;
ALTER DEFAULT PRIVILEGES FOR ROLE migrator IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app;
```
Tables belong to `migrator`. Sequences need `USAGE` as well, if you use `serial` columns.

**7.** The restored copy contains the `DELETE` too, so there is nothing to rescue. The exact time matters.

## C. Reason

**8.** Only those in another account, or under a retention lock that even administrators cannot shorten.

**9.** Let backups expire after a stated period, and keep a list of deletions to apply again after any restore. Check the legal details with someone qualified.

**10.** The space is reusable inside the table's file, but not returned. Dropping a partition or rebuilding the table returns it. A rebuild needs free space first.
