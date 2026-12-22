# Isolation Levels and Locking — Cheat Sheet

```sql
UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock >= 1 RETURNING stock;

SELECT * FROM accounts WHERE id = ANY($1) ORDER BY id FOR UPDATE;       -- fixed order

UPDATE docs SET body = $1, version = version + 1 WHERE id = $2 AND version = $3;   -- 0 rows → 409

-- job queue
DELETE FROM jobs WHERE id = (SELECT id FROM jobs ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *;

-- who is blocking whom
SELECT pid, pg_blocking_pids(pid) AS blocked_by, query FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;

SELECT pg_advisory_xact_lock(hashtext('nightly-report'));               -- a named lock
```

```ts
for (let attempt = 1; ; attempt++) {
  try { return await withTransaction(fn); }
  catch (e) {
    if (!["40001", "40P01"].includes((e as { code?: string }).code ?? "") || attempt === 5) throw e;
    await sleep(Math.random() * 50 * 2 ** attempt);
  }
}
```
