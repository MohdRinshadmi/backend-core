# Schema Migrations — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. A migration tool
Read SQL files from a folder, apply in order, lock against parallel runs, detect edited and missing files, and offer `status` and `--dry-run`.

## 2. Split a table
Move address columns out of `users` into their own table with no downtime. Write each migration, deploy and backfill, and what you check between them.

## 3. Migration linter
Read SQL and warn about: index without `CONCURRENTLY`, dropped columns, `NOT NULL` without default, missing `lock_timeout`. Compare with Squawk.

## 4. Feel the lock queue
In Postgres, open three windows: a long `SELECT` in a transaction, an `ALTER TABLE`, then a simple `SELECT`. Watch `pg_stat_activity`, then repeat with `lock_timeout`.
