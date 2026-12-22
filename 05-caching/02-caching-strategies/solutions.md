# Caching Strategies — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The old value, until the TTL ends. The reader in between had stored it again.

**2.** A missing user may be created at any moment, so the answer should be forgotten sooner. Caching it at all stops repeated useless queries.

**3.** Read-through.

## B. Build

**4.** Reader reads the old value from the DB, then pauses. Writer updates and deletes. Reader stores the old value. Assert that the cache is stale, and that a version check prevents it.

**5.** `HINCRBY views <page> 1`. A timer does `RENAME views views:flush`, writes all values in one transaction, then deletes `views:flush`. If that key already exists at the start, finish it first.

**6.** `Promise.race([redis.get(key), sleep(50).then(() => null)])`, or the client's `commandTimeout`. Count the timeouts.

**7.** Look in memory, then Redis, then the DB, filling on the way back. Other instances may be up to 2 s behind after a delete.

## C. Reason

**8.** The old value until the TTL ends. If that is not acceptable, drive deletes from an outbox or the database log.

**9.** Confirmed orders could disappear with the cache. Speed up the write itself, or put a durable queue in between.

**10.** The read came from a lagging replica and was then cached. Read from the primary when filling the cache shortly after a write.
