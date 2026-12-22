# Broken Access Control — Cheat Sheet

```ts
// the owner in the query, for changes too
const { rows } = await db.query(
  "UPDATE orders SET note = $1 WHERE id = $2 AND owner = $3 RETURNING id, note", [note, id, user.id]);
if (!rows[0]) return res.status(404).end();

// only known fields
const Patch = z.strictObject({ name: z.string().max(100) });   // unknown fields → error

// nothing without a rule
app.use((req, res, next) => (res.locals.rule ? next() : res.status(403).end()));
```

```sql
-- tenants in PostgreSQL
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant ON orders USING (tenant_id = current_setting('app.tenant')::bigint);

BEGIN;
SELECT set_config('app.tenant', '42', true);   -- true: only for this transaction
SELECT * FROM orders;                          -- sees only tenant 42
COMMIT;
```

| For each new route | |
|---|---|
| Without login | 401 |
| As another user | 404 |
| As another tenant | 404 |
| With too few rights | 403 |
| With additional fields | 400 |
