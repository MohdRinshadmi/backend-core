# Refresh Tokens — Cheat Sheet

| | Access | Refresh |
|---|---|---|
| Lifetime | 5–15 min | 7–90 days |
| Format | JWT or opaque | Opaque, 256 random bits |
| Stored on the server | No | SHA-256 hash |
| Sent to | APIs | `/token` only |

```sql
CREATE TABLE refresh_tokens (
  hash bytea PRIMARY KEY, family uuid NOT NULL, user_id bigint NOT NULL,
  expires_at timestamptz NOT NULL, used_at timestamptz
);
UPDATE refresh_tokens SET used_at = now()
 WHERE hash = $1 AND used_at IS NULL AND expires_at > now()
 RETURNING family, user_id;          -- 0 rows → find out why: unknown, expired, or REUSED
```

```ts
let inFlight: Promise<string> | null = null;
const getToken = () => (inFlight ??= refresh().finally(() => { inFlight = null; }));
```
