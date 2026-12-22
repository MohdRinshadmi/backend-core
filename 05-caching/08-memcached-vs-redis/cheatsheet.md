# Memcached vs Redis — Cheat Sheet

| | Memcached | Redis |
|---|---|---|
| Get, set, TTL | ✅ | ✅ |
| Counters | `incr` | `INCR` |
| Compare and swap | `gets` / `cas` | Lua, `WATCH` |
| Lists, sets, rankings | – | ✅ |
| Survives a restart | – | RDB, AOF |
| Replicas, failover | – | ✅ |
| Command threads | many | one |
| Largest value | 1 MB (adjustable) | 512 MB (stay well below) |

```
$ nc localhost 11211
set user:1 0 300 3          key, flags, TTL, bytes
Ada
STORED
get user:1
VALUE user:1 0 3
Ada
END
stats                        get_hits, get_misses, evictions
```

```sql
-- a small cache in Postgres, without another system
CREATE UNLOGGED TABLE cache (key text PRIMARY KEY, value jsonb, expires_at timestamptz);
```
