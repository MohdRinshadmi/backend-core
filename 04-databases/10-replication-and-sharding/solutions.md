# Replication and Sharding — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The read went to a replica that had not applied the write yet.

**2.** About 80% against about 20%, the minimum, since the new server should hold a fifth.

**3.** Those the primary confirmed but had not sent yet. Synchronous replication would have waited.

## B. Build

**4.** Return the position after each write and store it in the session. Read from a replica with `applied >= position`, otherwise from the primary.

**5.** Ask each for its 20 newest, merge the 160 rows by date, and keep 20.

**6.** UUIDv7, or a 64-bit Snowflake: milliseconds, machine number, sequence.

**7.** Monthly partitions, created in advance by a job. Drop the oldest.

## C. Reason

**8.** `tenant_id`. The giant may overload a shard, so map it to a server of its own.

**9.** Yes, if the queries are sensible and slightly old data is acceptable. Check the top queries first, since an index may remove the need.

**10.** It must not accept writes as a second primary. It has to be fenced, then rejoin as a replica.
