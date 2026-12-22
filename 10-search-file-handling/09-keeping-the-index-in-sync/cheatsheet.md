# Keeping the Index in Sync — Cheat Sheet

```sql
BEGIN;
UPDATE products SET title = $2, version = version + 1 WHERE id = $1;
INSERT INTO outbox (kind, ref) VALUES ('product', $1);       -- only the ID
COMMIT;
```

```ts
const ids = [...new Set(lines.map((l) => l.ref))];
const rows = await db.query("SELECT * FROM products WHERE id = ANY($1)", [ids]);
const r = await es.bulk({ operations: rows.flatMap((p) => p.deleted
  ? [{ delete: { _index: "products", _id: p.id, version: p.version, version_type: "external" } }]
  : [{ index: { _index: "products", _id: p.id, version: p.version, version_type: "external" } }, toDocument(p)]) });
const bad = r.items.map((i) => i.index ?? i.delete!).filter((i) => i.error && i.status !== 409 && i.status !== 404);
if (bad.length) throw new Error(`${bad.length} documents refused`);
await db.query("DELETE FROM outbox WHERE seq = ANY($1)", [lines.map((l) => l.seq)]);
```

```json
POST /_aliases
{ "actions": [ { "remove": { "index": "products-v1", "alias": "products" } },
               { "add":    { "index": "products-v2", "alias": "products" } } ] }
```

```json
PUT /products-v2/_settings
{ "index": { "refresh_interval": "-1", "number_of_replicas": 0 } }
```
