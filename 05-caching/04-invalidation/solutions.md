# Cache Invalidation — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Browser, CDN, rendered fragments, product key, category lists, search index, carts, emails already sent.

**2.** The page holds its own copy of the name under another key. Nobody told it.

**3.** A reader still sees the old row, caches it, and the old value stays after the commit.

## B. Build

**4.** `orders:${tenant}:v${version}:${hash of filters}:${page}`, and raise `ver:orders:${tenant}`.

**5.** `SADD tag:<t> <key>` when storing. On purge: `SMEMBERS`, `UNLINK` all of them and the set. Give the sets a TTL a little longer than the entries.

**6.** Write an `invalidations` row in the same transaction. A worker deletes the key and removes the row, and repeats on failure.

**7.** The trigger writes it into the change log, and the relay deletes the key. The application code knew nothing of it.

## C. Reason

**8.** Seconds at most. Version it per user, raise the version on changes, and check dangerous actions in the database.

**9.** Between the two steps the CDN fetches a page built from old Redis data, and keeps it.

**10.** They all expire together, and the database receives a wave. Add jitter to the TTL.
