# Indexing — Cheat Sheet

```sql
CREATE INDEX CONCURRENTLY orders_by_customer ON orders (customer_id, created_at DESC);
CREATE INDEX ON jobs (run_at) WHERE status = 'pending';
CREATE INDEX ON orders (customer_id) INCLUDE (total_minor);
CREATE INDEX ON users (lower(email));
CREATE INDEX ON people USING gin (name gin_trgm_ops);          -- LIKE '%son%', needs pg_trgm
```

| Query | Index |
|---|---|
| `a = ? AND b = ?` | `(a, b)` |
| `a = ? ORDER BY c` | `(a, c)` |
| `a = ? AND c > ?` | `(a, c)` |
| `a = ? AND b > ? ORDER BY c` | `(a, b)` or `(a, c)`: measure |
| `a = ? OR b = ?` | One on each |

```sql
-- unused indexes
SELECT relname, indexrelname, idx_scan, pg_size_pretty(pg_relation_size(indexrelid))
FROM pg_stat_user_indexes WHERE idx_scan = 0 ORDER BY pg_relation_size(indexrelid) DESC;
```
