# ORMs, N+1 and Connection Pools — Cheat Sheet

```ts
const pool = new Pool({ max: 10, connectionTimeoutMillis: 2000, idleTimeoutMillis: 30_000, statement_timeout: 5000 });
pool.on("error", (e) => log.error(e));          // an idle connection may break; without this the process crashes

const client = await pool.connect();
try { /* BEGIN … COMMIT on this client */ } finally { client.release(); }
```

```ts
// to-many without N+1
const ids = orders.map((o) => o.id);
const { rows } = await pool.query("SELECT * FROM order_items WHERE order_id = ANY($1)", [ids]);
const byOrder = Map.groupBy(rows, (r) => r.order_id);      // Node 21+
```

| Symptom | Likely cause |
|---|---|
| Timeout acquiring a connection, database idle | Leak, or slow work while holding one |
| Same, database busy | Slow queries |
| `too many clients already` | instances × pool > limit |
| Hangs only under load | Asking for a second connection inside a transaction |

```sql
SELECT state, count(*) FROM pg_stat_activity WHERE datname = current_database() GROUP BY state;
```
