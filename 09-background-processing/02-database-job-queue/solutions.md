# A Job Queue in Your Database — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The job was given to B in the meantime and `attempts` is now 2. A still has a 1, so no row fits.

**2.** It holds a connection and a lock all the time, and keeps `VACUUM` from removing dead rows in the whole database.

**3.** `jobs_unique`. It is a rule, not a speed-up. Without it, two requests at the same time could both find "no such job yet".

## B. Build

**4.** Like `finish`, with the condition on `attempts`: below five `state = 'ready'` and `run_at = now + pause`, otherwise `dead`.

**5.** `CASE WHEN attempts >= 5 THEN 'dead' ELSE 'ready' END`. Otherwise a job that crashes its worker goes round for ever.

**6.** Extend all that are not finished yet, and drop those for which it changes no row. Better still: claim only as many as can start at once.

**7.** Delete 5,000 at a time by ID in a loop with a short pause, until a round deletes fewer. One huge `DELETE` would be a long transaction and leave bloat.

## C. Reason

**8.** The second request is refused, although the running job may have read the old data. Restrict the unique index to `ready`, so that one more may wait.

**9.** Dead rows and bloat in the index: `pg_stat_user_tables` (`n_dead_tup`, last autovacuum), old open transactions, and `EXPLAIN (ANALYZE, BUFFERS)`. Then delete or partition.

**10.** That is one job every three seconds. A table in the existing database does this for years, with a transaction and without a new system to run.
