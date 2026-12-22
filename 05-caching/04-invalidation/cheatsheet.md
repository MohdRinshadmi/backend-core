# Cache Invalidation — Cheat Sheet

| Situation | Method |
|---|---|
| Nobody minds one minute | TTL 60 s |
| One entity, one writer | Delete after commit |
| Lists, pages, filters of one tenant | Version key per tenant |
| Pages at the CDN | Tags + purge |
| Many services write | CDC or outbox |
| Permissions | Version per user + TTL of seconds + check in the DB for critical actions |

```ts
const ver = (await redis.get(`ver:team:${id}`)) ?? "0";
const key = `team:${id}:v${ver}:page:${page}`;
// after commit:
await redis.set(`ver:team:${id}`, Date.now());         // works even if the old version key was evicted
```

```sql
-- outbox for invalidation, same transaction as the change
INSERT INTO invalidations (cache_key) VALUES ('user:42');
```
