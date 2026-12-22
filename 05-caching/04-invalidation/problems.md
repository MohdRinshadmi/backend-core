# Cache Invalidation — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Dependency tracking
Record automatically which entities were read while building an answer, and tag the cache entry with them. Changing an entity purges all answers that used it.

**Hint:** `AsyncLocalStorage` can collect the IDs during a request.

## 2. Real CDC
In Postgres, use logical replication or `LISTEN/NOTIFY` with a trigger to delete keys. Compare what happens when the consumer is offline for a minute.

## 3. Consistency checker
Compare random cache entries with the database in the background. Report the share that differs, by key type, and raise an alert above a limit.

## 4. News site
Design caching for a news site: home page, article, comments, "most read". For each: where, how long, how invalidated, and the longest possible staleness.
