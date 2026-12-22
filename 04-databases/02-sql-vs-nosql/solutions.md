# SQL vs NoSQL — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Three for the first, whatever the size of the table. The second must read the whole table.

**2.** Each index is a second copy arranged for one kind of question. It helps that question only, and every write now costs more.

**3.** Tags: embed. Comments: reference, since they grow without limit. Author name: reference, or copy it and accept updating the copies.

## B. Build

**4.** `PK = ROOM#id, SK = MSG#timestamp#id`, and `PK = USER#id, SK = ROOM#id` for membership.

**5.** Fixed columns for name and price, `attributes jsonb` for the rest, and a GIN index if you filter by it.

**6.** Query with the sort key between `ORDER#2026-01-01` and `ORDER#2026-02-01`. The date comes first in the sort key, so this is one contiguous range.

**7.** All writes go to one partition, which has a limit. Spread it over several keys, such as `ROOM#id#0` to `#9`, and merge when reading.

## C. Reason

**8.** One Postgres server will carry them for years. They would lose joins and transactions now in exchange for a scale they may never reach.

**9.** The two disagree. Treat Postgres as the truth and feed the search index from its changes: an outbox or change data capture.

**10.** Store a `schema_version`, upgrade old shapes in one reading function, and run a background job to rewrite old documents.
