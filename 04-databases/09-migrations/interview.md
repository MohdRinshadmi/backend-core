# Schema Migrations — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a migration?
2. How does the tool know what to run?
3. Why not change the database by hand?

## Intermediate

4. How do you rename a column without downtime?
5. How do you backfill a huge table?
6. Why is dropping a column in the same release risky?

## Advanced

7. How can a quick `ALTER` cause an outage?
8. How do you make a column `NOT NULL` with a minimal lock in Postgres?
9. How do online schema change tools work?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A versioned, repeatable change to the database schema, kept with the code.

**2.** It records applied migrations in a table, and runs the rest in order.

**3.** Nobody could reproduce or review it, and environments would drift apart.

**4.** Add a new one, write both, backfill, read the new one, stop writing the old one, drop it.

**5.** In small batches by primary key, with pauses, watching replication lag.

**6.** Old instances are still using it, and you could no longer go back.

**7.** It needs an exclusive lock, queues behind a long transaction, and blocks all newer queries.

**8.** A `NOT VALID` check, then `VALIDATE`, then `SET NOT NULL`, which uses the check instead of scanning.

**9.** They build a changed copy, copy rows in chunks, apply changes made meanwhile from triggers or the log, and then swap the tables.

</details>
