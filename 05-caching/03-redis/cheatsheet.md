# Redis — Cheat Sheet

```bash
SET user:1 '{"n":"Ada"}' EX 300        GET user:1          TTL user:1
SET lock:report abc123 NX PX 30000                          # nil = somebody has it
INCR hits:home                          EXPIRE hits:home 60 NX
HSET cart:7 sku1 2                      HINCRBY cart:7 sku1 1        HGETALL cart:7
SADD online u1 u2                       SISMEMBER online u1          SCARD online
ZADD board 4200 ada                     ZRANGE board 0 9 REV WITHSCORES
XADD events '*' type paid id 7          XREADGROUP GROUP g c1 COUNT 10 STREAMS events '>'
SCAN 0 MATCH user:* COUNT 500           UNLINK bigkey
```

```bash
redis-cli --bigkeys          redis-cli --hotkeys        # needs an LFU policy
redis-cli SLOWLOG GET 10     redis-cli INFO memory      redis-cli MEMORY USAGE key
```

```lua
-- release a lock only if it is still mine
if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end
return 0
```

| Setting | For a cache | For queues and data |
|---|---|---|
| `maxmemory` | Set it | Set it |
| `maxmemory-policy` | `allkeys-lfu` or `allkeys-lru` | `noeviction` |
| `appendonly` | `no` | `yes` |
