# Module 04 — Databases

Code gets rewritten. Data outlives it. Most performance problems and most truly painful incidents happen at this layer.

**Before you start:** basic SQL (`SELECT`, `JOIN`, `GROUP BY`).

**By the end you can:** model data well, read a query plan, choose an isolation level, explain what replication costs you, and change the schema of a busy table without downtime.

The runnable examples use SQLite, because it ships with Node and needs no setup. Examples in the text use PostgreSQL syntax, which is what you will most likely meet at work. Differences are pointed out.

Every topic folder has the same files: the lesson (`README.md`), `notes.md`, `cheatsheet.md`, `exercises.md`, `solutions.md`, `problems.md`, `interview.md`, `resources.md` and `code/`.

## Topics (in order)

| # | Topic | Runnable code |
|---|-------|---------------|
| 01 | [Relational Modeling](01-relational-modeling/) | yes |
| 02 | [SQL vs NoSQL](02-sql-vs-nosql/) | yes |
| 03 | [Indexing](03-indexing/) | yes |
| 04 | [Query Plans and Optimization](04-query-plans/) | yes |
| 05 | [Transactions and ACID](05-transactions-and-acid/) | yes |
| 06 | [Isolation Levels and Locking](06-isolation-and-locking/) | yes |
| 07 | [CAP and Consistency Models](07-cap-and-consistency/) | yes |
| 08 | [ORMs, N+1 and Connection Pools](08-orms-and-connection-pools/) | yes |
| 09 | [Schema Migrations](09-migrations/) | yes |
| 10 | [Replication and Sharding](10-replication-and-sharding/) | yes |
| 11 | [Backups and Daily Operations](11-backups-and-operations/) | yes |

← [Course index](../README.md)
