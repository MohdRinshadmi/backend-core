# SQL vs NoSQL — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Same app, twice
Model a small social app (users, posts, follows, feed) in SQL and as a single table. List ten queries. How many can each design answer efficiently?

## 2. Build a tiny document store
Use SQLite with a JSON column: insert, find by field, and an index on a JSON expression. Compare query time with and without the index.

**Hint:** `CREATE INDEX … ON docs (json_extract(body, '$.email'))`.

## 3. Hot partition
Simulate 10 partitions and a key distribution in which one customer makes 40% of requests. Measure the load per partition, then add key sharding.

## 4. Decision record
Write one page recommending a database for a system you know: needs, options, choice, and the facts that would change your mind.
