# Schema Migrations — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Judge

1. Safe during a rolling deploy? Add a nullable column; add a `NOT NULL` column without default; drop a column; create an index the plain way.
2. Run `code/migrate.ts`. Why does renaming directly break the old version?
3. Why does the runner store a checksum?

## B. Build

4. Plan making `phone` required in a table with 500 million rows.
5. Change `id` from `int` to `bigint` on a busy table.
6. In the script, stop the backfill after three batches and start it again.
7. Stop two deploys from migrating at the same time.

## C. Reason

8. An `ALTER TABLE` that takes 5 ms caused a two-minute outage. How?
9. The release fails after the migration ran. What do you do?
10. `CREATE INDEX CONCURRENTLY` failed halfway. What is left?
