# Authentication vs Authorization — Cheat Sheet

| | Authentication | Authorization |
|---|---|---|
| Question | Who are you? | May you? |
| Fails with | 401 + `WWW-Authenticate` | 403 or 404 |
| How often | Per request or session | Every operation and object |
| Where | Gateway, middleware | Next to the data |

```sql
-- Put ownership in the query
SELECT * FROM invoices WHERE id = $1 AND account_id = $2;
UPDATE invoices SET … WHERE id = $1 AND account_id = $2;    -- 0 rows → 404
```

```ts
// Deny by default: a route with no policy does not start
if (!route.policy) throw new Error(`${route.path} has no policy`);
```

**Test to always write:** user B requests user A's object → must be 404.
