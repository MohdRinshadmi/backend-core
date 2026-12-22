# Schema Migrations — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Judge

**1.** Yes; no, the old code's inserts fail (and the statement fails on a table with rows); only if no running code uses it; no, writes are blocked.

**2.** Old instances still run during the deploy, and they read and write a column that no longer exists.

**3.** To notice that an applied file was edited. Otherwise databases drift apart unseen.

## B. Build

**4.** Code that always fills it, backfill in batches, `CHECK … NOT VALID`, `VALIDATE`, `SET NOT NULL`, drop the check.

**5.** Add `id_new bigint`, fill it by trigger, backfill, build a unique index concurrently, then swap names and the primary key in one short transaction. Foreign keys need the same.

**6.** The condition `contact_email IS NULL` makes it continue with what is left. Nothing is done twice.

**7.** Take `pg_advisory_lock` at the start. The second waits, then finds nothing to do.

## C. Reason

**8.** It waited behind a long query, and all later queries waited behind it. A `lock_timeout` with retries prevents this.

**9.** Roll back only the application. The schema is compatible with the old version, so leave it.

**10.** An invalid index, which still costs writes. Drop it and try again.
