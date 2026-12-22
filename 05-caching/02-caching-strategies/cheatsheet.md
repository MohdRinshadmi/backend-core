# Caching Strategies — Cheat Sheet

```ts
const hit = await redis.get(key).catch(() => null);            // a broken cache is a miss
if (hit !== null) return JSON.parse(hit);
const v = await db.load(id);
await redis.set(key, JSON.stringify(v), "EX", ttl(v)).catch(() => {});
return v;

await db.update(id, patch);                                     // commit first
await redis.del(key).catch(() => retryLater(key));              // then forget
const ttl = (v: unknown) => Math.round((v ? 300 : 30) * (0.9 + Math.random() * 0.2));   // with jitter
```

| Situation | Pattern |
|---|---|
| Usual entities | Cache-aside |
| Read directly after every write | Write-through |
| Counters, analytics | Write-behind |
| One hot, slow dashboard | Refresh-ahead |
| HTTP content | Read-through: the CDN |

```lua
-- store only if newer: KEYS[1] value, KEYS[2] version, ARGV = value, version, ttl in ms
local cur = tonumber(redis.call('GET', KEYS[2]) or '-1')
if tonumber(ARGV[2]) <= cur then return 0 end
redis.call('SET', KEYS[1], ARGV[1], 'PX', ARGV[3])
redis.call('SET', KEYS[2], ARGV[2], 'PX', ARGV[3])
return 1
```
