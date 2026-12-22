# Query Plans and Optimization — Cheat Sheet

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT …;
BEGIN; EXPLAIN ANALYZE UPDATE …; ROLLBACK;

-- the most expensive queries overall
SELECT calls, round(total_exec_time) AS total_ms, round(mean_exec_time::numeric, 2) AS avg_ms, query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;

ANALYZE orders;
CREATE STATISTICS city_country (dependencies) ON city, country FROM addresses;
```

| Instead of | Write |
|---|---|
| `date(created_at) = '2026-01-31'` | A range on `created_at` |
| `NOT IN (SELECT …)` | `NOT EXISTS (…)` |
| `SELECT DISTINCT … JOIN` | `EXISTS` |
| `count(*) > 0` | `EXISTS` |
| `OFFSET 100000` | Keyset pagination |
| One query per row | `= ANY($1)` or a join |

SQLite: `EXPLAIN QUERY PLAN SELECT …`. `SCAN` reads all, `SEARCH` uses an index, `USE TEMP B-TREE` means a sort or grouping step.
