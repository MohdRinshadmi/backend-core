# ETags — Cheat Sheet

| Request | Header | Matches | Does not match |
|---|---|---|---|
| GET | `If-None-Match` | 304 | 200 |
| PUT, PATCH, DELETE | `If-Match` | proceed | 412 |
| PUT (create only) | `If-None-Match: *` | 412 if it exists | create |
| Write without header | none | 428 if you require one | |

```bash
curl -i URL                                   # note the ETag
curl -i -H 'If-None-Match: "v7"' URL          # expect 304
curl -i -X PUT -H 'If-Match: "v7"' -d '…' URL # expect 200 or 412
```

```sql
UPDATE docs SET body = $1, version = version + 1 WHERE id = $2 AND version = $3;   -- 0 rows → 412
```
